from datetime import date
from typing import List, Optional

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.dependencies.auth import get_current_user, require_roles
from app.models.user import User, UserRole
from app.schemas.analytics import (
    BookingAnalyticsResponse,
    DashboardSummaryResponse,
    FaceAnalyticsResponse,
    PeakHourResponse,
    RecommendationAnalyticsResponse,
    SpaceOccupancyItem,
)
from app.services import analytics_service

router = APIRouter(prefix="/analytics", tags=["Dashboard & Analytics"])


@router.get("/summary", response_model=DashboardSummaryResponse)
def get_summary(
    department: Optional[str] = Query(default=None),
    space_type: Optional[str] = Query(default=None),
    space_id: Optional[int] = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return analytics_service.get_dashboard_summary(
        db, current_user, department, space_type, space_id
    )


@router.get("/occupancy", response_model=List[SpaceOccupancyItem])
def get_occupancy_analytics(
    department: Optional[str] = Query(default=None),
    space_type: Optional[str] = Query(default=None),
    space_id: Optional[int] = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return analytics_service.get_occupancy_analytics(
        db, current_user, department, space_type, space_id
    )


@router.get("/bookings", response_model=BookingAnalyticsResponse)
def get_booking_analytics(
    preset: Optional[str] = Query(default=None, description="today, 7d, 30d, month"),
    start_date: Optional[date] = Query(default=None),
    end_date: Optional[date] = Query(default=None),
    department: Optional[str] = Query(default=None),
    space_type: Optional[str] = Query(default=None),
    space_id: Optional[int] = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return analytics_service.get_booking_analytics(
        db, current_user, preset, start_date, end_date, department, space_type, space_id
    )


@router.get("/recommendations", response_model=RecommendationAnalyticsResponse)
def get_recommendation_analytics(
    db: Session = Depends(get_db),
    _: User = Depends(require_roles([UserRole.ADMIN, UserRole.HOD])),
):
    return analytics_service.get_recommendation_analytics(db)


@router.get("/face-recognition", response_model=FaceAnalyticsResponse)
def get_face_analytics(
    db: Session = Depends(get_db),
    _: User = Depends(require_roles([UserRole.ADMIN])),
):
    return analytics_service.get_face_analytics(db)


@router.get("/peak-hours", response_model=PeakHourResponse)
def get_peak_hours(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return analytics_service.get_peak_hours(db, current_user)
