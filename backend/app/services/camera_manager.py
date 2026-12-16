"""Background camera stream manager keeping OpenCV capture separate from API handlers."""
import logging
import platform
import threading
import time
from datetime import datetime, timezone
from typing import Dict, Optional

logger = logging.getLogger("uvicorn.error")

try:
    import cv2
except ImportError:
    cv2 = None  # type: ignore

from app.db.database import SessionLocal
from app.models.camera import AlertStatus, Camera, CameraStatus, OccupancySnapshot
from app.models.space import Space
from app.services.ai_detector import detector


def compute_occupancy(
    detected: int,
    max_capacity: int,
    high_threshold: int,
    overcrowding_threshold: int,
    camera_connected: bool,
) -> tuple[int, float, AlertStatus]:
    """Calculate available seats, occupancy %, and alert status."""
    available = max(0, max_capacity - detected)
    pct = round((detected / max_capacity) * 100, 1) if max_capacity > 0 else 0.0

    if not camera_connected:
        alert = AlertStatus.CAMERA_DISCONNECTED
    elif pct >= overcrowding_threshold or detected > max_capacity:
        alert = AlertStatus.OVERCROWDING
    elif pct >= high_threshold:
        alert = AlertStatus.HIGH_OCCUPANCY
    elif detected == 0:
        alert = AlertStatus.EMPTY
    else:
        alert = AlertStatus.NORMAL

    return available, pct, alert


class _CameraWorker:
    def __init__(self, camera_id: int, space_id: int, source: str) -> None:
        self.camera_id = camera_id
        self.space_id = space_id
        self.source = int(source) if source.isdigit() else source
        self.running = False
        self.cap = None
        self.thread: Optional[threading.Thread] = None
        self.latest_jpeg: Optional[bytes] = None
        self.latest_count: int = 0
        self.lock = threading.Lock()

    def _open_capture(self):
        if isinstance(self.source, int) and platform.system() == "Windows":
            cap = cv2.VideoCapture(self.source, cv2.CAP_DSHOW)
            if cap.isOpened():
                ok, frame = cap.read()
                if ok and frame is not None and frame.mean() > 1.0:
                    logger.info("Camera %s opened with CAP_DSHOW (shape=%s, mean=%.1f)", self.camera_id, frame.shape, frame.mean())
                    return cap
                cap.release()
                logger.warning("Camera %s CAP_DSHOW returned black/empty frame; trying default backend.", self.camera_id)
            return cv2.VideoCapture(self.source)
        return cv2.VideoCapture(self.source)

    def start(self) -> bool:
        if cv2 is None:
            logger.error("OpenCV (cv2) is not installed.")
            return False
        cap = self._open_capture()
        if not cap.isOpened():
            logger.error("Failed to open camera source '%s'.", self.source)
            cap.release()
            return False

        # Warm up camera & verify at least one readable frame without releasing
        ok = False
        for _ in range(5):
            ok, frame = cap.read()
            if ok and frame is not None:
                break
            time.sleep(0.05)

        if not ok:
            logger.error("Camera '%s' opened but failed to return frames.", self.source)
            cap.release()
            return False

        self.cap = cap
        self.running = True
        self.thread = threading.Thread(target=self._run, daemon=True)
        self.thread.start()
        logger.info("Camera %s (source=%s) started.", self.camera_id, self.source)
        return True

    def stop(self) -> None:
        self.running = False
        if self.thread and self.thread.is_alive():
            self.thread.join(timeout=2.0)
        if self.cap is not None:
            self.cap.release()
            self.cap = None

    def _run(self) -> None:
        cap = self.cap
        last_db_sync = 0.0
        consecutive_failures = 0
        logged_first_jpeg = False
        try:
            while self.running and cap is not None and cap.isOpened():
                ok, frame = cap.read()
                if not ok or frame is None:
                    consecutive_failures += 1
                    if consecutive_failures >= 30:
                        logger.error("Camera %s stopped after 30 failed frame reads.", self.camera_id)
                        self.running = False
                        break
                    time.sleep(0.1)
                    continue
                consecutive_failures = 0

                try:
                    count, annotated = detector.detect_people(frame)
                except Exception as exc:
                    logger.error("YOLO detection error on camera %s: %s", self.camera_id, exc)
                    count, annotated = 0, frame

                ok_jpg, buf = cv2.imencode(".jpg", annotated, [int(cv2.IMWRITE_JPEG_QUALITY), 75])
                if ok_jpg:
                    jpeg_bytes = buf.tobytes()
                    if not logged_first_jpeg:
                        logger.info("Camera %s encoded first JPEG frame (%d bytes, shape=%s).", self.camera_id, len(jpeg_bytes), frame.shape)
                        logged_first_jpeg = True
                    with self.lock:
                        self.latest_jpeg = jpeg_bytes
                        self.latest_count = count

                now = time.time()
                if now - last_db_sync >= 1.5:
                    self._sync_snapshot(count)
                    last_db_sync = now

                time.sleep(0.1)  # ~10 FPS cap to keep laptop CPU light
        finally:
            cap.release()

    def _sync_snapshot(self, count: int) -> None:
        db = SessionLocal()
        try:
            space = db.query(Space).filter(Space.id == self.space_id).first()
            cam = db.query(Camera).filter(Camera.id == self.camera_id).first()
            if not space or not cam:
                return

            available, pct, alert = compute_occupancy(
                detected=count,
                max_capacity=space.max_capacity,
                high_threshold=cam.high_occupancy_threshold,
                overcrowding_threshold=cam.overcrowding_threshold,
                camera_connected=True,
            )

            snap = db.query(OccupancySnapshot).filter(OccupancySnapshot.space_id == space.id).first()
            if not snap:
                snap = OccupancySnapshot(space_id=space.id)
                db.add(snap)

            snap.detected_occupants = count
            snap.total_capacity = space.max_capacity
            snap.available_seats = available
            snap.occupancy_percentage = pct
            snap.alert_status = alert
            snap.updated_at = datetime.now(timezone.utc)
            db.commit()
        finally:
            db.close()


class CameraManager:
    def __init__(self) -> None:
        self._workers: Dict[int, _CameraWorker] = {}
        self._lock = threading.Lock()

    def connect(self, camera: Camera) -> bool:
        with self._lock:
            if camera.id in self._workers:
                self._workers[camera.id].stop()
                del self._workers[camera.id]

            worker = _CameraWorker(camera.id, camera.space_id, camera.source)
            if not worker.start():
                return False
            self._workers[camera.id] = worker
            return True

    def disconnect(self, camera_id: int) -> None:
        with self._lock:
            worker = self._workers.pop(camera_id, None)
            if worker:
                worker.stop()

    def get_latest_frame(self, camera_id: int) -> Optional[bytes]:
        worker = self._workers.get(camera_id)
        if not worker:
            return None
        with worker.lock:
            return worker.latest_jpeg

    def is_connected(self, camera_id: int) -> bool:
        worker = self._workers.get(camera_id)
        return bool(worker and worker.running)


camera_manager = CameraManager()
