from datetime import date, time
from typing import List, Optional, Tuple

from sqlalchemy.orm import Session

from app.models.camera import Camera, OccupancySnapshot
from app.models.recommendation_log import RecommendationLog
from app.models.space import Space, SpaceType
from app.schemas.recommendation import (
    RecommendationRequest,
    RecommendationResponse,
    RecommendedSpace,
)
from app.services.camera_manager import camera_manager
from app.services.booking_service import has_approved_conflict

ALTERNATIVE_PRIORITY = {
    SpaceType.AUDITORIUM,
    SpaceType.MULTIPURPOSE_HALL,
    SpaceType.CONFERENCE_ROOM,
    SpaceType.SEMINAR_HALL,
}


def _has_booking_conflict(
    db: Session, space_id: int, preferred_date: date, start_time: time, end_time: time
) -> bool:
    """Check Module 05 approved bookings for overlapping time slots."""
    return has_approved_conflict(db, space_id, preferred_date, start_time, end_time)


def _evaluate_space(
    space: Space,
    req: RecommendationRequest,
    cam: Optional[Camera],
    snap: Optional[OccupancySnapshot],
    is_alternative: bool = False,
) -> Tuple[bool, Optional[RecommendedSpace]]:
    """Check hard constraints and compute transparent rule-based score."""
    # 1. Operational status
    if not space.is_active:
        return False, None

    # 2. Maximum capacity
    if space.max_capacity < req.attendees:
        return False, None

    # 3. Mandatory facilities
    space_facs_lower = {f.strip().lower() for f in (space.facilities or [])}
    required_lower = {f.strip().lower() for f in req.required_facilities if f.strip()}
    if not required_lower.issubset(space_facs_lower):
        return False, None

    # 4. Live occupancy check from Module 03
    connected = bool(cam and camera_manager.is_connected(cam.id))
    if connected and snap is not None:
        live_verified = True
        current_occ: Optional[int] = snap.detected_occupants
        available_seats = snap.available_seats
    else:
        live_verified = False
        current_occ = None
        available_seats = space.max_capacity

    if available_seats < req.attendees:
        return False, None

    # 5. Weighted rule-based scoring (0 - 100)
    score = 0.0
    reasons: List[str] = []

    if req.space_type is None or space.space_type == req.space_type:
        score += 30.0
        reasons.append(f"Matches requested space type ({space.space_type.value}).")
    else:
        score += 15.0
        reasons.append(
            f"Suitable alternative space type ({space.space_type.value}) meeting all mandatory requirements."
        )

    # Capacity suitability (closer fit without overcrowding scores higher)
    fit_ratio = req.attendees / space.max_capacity
    cap_score = round(25.0 * min(1.0, fit_ratio + 0.25), 1)
    score += cap_score
    reasons.append(f"Capacity ({space.max_capacity}) accommodates {req.attendees} attendees.")

    # Available seating
    avail_ratio = available_seats / space.max_capacity if space.max_capacity > 0 else 0.0
    score += round(15.0 * avail_ratio, 1)
    if live_verified:
        reasons.append(f"Live camera verified: {available_seats} seats currently available.")
    else:
        reasons.append(
            "Live occupancy could not be verified (camera disconnected); using maximum capacity."
        )

    # Facility matching
    if required_lower:
        score += 15.0
        reasons.append("Includes all required facilities.")
    else:
        bonus = min(15.0, len(space_facs_lower) * 2.5)
        score += bonus

    # Department preference
    if (
        req.preferred_department
        and space.department.strip().lower() == req.preferred_department.strip().lower()
    ):
        score += 8.0
        reasons.append(f"Located in preferred department ({space.department}).")

    # Building preference
    if (
        req.preferred_building
        and req.preferred_building.strip().lower() in space.building_name.strip().lower()
    ):
        score += 7.0
        reasons.append(f"Located in preferred building ({space.building_name}).")

    return True, RecommendedSpace(
        space_id=space.id,
        space_code=space.space_id,
        name=space.name,
        space_type=space.space_type,
        department=space.department,
        building_name=space.building_name,
        floor_number=space.floor_number,
        max_capacity=space.max_capacity,
        num_seats=space.num_seats,
        facilities=space.facilities or [],
        live_occupancy_verified=live_verified,
        current_occupancy=current_occ,
        available_seats=available_seats,
        score=round(min(100.0, score), 1),
        reasons=reasons,
        is_alternative=is_alternative,
    )


def recommend_spaces(db: Session, req: RecommendationRequest) -> RecommendationResponse:
    spaces = db.query(Space).filter(Space.is_active == True).all()  # noqa: E712
    cameras = {c.space_id: c for c in db.query(Camera).all()}
    snapshots = {s.space_id: s for s in db.query(OccupancySnapshot).all()}

    exact_matches: List[RecommendedSpace] = []
    alternatives: List[RecommendedSpace] = []

    for space in spaces:
        if _has_booking_conflict(db, space.id, req.preferred_date, req.start_time, req.end_time):
            continue

        cam = cameras.get(space.id)
        snap = snapshots.get(space.id)

        if req.space_type is None or space.space_type == req.space_type:
            ok, item = _evaluate_space(space, req, cam, snap, is_alternative=False)
            if ok and item:
                exact_matches.append(item)
        else:
            ok, item = _evaluate_space(space, req, cam, snap, is_alternative=True)
            if ok and item:
                alternatives.append(item)

    exact_matches.sort(key=lambda x: x.score, reverse=True)
    alternatives.sort(
        key=lambda x: (x.space_type in ALTERNATIVE_PRIORITY, x.score),
        reverse=True,
    )

    if exact_matches:
        db.add(
            RecommendationLog(
                requested_space_type=req.space_type.value if req.space_type else None,
                attendees=req.attendees,
                best_space_id=exact_matches[0].space_id,
                used_alternative=False,
            )
        )
        db.commit()
        return RecommendationResponse(
            best_match=exact_matches[0],
            other_matches=exact_matches[1:],
            alternatives=[],
            message=f"Found {len(exact_matches)} eligible space(s) matching your requirements.",
        )

    if alternatives:
        db.add(
            RecommendationLog(
                requested_space_type=req.space_type.value if req.space_type else None,
                attendees=req.attendees,
                best_space_id=alternatives[0].space_id,
                used_alternative=True,
            )
        )
        db.commit()
        return RecommendationResponse(
            best_match=None,
            other_matches=[],
            alternatives=alternatives,
            message=(
                "No exact space type match was available. "
                f"Showing {len(alternatives)} suitable alternative space(s)."
            ),
        )

    db.add(
        RecommendationLog(
            requested_space_type=req.space_type.value if req.space_type else None,
            attendees=req.attendees,
            best_space_id=None,
            used_alternative=False,
        )
    )
    db.commit()

    return RecommendationResponse(
        best_match=None,
        other_matches=[],
        alternatives=[],
        message="No active spaces satisfy all mandatory capacity, occupancy, and facility requirements.",
    )
