from datetime import date, timedelta
from typing import Dict, List, Optional

from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models.booking import Booking, BookingStatus
from app.models.camera import Camera, CameraStatus, OccupancySnapshot
from app.models.face import FaceProfile
from app.models.recommendation_log import RecommendationLog
from app.models.space import Space
from app.models.user import User, UserRole
from app.schemas.analytics import (
    BookingAnalyticsResponse,
    BookingTrendItem,
    DashboardSummaryResponse,
    FaceAnalyticsResponse,
    PeakHourItem,
    PeakHourResponse,
    RecommendationAnalyticsResponse,
    SpaceOccupancyItem,
    UtilizationItem,
)
from app.services.camera_manager import camera_manager


def _resolve_date_range(
    preset: Optional[str], start_date: Optional[date], end_date: Optional[date]
) -> tuple[Optional[date], Optional[date]]:
    today = date.today()
    if preset == "today":
        return today, today
    if preset == "7d":
        return today - timedelta(days=6), today
    if preset == "30d":
        return today - timedelta(days=29), today
    if preset == "month":
        return today.replace(day=1), today
    return start_date, end_date


def _filtered_spaces(
    db: Session,
    current_user: User,
    department: Optional[str] = None,
    space_type: Optional[str] = None,
    space_id: Optional[int] = None,
) -> List[Space]:
    q = db.query(Space)
    if current_user.role == UserRole.HOD:
        q = q.filter(Space.department.ilike(current_user.department.strip()))
    elif department:
        q = q.filter(Space.department.ilike(department.strip()))

    if space_type:
        q = q.filter(Space.space_type == space_type)
    if space_id is not None:
        q = q.filter(Space.id == space_id)
    return q.all()


def get_dashboard_summary(
    db: Session,
    current_user: User,
    department: Optional[str] = None,
    space_type: Optional[str] = None,
    space_id: Optional[int] = None,
) -> DashboardSummaryResponse:
    spaces = _filtered_spaces(db, current_user, department, space_type, space_id)
    space_ids = [s.id for s in spaces]

    total_spaces = len(spaces)
    active_spaces = sum(1 for s in spaces if s.is_active)
    total_capacity = sum(s.max_capacity for s in spaces)

    cameras = {c.space_id: c for c in db.query(Camera).all()}
    snapshots = {s.space_id: s for s in db.query(OccupancySnapshot).all()}

    occupied_spaces = 0
    detected_total = 0
    available_total = 0

    for s in spaces:
        cam = cameras.get(s.id)
        snap = snapshots.get(s.id)
        if cam and camera_manager.is_connected(cam.id) and snap:
            if snap.detected_occupants > 0:
                occupied_spaces += 1
            detected_total += snap.detected_occupants
            available_total += snap.available_seats
        else:
            available_total += s.max_capacity

    bq = db.query(Booking)
    if current_user.role == UserRole.STAFF:
        bq = bq.filter(Booking.user_id == current_user.id)
    elif space_ids:
        bq = bq.filter(Booking.space_id.in_(space_ids))
    else:
        bq = bq.filter(False)

    bookings = bq.all()
    today = date.today()

    return DashboardSummaryResponse(
        total_spaces=total_spaces,
        active_spaces=active_spaces,
        inactive_spaces=total_spaces - active_spaces,
        total_capacity=total_capacity,
        currently_occupied_spaces=occupied_spaces,
        total_detected_occupants=detected_total,
        total_available_seats=available_total,
        todays_bookings=sum(1 for b in bookings if b.booking_date == today),
        pending_bookings=sum(1 for b in bookings if b.status == BookingStatus.PENDING),
        approved_bookings=sum(1 for b in bookings if b.status == BookingStatus.APPROVED),
        rejected_bookings=sum(1 for b in bookings if b.status == BookingStatus.REJECTED),
    )


def get_occupancy_analytics(
    db: Session,
    current_user: User,
    department: Optional[str] = None,
    space_type: Optional[str] = None,
    space_id: Optional[int] = None,
) -> List[SpaceOccupancyItem]:
    spaces = _filtered_spaces(db, current_user, department, space_type, space_id)
    cameras = {c.space_id: c for c in db.query(Camera).all()}
    snapshots = {s.space_id: s for s in db.query(OccupancySnapshot).all()}

    items: List[SpaceOccupancyItem] = []
    for s in spaces:
        cam = cameras.get(s.id)
        snap = snapshots.get(s.id)
        connected = bool(cam and camera_manager.is_connected(cam.id))
        items.append(
            SpaceOccupancyItem(
                space_id=s.id,
                space_code=s.space_id,
                space_name=s.name,
                department=s.department,
                space_type=s.space_type.value,
                camera_status=cam.status.value if cam else CameraStatus.DISCONNECTED.value,
                detected_occupants=snap.detected_occupants if (snap and connected) else 0,
                total_capacity=s.max_capacity,
                available_seats=snap.available_seats if (snap and connected) else s.max_capacity,
                occupancy_percentage=snap.occupancy_percentage if (snap and connected) else 0.0,
                alert_status=snap.alert_status.value if (snap and connected) else "CAMERA_DISCONNECTED",
            )
        )
    return items


def get_booking_analytics(
    db: Session,
    current_user: User,
    preset: Optional[str] = None,
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
    department: Optional[str] = None,
    space_type: Optional[str] = None,
    space_id: Optional[int] = None,
) -> BookingAnalyticsResponse:
    s_date, e_date = _resolve_date_range(preset, start_date, end_date)
    spaces = _filtered_spaces(db, current_user, department, space_type, space_id)
    space_map = {s.id: s for s in spaces}

    q = db.query(Booking)
    if current_user.role == UserRole.STAFF:
        q = q.filter(Booking.user_id == current_user.id)
    elif space_map:
        q = q.filter(Booking.space_id.in_(list(space_map.keys())))
    else:
        q = q.filter(False)

    if s_date:
        q = q.filter(Booking.booking_date >= s_date)
    if e_date:
        q = q.filter(Booking.booking_date <= e_date)

    bookings = q.all()

    status_dist: Dict[str, int] = {st.value: 0 for st in BookingStatus}
    daily_map: Dict[str, int] = {}
    space_counts: Dict[int, int] = {}
    dept_counts: Dict[str, int] = {}

    for b in bookings:
        status_dist[b.status.value] = status_dist.get(b.status.value, 0) + 1
        d_str = b.booking_date.isoformat()
        daily_map[d_str] = daily_map.get(d_str, 0) + 1
        space_counts[b.space_id] = space_counts.get(b.space_id, 0) + 1
        sp = space_map.get(b.space_id)
        if sp:
            dept_counts[sp.department] = dept_counts.get(sp.department, 0) + 1

    daily_trends = [
        BookingTrendItem(date=k, count=v) for k, v in sorted(daily_map.items())
    ]
    top_spaces = sorted(
        [
            UtilizationItem(
                label=space_map[sid].name if sid in space_map else f"Space #{sid}",
                booking_count=cnt,
            )
            for sid, cnt in space_counts.items()
        ],
        key=lambda x: x.booking_count,
        reverse=True,
    )[:5]
    dept_stats = sorted(
        [UtilizationItem(label=k, booking_count=v) for k, v in dept_counts.items()],
        key=lambda x: x.booking_count,
        reverse=True,
    )

    return BookingAnalyticsResponse(
        total_bookings=len(bookings),
        status_distribution=status_dist,
        daily_trends=daily_trends,
        top_booked_spaces=top_spaces,
        department_stats=dept_stats,
    )


def get_recommendation_analytics(db: Session) -> RecommendationAnalyticsResponse:
    logs = db.query(RecommendationLog).all()
    spaces = {s.id: s for s in db.query(Space).all()}

    alt_count = sum(1 for l in logs if l.used_alternative)
    type_counts: Dict[str, int] = {}
    space_counts: Dict[int, int] = {}

    for l in logs:
        t = l.requested_space_type or "Any"
        type_counts[t] = type_counts.get(t, 0) + 1
        if l.best_space_id:
            space_counts[l.best_space_id] = space_counts.get(l.best_space_id, 0) + 1

    most_rec = sorted(
        [
            UtilizationItem(
                label=spaces[sid].name if sid in spaces else f"Space #{sid}",
                booking_count=cnt,
            )
            for sid, cnt in space_counts.items()
        ],
        key=lambda x: x.booking_count,
        reverse=True,
    )[:5]

    return RecommendationAnalyticsResponse(
        total_requests=len(logs),
        alternative_suggestions_count=alt_count,
        most_recommended_spaces=most_rec,
        requested_space_types=type_counts,
    )


def get_face_analytics(db: Session) -> FaceAnalyticsResponse:
    profiles = db.query(FaceProfile).all()
    return FaceAnalyticsResponse(
        total_registered_users=sum(1 for p in profiles if p.encrypted_embedding),
        consent_enabled_profiles=sum(1 for p in profiles if p.consent_given),
        disabled_profiles=sum(1 for p in profiles if not p.is_enabled),
    )


def get_peak_hours(db: Session, current_user: User) -> PeakHourResponse:
    q = db.query(Booking)
    if current_user.role == UserRole.STAFF:
        q = q.filter(Booking.user_id == current_user.id)
    bookings = q.all()

    if len(bookings) < 3:
        return PeakHourResponse(
            sufficient_data=False,
            message="Insufficient historical booking data for peak-hour analysis (minimum 3 bookings required).",
            peak_hours=[],
            high_demand_days=[],
        )

    hour_map: Dict[int, int] = {}
    day_map: Dict[str, int] = {}
    for b in bookings:
        hr = b.start_time.hour
        hour_map[hr] = hour_map.get(hr, 0) + 1
        day_name = b.booking_date.strftime("%A")
        day_map[day_name] = day_map.get(day_name, 0) + 1

    peak_hours = [
        PeakHourItem(hour_label=f"{hr:02d}:00", booking_count=cnt)
        for hr, cnt in sorted(hour_map.items())
    ]
    high_days = [
        BookingTrendItem(date=k, count=v)
        for k, v in sorted(day_map.items(), key=lambda x: x[1], reverse=True)
    ]

    return PeakHourResponse(
        sufficient_data=True,
        message="Peak-hour analysis computed from historical booking timestamps.",
        peak_hours=peak_hours,
        high_demand_days=high_days,
    )
