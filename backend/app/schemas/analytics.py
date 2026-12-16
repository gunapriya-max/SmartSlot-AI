from typing import Dict, List, Optional
from pydantic import BaseModel


class DashboardSummaryResponse(BaseModel):
    total_spaces: int
    active_spaces: int
    inactive_spaces: int
    total_capacity: int
    currently_occupied_spaces: int
    total_detected_occupants: int
    total_available_seats: int
    todays_bookings: int
    pending_bookings: int
    approved_bookings: int
    rejected_bookings: int


class SpaceOccupancyItem(BaseModel):
    space_id: int
    space_code: str
    space_name: str
    department: str
    space_type: str
    camera_status: str
    detected_occupants: int
    total_capacity: int
    available_seats: int
    occupancy_percentage: float
    alert_status: str


class UtilizationItem(BaseModel):
    label: str
    booking_count: int
    avg_occupancy_pct: Optional[float] = None


class BookingTrendItem(BaseModel):
    date: str
    count: int


class BookingAnalyticsResponse(BaseModel):
    total_bookings: int
    status_distribution: Dict[str, int]
    daily_trends: List[BookingTrendItem]
    top_booked_spaces: List[UtilizationItem]
    department_stats: List[UtilizationItem]


class RecommendationAnalyticsResponse(BaseModel):
    total_requests: int
    alternative_suggestions_count: int
    most_recommended_spaces: List[UtilizationItem]
    requested_space_types: Dict[str, int]


class FaceAnalyticsResponse(BaseModel):
    total_registered_users: int
    consent_enabled_profiles: int
    disabled_profiles: int


class PeakHourItem(BaseModel):
    hour_label: str
    booking_count: int


class PeakHourResponse(BaseModel):
    sufficient_data: bool
    message: str
    peak_hours: List[PeakHourItem]
    high_demand_days: List[BookingTrendItem]
