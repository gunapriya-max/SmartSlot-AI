from datetime import date, datetime, time
from typing import List, Optional

from pydantic import BaseModel, ConfigDict, Field, model_validator

from app.models.booking import BookingStatus


class BookingCreate(BaseModel):
    space_id: int = Field(..., gt=0)
    title: str = Field(..., min_length=2, max_length=180)
    purpose: str = Field(..., min_length=2, max_length=255)
    attendees: int = Field(..., gt=0, le=10000)
    booking_date: date
    start_time: time
    end_time: time
    required_facilities: List[str] = Field(default_factory=list)
    notes: Optional[str] = Field(default=None, max_length=2000)

    @model_validator(mode="after")
    def validate_dates_and_times(self):
        if self.end_time <= self.start_time:
            raise ValueError("End time must be after start time.")
        if self.booking_date < date.today():
            raise ValueError("Booking date cannot be in the past.")
        return self


class BookingRejectRequest(BaseModel):
    rejection_reason: str = Field(..., min_length=3, max_length=1000)


class BookingResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    booking_code: str
    space_id: int
    space_code: str
    space_name: str
    department: str
    user_id: int
    requested_by_name: str
    title: str
    purpose: str
    attendees: int
    booking_date: date
    start_time: time
    end_time: time
    required_facilities: List[str]
    notes: Optional[str] = None
    status: BookingStatus
    approved_by_id: Optional[int] = None
    rejection_reason: Optional[str] = None
    created_at: datetime
    updated_at: datetime
