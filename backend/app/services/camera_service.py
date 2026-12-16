from datetime import datetime, timezone
from typing import List

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.camera import AlertStatus, Camera, CameraStatus, OccupancySnapshot
from app.models.space import Space
from app.schemas.camera import CameraCreate, CameraUpdate, OccupancyResponse
from app.services.ai_detector import detector
from app.services.camera_manager import camera_manager


def list_cameras(db: Session) -> List[Camera]:
    return db.query(Camera).order_by(Camera.created_at.desc()).all()


def get_camera(db: Session, camera_id: int) -> Camera:
    cam = db.query(Camera).filter(Camera.id == camera_id).first()
    if not cam:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Camera not found.")
    return cam


def create_camera(db: Session, payload: CameraCreate) -> Camera:
    space = db.query(Space).filter(Space.id == payload.space_id).first()
    if not space:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Target space not found.")

    existing = db.query(Camera).filter(Camera.space_id == payload.space_id).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This space already has an assigned camera. Only one camera per space is allowed.",
        )

    cam = Camera(
        space_id=payload.space_id,
        name=payload.name.strip(),
        camera_type=payload.camera_type,
        source=payload.source.strip(),
        high_occupancy_threshold=payload.high_occupancy_threshold,
        overcrowding_threshold=payload.overcrowding_threshold,
        status=CameraStatus.DISCONNECTED,
    )
    db.add(cam)
    db.commit()
    db.refresh(cam)
    return cam


def update_camera(db: Session, camera_id: int, payload: CameraUpdate) -> Camera:
    cam = get_camera(db, camera_id)
    if payload.name is not None:
        cam.name = payload.name.strip()
    if payload.camera_type is not None:
        cam.camera_type = payload.camera_type
    if payload.source is not None:
        cam.source = payload.source.strip()
    if payload.is_active is not None:
        cam.is_active = payload.is_active

    new_high = (
        payload.high_occupancy_threshold
        if payload.high_occupancy_threshold is not None
        else cam.high_occupancy_threshold
    )
    new_over = (
        payload.overcrowding_threshold
        if payload.overcrowding_threshold is not None
        else cam.overcrowding_threshold
    )
    if new_high > new_over:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="High occupancy threshold cannot exceed overcrowding threshold.",
        )
    cam.high_occupancy_threshold = new_high
    cam.overcrowding_threshold = new_over

    db.commit()
    db.refresh(cam)
    return cam


def connect_camera(db: Session, camera_id: int) -> Camera:
    cam = get_camera(db, camera_id)
    ok = camera_manager.connect(cam)
    if not ok:
        cam.status = CameraStatus.ERROR
        db.commit()
        db.refresh(cam)
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"Unable to open camera source '{cam.source}'. Check device connection.",
        )

    cam.status = CameraStatus.CONNECTED
    cam.last_connected_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(cam)
    return cam


def disconnect_camera(db: Session, camera_id: int) -> Camera:
    cam = get_camera(db, camera_id)
    camera_manager.disconnect(cam.id)
    cam.status = CameraStatus.DISCONNECTED

    snap = db.query(OccupancySnapshot).filter(OccupancySnapshot.space_id == cam.space_id).first()
    if snap:
        snap.alert_status = AlertStatus.CAMERA_DISCONNECTED
        snap.detected_occupants = 0
        snap.available_seats = snap.total_capacity
        snap.occupancy_percentage = 0.0

    db.commit()
    db.refresh(cam)
    return cam


def delete_camera(db: Session, camera_id: int) -> None:
    cam = get_camera(db, camera_id)
    camera_manager.disconnect(cam.id)
    db.delete(cam)
    db.commit()


def get_all_occupancy(db: Session) -> List[OccupancyResponse]:
    spaces = db.query(Space).filter(Space.is_active == True).order_by(Space.name.asc()).all()  # noqa: E712
    cameras = {c.space_id: c for c in db.query(Camera).all()}
    snapshots = {s.space_id: s for s in db.query(OccupancySnapshot).all()}

    yolo_ready = detector.is_ready
    results: List[OccupancyResponse] = []

    for space in spaces:
        cam = cameras.get(space.id)
        snap = snapshots.get(space.id)
        connected = bool(cam and camera_manager.is_connected(cam.id))

        results.append(
            OccupancyResponse(
                space_id=space.id,
                space_code=space.space_id,
                space_name=space.name,
                department=space.department,
                camera_id=cam.id if cam else None,
                camera_name=cam.name if cam else None,
                camera_status=cam.status if cam else CameraStatus.DISCONNECTED,
                detected_occupants=snap.detected_occupants if (snap and connected) else 0,
                total_capacity=space.max_capacity,
                available_seats=snap.available_seats if (snap and connected) else space.max_capacity,
                occupancy_percentage=snap.occupancy_percentage if (snap and connected) else 0.0,
                alert_status=(
                    snap.alert_status
                    if (snap and connected)
                    else AlertStatus.CAMERA_DISCONNECTED
                ),
                yolo_ready=yolo_ready,
                updated_at=snap.updated_at if snap else space.updated_at,
            )
        )
    return results
