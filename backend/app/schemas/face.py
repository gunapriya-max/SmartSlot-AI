from datetime import datetime
from typing import Optional

from pydantic import BaseModel


class FaceConsentRequest(BaseModel):
    consent_given: bool


class FaceRegisterRequest(BaseModel):
    camera_id: int
    consent_given: bool


class FaceIdentifyRequest(BaseModel):
    camera_id: int
    confidence_threshold: float = 0.45


class FaceStatusResponse(BaseModel):
    user_id: int
    full_name: str
    email: str
    consent_given: bool
    consent_given_at: Optional[datetime] = None
    is_registered: bool
    is_enabled: bool
    updated_at: Optional[datetime] = None


class FaceIdentificationResult(BaseModel):
    identified: bool
    user_id: Optional[int] = None
    user_name: str
    status: str  # "IDENTIFIED" | "UNKNOWN_USER" | "NO_FACE_DETECTED"
    confidence: Optional[float] = None
    timestamp: datetime


class AdminFaceToggleRequest(BaseModel):
    is_enabled: bool
