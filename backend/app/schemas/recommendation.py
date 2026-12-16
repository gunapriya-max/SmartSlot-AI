from datetime import date, time
from typing import List, Optional

from pydantic import BaseModel, Field, model_validator

from app.models.space import SpaceType


class RecommendationRequest(BaseModel):
    space_type: Optional[SpaceType] = None
    attendees: int = Field(..., gt=0, le=10000)
    preferred_department: Optional[str] = Field(default=None, max_length=120)
    preferred_building: Optional[str] = Field(default=None, max_length=120)
    required_facilities: List[str] = Field(default_factory=list)
    preferred_date: date
    start_time: time
    end_time: time

    @model_validator(mode="after")
    def validate_time_range(self):
        if self.end_time <= self.start_time:
            raise ValueError("End time must be after start time.")
        return self


class RecommendedSpace(BaseModel):
    space_id: int
    space_code: str
    name: str
    space_type: SpaceType
    department: str
    building_name: str
    floor_number: str
    max_capacity: int
    num_seats: int
    facilities: List[str]
    live_occupancy_verified: bool
    current_occupancy: Optional[int] = None
    available_seats: int
    score: float
    reasons: List[str]
    is_alternative: bool = False


class RecommendationResponse(BaseModel):
    best_match: Optional[RecommendedSpace] = None
    other_matches: List[RecommendedSpace] = Field(default_factory=list)
    alternatives: List[RecommendedSpace] = Field(default_factory=list)
    message: str
