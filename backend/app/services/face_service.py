"""Consent-based Face Recognition service using OpenCV YuNet + SFace ONNX + Fernet encryption."""
import base64
import hashlib
import json
from datetime import datetime, timezone
from pathlib import Path
from typing import List, Optional

from cryptography.fernet import Fernet
from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.models.face import FaceProfile, FaceRecognitionEvent
from app.models.user import User
from app.schemas.face import FaceIdentificationResult, FaceStatusResponse
from app.services.camera_manager import camera_manager

try:
    import cv2
    import numpy as np
    _CV2_AVAILABLE = True
except ImportError:
    cv2 = None  # type: ignore
    np = None  # type: ignore
    _CV2_AVAILABLE = False

MODELS_DIR = Path(__file__).resolve().parent.parent.parent / "models"
YUNET_PATH = MODELS_DIR / "face_detection_yunet_2023mar.onnx"
SFACE_PATH = MODELS_DIR / "face_recognition_sface_2021dec.onnx"


def _get_fernet() -> Fernet:
    key_bytes = hashlib.sha256(get_settings().SECRET_KEY.encode("utf-8")).digest()
    return Fernet(base64.urlsafe_b64encode(key_bytes))


def _encrypt_embedding(embedding: List[float]) -> str:
    payload = json.dumps(embedding).encode("utf-8")
    return _get_fernet().encrypt(payload).decode("utf-8")


def _decrypt_embedding(token: str) -> List[float]:
    raw = _get_fernet().decrypt(token.encode("utf-8"))
    return json.loads(raw.decode("utf-8"))


class FaceRecognizer:
    """OpenCV YuNet (detection) + SFace (recognition) ONNX engine — no C++ build tools required."""

    def __init__(self) -> None:
        self._detector = None
        self._recognizer = None
        self.load_error: Optional[str] = None

    @property
    def is_ready(self) -> bool:
        if not _CV2_AVAILABLE:
            self.load_error = "opencv-python is not installed."
            return False
        if not YUNET_PATH.exists() or not SFACE_PATH.exists():
            self.load_error = (
                f"YuNet/SFace ONNX models not found in '{MODELS_DIR}'. "
                "Download face_detection_yunet_2023mar.onnx and face_recognition_sface_2021dec.onnx."
            )
            return False
        if self._detector is None or self._recognizer is None:
            try:
                self._detector = cv2.FaceDetectorYN.create(
                    str(YUNET_PATH), "", (320, 320), 0.85, 0.3, 5000
                )
                self._recognizer = cv2.FaceRecognizerSF.create(str(SFACE_PATH), "")
                self.load_error = None
            except Exception as exc:
                self.load_error = f"Failed to load YuNet/SFace ONNX models: {exc}"
                return False
        return True

    def extract_embedding(self, jpeg_bytes: bytes) -> List[List[float]]:
        if not self.is_ready:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=self.load_error or "Face recognition models are not ready.",
            )
        arr = np.frombuffer(jpeg_bytes, dtype=np.uint8)
        frame = cv2.imdecode(arr, cv2.IMREAD_COLOR)
        if frame is None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Could not decode camera frame.",
            )

        try:
            h, w = frame.shape[:2]
            self._detector.setInputSize((w, h))
            _, faces = self._detector.detect(frame)
            if faces is None or len(faces) == 0:
                return []

            embeddings: List[List[float]] = []
            for face in faces:
                aligned = self._recognizer.alignCrop(frame, face)
                feat = self._recognizer.feature(aligned)
                norm = np.linalg.norm(feat)
                if norm > 0:
                    feat = feat / norm
                embeddings.append(feat.flatten().tolist())
            return embeddings
        except Exception as exc:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Face embedding extraction failed: {exc}",
            )


face_recognizer = FaceRecognizer()


def get_user_face_status(db: Session, user: User) -> FaceStatusResponse:
    profile = db.query(FaceProfile).filter(FaceProfile.user_id == user.id).first()
    return FaceStatusResponse(
        user_id=user.id,
        full_name=user.full_name,
        email=user.email,
        consent_given=profile.consent_given if profile else False,
        consent_given_at=profile.consent_given_at if profile else None,
        is_registered=bool(profile and profile.encrypted_embedding),
        is_enabled=profile.is_enabled if profile else True,
        updated_at=profile.updated_at if profile else None,
    )


def update_consent(db: Session, user: User, consent_given: bool) -> FaceStatusResponse:
    profile = db.query(FaceProfile).filter(FaceProfile.user_id == user.id).first()
    if not profile:
        profile = FaceProfile(user_id=user.id)
        db.add(profile)

    profile.consent_given = consent_given
    if consent_given:
        profile.consent_given_at = datetime.now(timezone.utc)
    else:
        # Withdrawing consent deletes stored biometric embedding immediately
        profile.encrypted_embedding = None
        profile.consent_given_at = None

    db.commit()
    db.refresh(profile)
    return get_user_face_status(db, user)


def verify_my_face_from_bytes(
    db: Session, user: User, image_bytes: bytes, confidence_threshold: float = 0.45
) -> FaceIdentificationResult:
    """Compare a live webcam frame against the logged-in user's encrypted embedding."""
    profile = db.query(FaceProfile).filter(FaceProfile.user_id == user.id).first()
    if not profile or not profile.consent_given or not profile.encrypted_embedding:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No registered face profile found for your account.",
        )
    if not profile.is_enabled:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Face identification is currently disabled for your account.",
        )

    embeddings = face_recognizer.extract_embedding(image_bytes)
    now = datetime.now(timezone.utc)
    if not embeddings:
        return FaceIdentificationResult(
            identified=False,
            user_id=None,
            user_name="No Face Detected",
            status="NO_FACE_DETECTED",
            confidence=None,
            timestamp=now,
        )

    probe = np.array(embeddings[0], dtype=np.float32)
    stored = np.array(_decrypt_embedding(profile.encrypted_embedding), dtype=np.float32)
    sim = float(np.dot(probe, stored))

    if sim >= confidence_threshold:
        return FaceIdentificationResult(
            identified=True,
            user_id=user.id,
            user_name="Face Matched",
            status="FACE_MATCHED",
            confidence=round(sim, 3),
            timestamp=now,
        )

    return FaceIdentificationResult(
        identified=False,
        user_id=None,
        user_name="Face Not Recognized",
        status="FACE_NOT_RECOGNIZED",
        confidence=round(max(0.0, sim), 3),
        timestamp=now,
    )


def register_face_from_bytes(
    db: Session, user: User, image_bytes: bytes, consent_given: bool
) -> FaceStatusResponse:
    """Register face from an in-memory browser webcam capture (no raw image stored)."""
    if not consent_given:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Explicit user consent is required before registering facial data.",
        )

    embeddings = face_recognizer.extract_embedding(image_bytes)
    if len(embeddings) == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No face detected. Ensure good lighting and face the camera clearly.",
        )
    if len(embeddings) > 1:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Multiple faces detected. Only one person should be in frame during registration.",
        )

    profile = db.query(FaceProfile).filter(FaceProfile.user_id == user.id).first()
    if not profile:
        profile = FaceProfile(user_id=user.id)
        db.add(profile)

    profile.consent_given = True
    profile.consent_given_at = datetime.now(timezone.utc)
    profile.encrypted_embedding = _encrypt_embedding(embeddings[0])
    db.commit()
    db.refresh(profile)
    return get_user_face_status(db, user)


def verify_my_face_from_bytes(
    db: Session, user: User, image_bytes: bytes, confidence_threshold: float = 0.45
) -> FaceIdentificationResult:
    """Compare a live webcam frame against the logged-in user's encrypted embedding."""
    profile = db.query(FaceProfile).filter(FaceProfile.user_id == user.id).first()
    if not profile or not profile.consent_given or not profile.encrypted_embedding:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No registered face profile found for your account.",
        )
    if not profile.is_enabled:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Face identification is currently disabled for your account.",
        )

    embeddings = face_recognizer.extract_embedding(image_bytes)
    now = datetime.now(timezone.utc)
    if not embeddings:
        return FaceIdentificationResult(
            identified=False,
            user_id=None,
            user_name="No Face Detected",
            status="NO_FACE_DETECTED",
            confidence=None,
            timestamp=now,
        )

    probe = np.array(embeddings[0], dtype=np.float32)
    stored = np.array(_decrypt_embedding(profile.encrypted_embedding), dtype=np.float32)
    sim = float(np.dot(probe, stored))

    if sim >= confidence_threshold:
        return FaceIdentificationResult(
            identified=True,
            user_id=user.id,
            user_name="Face Matched",
            status="FACE_MATCHED",
            confidence=round(sim, 3),
            timestamp=now,
        )

    return FaceIdentificationResult(
        identified=False,
        user_id=None,
        user_name="Face Not Recognized",
        status="FACE_NOT_RECOGNIZED",
        confidence=round(max(0.0, sim), 3),
        timestamp=now,
    )


def register_face(
    db: Session, user: User, camera_id: int, consent_given: bool
) -> FaceStatusResponse:
    if not consent_given:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Explicit user consent is required before registering facial data.",
        )

    if not camera_manager.is_connected(camera_id):
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Selected camera is not connected.",
        )

    frame_bytes = camera_manager.get_latest_frame(camera_id)
    if not frame_bytes:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="No frame available from camera.",
        )

    embeddings = face_recognizer.extract_embedding(frame_bytes)
    if len(embeddings) == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No face detected. Ensure good lighting and face the camera clearly.",
        )
    if len(embeddings) > 1:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Multiple faces detected. Only one person should be in frame during registration.",
        )

    profile = db.query(FaceProfile).filter(FaceProfile.user_id == user.id).first()
    if not profile:
        profile = FaceProfile(user_id=user.id)
        db.add(profile)

    profile.consent_given = True
    profile.consent_given_at = datetime.now(timezone.utc)
    profile.encrypted_embedding = _encrypt_embedding(embeddings[0])
    db.commit()
    db.refresh(profile)
    return get_user_face_status(db, user)


def verify_my_face_from_bytes(
    db: Session, user: User, image_bytes: bytes, confidence_threshold: float = 0.45
) -> FaceIdentificationResult:
    """Compare a live webcam frame against the logged-in user's encrypted embedding."""
    profile = db.query(FaceProfile).filter(FaceProfile.user_id == user.id).first()
    if not profile or not profile.consent_given or not profile.encrypted_embedding:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No registered face profile found for your account.",
        )
    if not profile.is_enabled:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Face identification is currently disabled for your account.",
        )

    embeddings = face_recognizer.extract_embedding(image_bytes)
    now = datetime.now(timezone.utc)
    if not embeddings:
        return FaceIdentificationResult(
            identified=False,
            user_id=None,
            user_name="No Face Detected",
            status="NO_FACE_DETECTED",
            confidence=None,
            timestamp=now,
        )

    probe = np.array(embeddings[0], dtype=np.float32)
    stored = np.array(_decrypt_embedding(profile.encrypted_embedding), dtype=np.float32)
    sim = float(np.dot(probe, stored))

    if sim >= confidence_threshold:
        return FaceIdentificationResult(
            identified=True,
            user_id=user.id,
            user_name="Face Matched",
            status="FACE_MATCHED",
            confidence=round(sim, 3),
            timestamp=now,
        )

    return FaceIdentificationResult(
        identified=False,
        user_id=None,
        user_name="Face Not Recognized",
        status="FACE_NOT_RECOGNIZED",
        confidence=round(max(0.0, sim), 3),
        timestamp=now,
    )


def delete_face_data(db: Session, user_id: int) -> None:
    profile = db.query(FaceProfile).filter(FaceProfile.user_id == user_id).first()
    if profile:
        db.delete(profile)
        db.commit()


def identify_from_camera(
    db: Session, camera_id: int, confidence_threshold: float = 0.45
) -> FaceIdentificationResult:
    if not camera_manager.is_connected(camera_id):
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Selected camera is not connected.",
        )

    frame_bytes = camera_manager.get_latest_frame(camera_id)
    if not frame_bytes:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="No frame available from camera.",
        )

    embeddings = face_recognizer.extract_embedding(frame_bytes)
    now = datetime.now(timezone.utc)
    if not embeddings:
        return FaceIdentificationResult(
            identified=False,
            user_id=None,
            user_name="No Face Detected",
            status="NO_FACE_DETECTED",
            confidence=None,
            timestamp=now,
        )

    probe = np.array(embeddings[0], dtype=np.float32)

    profiles = (
        db.query(FaceProfile, User)
        .join(User, FaceProfile.user_id == User.id)
        .filter(
            FaceProfile.consent_given == True,  # noqa: E712
            FaceProfile.is_enabled == True,  # noqa: E712
            FaceProfile.encrypted_embedding.isnot(None),
            User.is_active == True,  # noqa: E712
        )
        .all()
    )

    best_score = -1.0
    best_user: Optional[User] = None

    for profile, usr in profiles:
        stored = np.array(_decrypt_embedding(profile.encrypted_embedding), dtype=np.float32)
        sim = float(np.dot(probe, stored))
        if sim > best_score:
            best_score = sim
            best_user = usr

    if best_user is not None and best_score >= confidence_threshold:
        db.add(
            FaceRecognitionEvent(
                camera_id=camera_id,
                user_id=best_user.id,
                status="IDENTIFIED",
                confidence=round(best_score, 3),
            )
        )
        db.commit()
        return FaceIdentificationResult(
            identified=True,
            user_id=best_user.id,
            user_name=best_user.full_name,
            status="IDENTIFIED",
            confidence=round(best_score, 3),
            timestamp=now,
        )

    db.add(
        FaceRecognitionEvent(
            camera_id=camera_id,
            user_id=None,
            status="UNKNOWN_PERSON",
            confidence=round(max(0.0, best_score), 3) if best_score >= 0 else None,
        )
    )
    db.commit()
    return FaceIdentificationResult(
        identified=False,
        user_id=None,
        user_name="Unknown Person",
        status="UNKNOWN_PERSON",
        confidence=round(max(0.0, best_score), 3) if best_score >= 0 else None,
        timestamp=now,
    )


def list_all_face_statuses(db: Session) -> List[FaceStatusResponse]:
    users = db.query(User).order_by(User.full_name.asc()).all()
    profiles = {p.user_id: p for p in db.query(FaceProfile).all()}
    return [
        FaceStatusResponse(
            user_id=u.id,
            full_name=u.full_name,
            email=u.email,
            consent_given=profiles[u.id].consent_given if u.id in profiles else False,
            consent_given_at=profiles[u.id].consent_given_at if u.id in profiles else None,
            is_registered=bool(u.id in profiles and profiles[u.id].encrypted_embedding),
            is_enabled=profiles[u.id].is_enabled if u.id in profiles else True,
            updated_at=profiles[u.id].updated_at if u.id in profiles else None,
        )
        for u in users
    ]


def admin_toggle_face(db: Session, user_id: int, is_enabled: bool) -> FaceStatusResponse:
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found.")
    profile = db.query(FaceProfile).filter(FaceProfile.user_id == user_id).first()
    if not profile:
        profile = FaceProfile(user_id=user_id, is_enabled=is_enabled)
        db.add(profile)
    else:
        profile.is_enabled = is_enabled
    db.commit()
    return get_user_face_status(db, user)


def verify_my_face_from_bytes(
    db: Session, user: User, image_bytes: bytes, confidence_threshold: float = 0.45
) -> FaceIdentificationResult:
    """Compare a live webcam frame against the logged-in user's encrypted embedding."""
    profile = db.query(FaceProfile).filter(FaceProfile.user_id == user.id).first()
    if not profile or not profile.consent_given or not profile.encrypted_embedding:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No registered face profile found for your account.",
        )
    if not profile.is_enabled:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Face identification is currently disabled for your account.",
        )

    embeddings = face_recognizer.extract_embedding(image_bytes)
    now = datetime.now(timezone.utc)
    if not embeddings:
        return FaceIdentificationResult(
            identified=False,
            user_id=None,
            user_name="No Face Detected",
            status="NO_FACE_DETECTED",
            confidence=None,
            timestamp=now,
        )

    probe = np.array(embeddings[0], dtype=np.float32)
    stored = np.array(_decrypt_embedding(profile.encrypted_embedding), dtype=np.float32)
    sim = float(np.dot(probe, stored))

    if sim >= confidence_threshold:
        return FaceIdentificationResult(
            identified=True,
            user_id=user.id,
            user_name="Face Matched",
            status="FACE_MATCHED",
            confidence=round(sim, 3),
            timestamp=now,
        )

    return FaceIdentificationResult(
        identified=False,
        user_id=None,
        user_name="Face Not Recognized",
        status="FACE_NOT_RECOGNIZED",
        confidence=round(max(0.0, sim), 3),
        timestamp=now,
    )
