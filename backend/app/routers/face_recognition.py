from typing import List

from fastapi import APIRouter, Depends, File, Form, UploadFile
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.dependencies.auth import get_current_user, require_roles
from app.models.user import User, UserRole
from app.schemas.auth import MessageResponse
from app.schemas.face import (
    AdminFaceToggleRequest,
    FaceConsentRequest,
    FaceIdentificationResult,
    FaceIdentifyRequest,
    FaceRegisterRequest,
    FaceStatusResponse,
)
from app.services import face_service

router = APIRouter(prefix="/face-recognition", tags=["Face Recognition & User Identification"])


@router.get("/engine-status")
def get_engine_status(_: User = Depends(get_current_user)):
    ready = face_service.face_recognizer.is_ready
    return {
        "ready": ready,
        "error": face_service.face_recognizer.load_error if not ready else None,
    }


@router.get("/me", response_model=FaceStatusResponse)
def get_my_face_status(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return face_service.get_user_face_status(db, current_user)


@router.post("/consent", response_model=FaceStatusResponse)
def update_my_consent(
    payload: FaceConsentRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return face_service.update_consent(db, current_user, payload.consent_given)


@router.post("/register-upload", response_model=FaceStatusResponse)
async def register_my_face_upload(
    consent_given: bool = Form(...),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Register face from a browser getUserMedia webcam capture."""
    image_bytes = await file.read()
    return face_service.register_face_from_bytes(
        db=db,
        user=current_user,
        image_bytes=image_bytes,
        consent_given=consent_given,
    )


@router.post("/verify-upload", response_model=FaceIdentificationResult)
async def verify_my_face_upload(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Test face recognition by comparing a live webcam capture against the logged-in user's stored embedding."""
    image_bytes = await file.read()
    return face_service.verify_my_face_from_bytes(
        db=db,
        user=current_user,
        image_bytes=image_bytes,
    )


@router.post("/register", response_model=FaceStatusResponse)
def register_my_face(
    payload: FaceRegisterRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return face_service.register_face(
        db=db,
        user=current_user,
        camera_id=payload.camera_id,
        consent_given=payload.consent_given,
    )


@router.delete("/me", response_model=MessageResponse)
def delete_my_face_data(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    face_service.delete_face_data(db, current_user.id)
    return MessageResponse(message="Your facial biometric data has been deleted.")


@router.post("/identify", response_model=FaceIdentificationResult)
def identify_user(
    payload: FaceIdentifyRequest,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles([UserRole.ADMIN, UserRole.HOD])),
):
    return face_service.identify_from_camera(
        db=db,
        camera_id=payload.camera_id,
        confidence_threshold=payload.confidence_threshold,
    )


@router.get("/events")
def list_recognition_events(
    db: Session = Depends(get_db),
    _: User = Depends(require_roles([UserRole.ADMIN, UserRole.HOD])),
):
    from app.models.face import FaceRecognitionEvent
    events = (
        db.query(FaceRecognitionEvent)
        .order_by(FaceRecognitionEvent.created_at.desc())
        .limit(50)
        .all()
    )
    return [
        {
            "id": e.id,
            "camera_id": e.camera_id,
            "user_id": e.user_id,
            "status": e.status,
            "confidence": e.confidence,
            "created_at": e.created_at,
        }
        for e in events
    ]


# Admin Biometric Management Endpoints
@router.get("/admin/records", response_model=List[FaceStatusResponse])
def admin_list_records(
    db: Session = Depends(get_db),
    _: User = Depends(require_roles([UserRole.ADMIN])),
):
    return face_service.list_all_face_statuses(db)


@router.patch("/admin/records/{user_id}", response_model=FaceStatusResponse)
def admin_toggle_user_face(
    user_id: int,
    payload: AdminFaceToggleRequest,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles([UserRole.ADMIN])),
):
    return face_service.admin_toggle_face(db, user_id, payload.is_enabled)


@router.delete("/admin/records/{user_id}", response_model=MessageResponse)
def admin_delete_user_face(
    user_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles([UserRole.ADMIN])),
):
    face_service.delete_face_data(db, user_id)
    return MessageResponse(message="User facial biometric data deleted.")
