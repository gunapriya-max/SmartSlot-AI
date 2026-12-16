from datetime import datetime
from typing import Dict, List, Optional

from pydantic import BaseModel, ConfigDict, Field, model_validator

from app.models.space import SpaceType


class SpaceBase(BaseModel):
    space_id: str = Field(..., min_length=2, max_length=50, description="Unique Space ID")
    name: str = Field(..., min_length=2, max_length=150)
    department: str = Field(..., min_length=2, max_length=120)
    space_type: SpaceType
    building_name: str = Field(..., min_length=1, max_length=120)
    floor_number: str = Field(..., min_length=1, max_length=30)
    max_capacity: int = Field(..., gt=0, le=10000)
    num_seats: int = Field(..., ge=0, le=10000)
    description: Optional[str] = Field(default=None, max_length=2000)
    facilities: List[str] = Field(default_factory=list)
    is_active: bool = True

    @model_validator(mode="after")
    def validate_seats_vs_capacity(self):
        if self.num_seats > self.max_capacity:
            raise ValueError("Number of seats cannot exceed maximum capacity.")
        return self


class SpaceCreate(SpaceBase):
    pass


class SpaceUpdate(BaseModel):
    space_id: Optional[str] = Field(default=None, min_length=2, max_length=50)
    name: Optional[str] = Field(default=None, min_length=2, max_length=150)
    department: Optional[str] = Field(default=None, min_length=2, max_length=120)
    space_type: Optional[SpaceType] = None
    building_name: Optional[str] = Field(default=None, min_length=1, max_length=120)
    floor_number: Optional[str] = Field(default=None, min_length=1, max_length=30)
    max_capacity: Optional[int] = Field(default=None, gt=0, le=10000)
    num_seats: Optional[int] = Field(default=None, ge=0, le=10000)
    description: Optional[str] = Field(default=None, max_length=2000)
    facilities: Optional[List[str]] = None
    is_active: Optional[bool] = None

    @model_validator(mode="after")
    def validate_seats_vs_capacity(self):
        if (
            self.num_seats is not None
            and self.max_capacity is not None
            and self.num_seats > self.max_capacity
        ):
            raise ValueError("Number of seats cannot exceed maximum capacity.")
        return self


class SpaceResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    space_id: str
    name: str
    department: str
    space_type: SpaceType
    building_name: str
    floor_number: str
    max_capacity: int
    num_seats: int
    description: Optional[str] = None
    facilities: List[str]
    is_active: bool
    created_by_id: Optional[int] = None
    created_at: datetime
    updated_at: datetime


class SpaceStatsResponse(BaseModel):
    total_spaces: int
    active_spaces: int
    inactive_spaces: int
    total_capacity: int
    type_distribution: Dict[str, int]
