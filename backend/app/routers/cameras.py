import asyncio
import logging
import time
from typing import List

logger = logging.getLogger("uvicorn.error")

from fastapi import APIRouter, Depends, HTTPException, WebSocket, WebSocketDisconnect, status
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from app.db.database import SessionLocal, get_db
from app.dependencies.auth import get_current_user, require_roles
from app.models.camera import Camera, CameraStatus
from app.models.user import User, UserRole
from app.schemas.auth import MessageResponse
from app.schemas.camera import CameraCreate, CameraResponse, CameraUpdate, OccupancyResponse
from app.services import camera_service
from app.services.ai_detector import detector
from app.services.camera_manager import camera_manager

router = APIRouter(prefix="/cameras", tags=["Camera & AI Occupancy Monitoring"])


@router.get("/yolo-status")
def get_yolo_status(_: User = Depends(get_current_user)):
    """Check whether OpenCV + YOLO person detection is ready."""
    ready = detector.is_ready
    return {
        "yolo_ready": ready,
        "error": detector.load_error if not ready else None,
    }


@router.get("/occupancy", response_model=List[OccupancyResponse])
def get_occupancy(
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    """Get live occupancy data for all active spaces."""
    return camera_service.get_all_occupancy(db)


@router.get("", response_model=List[CameraResponse])
def list_cameras(
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    return camera_service.list_cameras(db)


@router.post("", response_model=CameraResponse, status_code=status.HTTP_201_CREATED)
def create_camera(
    payload: CameraCreate,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles([UserRole.ADMIN])),
):
    return camera_service.create_camera(db=db, payload=payload)


@router.patch("/{camera_id}", response_model=CameraResponse)
def update_camera(
    camera_id: int,
    payload: CameraUpdate,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles([UserRole.ADMIN])),
):
    return camera_service.update_camera(db=db, camera_id=camera_id, payload=payload)


@router.post("/{camera_id}/connect", response_model=CameraResponse)
def connect_camera(
    camera_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles([UserRole.ADMIN])),
):
    return camera_service.connect_camera(db=db, camera_id=camera_id)


@router.post("/{camera_id}/disconnect", response_model=CameraResponse)
def disconnect_camera(
    camera_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles([UserRole.ADMIN])),
):
    return camera_service.disconnect_camera(db=db, camera_id=camera_id)


@router.delete("/{camera_id}", response_model=MessageResponse)
def delete_camera(
    camera_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles([UserRole.ADMIN])),
):
    camera_service.delete_camera(db=db, camera_id=camera_id)
    return MessageResponse(message="Camera deleted successfully.")


@router.get("/{camera_id}/stream")
def stream_camera(camera_id: int, db: Session = Depends(get_db)):
    """MJPEG live stream with YOLO person detection bounding boxes."""
    if not camera_manager.is_connected(camera_id):
        cam = db.query(Camera).filter(Camera.id == camera_id).first()
        if not cam:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Camera not found.")
        if cam.status == CameraStatus.CONNECTED:
            logger.info("Auto-reconnecting camera_id=%s (source=%s) for stream.", camera_id, cam.source)
            if not camera_manager.connect(cam):
                raise HTTPException(
                    status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                    detail=f"Unable to open camera source '{cam.source}'.",
                )
        else:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Camera is disconnected. Click 'Connect & Start AI' first.",
            )

    logger.info(
        "MJPEG stream requested for camera_id=%s (connected=%s)",
        camera_id,
        camera_manager.is_connected(camera_id),
    )

    async def frame_generator():
        sent_first = False
        while camera_manager.is_connected(camera_id):
            frame_bytes = camera_manager.get_latest_frame(camera_id)
            if frame_bytes:
                if not sent_first:
                    logger.info(
                        "MJPEG stream sending first frame (%d bytes) for camera_id=%s",
                        len(frame_bytes),
                        camera_id,
                    )
                    sent_first = True
                yield (
                    b"--frame\r\n"
                    b"Content-Type: image/jpeg\r\n"
                    + f"Content-Length: {len(frame_bytes)}\r\n\r\n".encode("ascii")
                    + frame_bytes
                    + b"\r\n"
                )
            await asyncio.sleep(0.1)

    return StreamingResponse(
        frame_generator(),
        media_type="multipart/x-mixed-replace; boundary=frame",
        headers={
            "Cache-Control": "no-cache, no-store, must-revalidate",
            "Pragma": "no-cache",
            "Expires": "0",
        },
    )


@router.websocket("/ws/occupancy")
async def occupancy_websocket(websocket: WebSocket):
    """Push live occupancy updates over WebSocket."""
    await websocket.accept()
    try:
        while True:
            db = SessionLocal()
            try:
                data = [item.model_dump(mode="json") for item in camera_service.get_all_occupancy(db)]
            finally:
                db.close()
            await websocket.send_json(data)
            await asyncio.sleep(1.5)
    except WebSocketDisconnect:
        pass
