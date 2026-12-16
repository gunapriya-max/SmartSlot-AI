from datetime import datetime
from typing import Optional

from pydantic import BaseModel, ConfigDict, Field, model_validator

from app.models.camera import AlertStatus, CameraStatus, CameraType


class CameraBase(BaseModel):
    space_id: int = Field(..., gt=0)
    name: str = Field(..., min_length=2, max_length=120)
    camera_type: CameraType = CameraType.WEBCAM
    source: str = Field(default="0", min_length=1, max_length=255)
    high_occupancy_threshold: int = Field(default=80, ge=10, le=100)
    overcrowding_threshold: int = Field(default=100, ge=50, le=200)

    @model_validator(mode="after")
    def validate_thresholds(self):
        if self.high_occupancy_threshold > self.overcrowding_threshold:
            raise ValueError("High occupancy threshold cannot exceed overcrowding threshold.")
        return self


class CameraCreate(CameraBase):
    pass


class CameraUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=2, max_length=120)
    camera_type: Optional[CameraType] = None
    source: Optional[str] = Field(default=None, min_length=1, max_length=255)
    is_active: Optional[bool] = None
    high_occupancy_threshold: Optional[int] = Field(default=None, ge=10, le=100)
    overcrowding_threshold: Optional[int] = Field(default=None, ge=50, le=200)


class CameraResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    space_id: int
    name: str
    camera_type: CameraType
    source: str
    status: CameraStatus
    is_active: bool
    high_occupancy_threshold: int
    overcrowding_threshold: int
    last_connected_at: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime


class OccupancyResponse(BaseModel):
    space_id: int
    space_code: str
    space_name: str
    department: str
    camera_id: Optional[int] = None
    camera_name: Optional[str] = None
    camera_status: CameraStatus
    detected_occupants: int
    total_capacity: int
    available_seats: int
    occupancy_percentage: float
    alert_status: AlertStatus
    yolo_ready: bool
    updated_at: datetime
