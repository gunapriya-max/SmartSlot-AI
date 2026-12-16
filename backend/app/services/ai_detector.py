"""YOLO-based person detection service (independent of face recognition)."""
import logging
import os
import time
from typing import Optional, Tuple

logger = logging.getLogger("uvicorn.error")

try:
    import cv2
    from ultralytics import YOLO
    _DEPS_AVAILABLE = True
except ImportError:
    cv2 = None  # type: ignore
    YOLO = None  # type: ignore
    _DEPS_AVAILABLE = False


class PersonDetector:
    """Lazy-loaded YOLO person detector optimized for crowded scenes & laptop CPU."""

    def __init__(self, model_path: Optional[str] = None) -> None:
        self.model_path = model_path or os.getenv("YOLO_MODEL", "yolov8n.pt")
        self._model = None
        self.load_error: Optional[str] = None
        self.last_inference_ms: float = 0.0

    @property
    def is_ready(self) -> bool:
        if not _DEPS_AVAILABLE:
            self.load_error = "OpenCV or ultralytics is not installed."
            return False
        if self._model is None and self.load_error is None:
            try:
                self._model = YOLO(self.model_path)
            except Exception as exc:
                self.load_error = (
                    f"YOLO model '{self.model_path}' could not be loaded: {exc}. "
                    "Ensure yolov8n.pt is downloaded or accessible."
                )
                return False
        return self._model is not None

    def detect_people(self, frame) -> Tuple[int, object]:
        """Detect people (COCO class 0) in a frame, draw bounding boxes, and return (count, annotated_frame)."""
        if not self.is_ready or frame is None:
            return 0, frame

        t0 = time.perf_counter()
        results = self._model.predict(
            source=frame,
            classes=[0],  # COCO class 0 = person
            conf=0.28,
            iou=0.55,
            imgsz=960,
            max_det=300,
            verbose=False,
        )
        self.last_inference_ms = round((time.perf_counter() - t0) * 1000.0, 1)

        count = 0
        annotated = frame.copy()

        if results and len(results) > 0:
            boxes = results[0].boxes
            if boxes is not None:
                count = len(boxes)
                for box in boxes:
                    x1, y1, x2, y2 = map(int, box.xyxy[0].tolist())
                    conf = float(box.conf[0])
                    cv2.rectangle(annotated, (x1, y1), (x2, y2), (235, 99, 37), 2)
                    cv2.putText(
                        annotated,
                        f"Person {conf:.2f}",
                        (x1, max(20, y1 - 8)),
                        cv2.FONT_HERSHEY_SIMPLEX,
                        0.5,
                        (235, 99, 37),
                        2,
                    )

        cv2.putText(
            annotated,
            f"Detected: {count} | {self.model_path} ({self.last_inference_ms}ms)",
            (16, 32),
            cv2.FONT_HERSHEY_SIMPLEX,
            0.75,
            (255, 255, 255),
            2,
        )
        return count, annotated


detector = PersonDetector()
