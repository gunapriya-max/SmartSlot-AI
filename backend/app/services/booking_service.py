import uuid
from datetime import date, time
from typing import List, Optional

from fastapi import HTTPException, status
from sqlalchemy import and_
from sqlalchemy.orm import Session

from app.models.booking import Booking, BookingStatus
from app.models.space import Space
from app.models.user import User, UserRole
from app.schemas.booking import BookingCreate, BookingResponse


def has_approved_conflict(
    db: Session,
    space_id: int,
    booking_date: date,
    start_time: time,
    end_time: time,
    exclude_booking_id: Optional[int] = None,
) -> bool:
    """Return True if an Approved booking overlaps the given time slot."""
    query = db.query(Booking).filter(
        Booking.space_id == space_id,
        Booking.booking_date == booking_date,
        Booking.status == BookingStatus.APPROVED,
        Booking.start_time < end_time,
        Booking.end_time > start_time,
    )
    if exclude_booking_id is not None:
        query = query.filter(Booking.id != exclude_booking_id)
    return query.first() is not None


def _to_response(booking: Booking, space: Space, requester: User) -> BookingResponse:
    return BookingResponse(
        id=booking.id,
        booking_code=booking.booking_code,
        space_id=booking.space_id,
        space_code=space.space_id,
        space_name=space.name,
        department=space.department,
        user_id=booking.user_id,
        requested_by_name=requester.full_name,
        title=booking.title,
        purpose=booking.purpose,
        attendees=booking.attendees,
        booking_date=booking.booking_date,
        start_time=booking.start_time,
        end_time=booking.end_time,
        required_facilities=booking.required_facilities or [],
        notes=booking.notes,
        status=booking.status,
        approved_by_id=booking.approved_by_id,
        rejection_reason=booking.rejection_reason,
        created_at=booking.created_at,
        updated_at=booking.updated_at,
    )


def create_booking(db: Session, payload: BookingCreate, current_user: User) -> BookingResponse:
    space = db.query(Space).filter(Space.id == payload.space_id).first()
    if not space:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Space not found.")
    if not space.is_active:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot book an inactive space.",
        )

    if payload.attendees > space.max_capacity:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Attendees ({payload.attendees}) exceed space capacity ({space.max_capacity}).",
        )

    space_facs = {f.strip().lower() for f in (space.facilities or [])}
    req_facs = {f.strip().lower() for f in payload.required_facilities if f.strip()}
    if not req_facs.issubset(space_facs):
        missing = sorted(req_facs - space_facs)
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Space is missing required facilities: {', '.join(missing)}.",
        )

    if has_approved_conflict(
        db, payload.space_id, payload.booking_date, payload.start_time, payload.end_time
    ):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This space already has an approved booking for the selected time slot.",
        )

    code = f"BK-{payload.booking_date.strftime('%Y%m%d')}-{uuid.uuid4().hex[:4].upper()}"
    booking = Booking(
        booking_code=code,
        space_id=payload.space_id,
        user_id=current_user.id,
        title=payload.title.strip(),
        purpose=payload.purpose.strip(),
        attendees=payload.attendees,
        booking_date=payload.booking_date,
        start_time=payload.start_time,
        end_time=payload.end_time,
        required_facilities=[f.strip() for f in payload.required_facilities if f.strip()],
        notes=payload.notes.strip() if payload.notes else None,
        status=BookingStatus.PENDING,
    )
    db.add(booking)
    db.commit()
    db.refresh(booking)
    return _to_response(booking, space, current_user)


def list_bookings(
    db: Session,
    current_user: User,
    department: Optional[str] = None,
    space_id: Optional[int] = None,
    booking_status: Optional[BookingStatus] = None,
    booking_date: Optional[date] = None,
    mine_only: bool = False,
) -> List[BookingResponse]:
    query = db.query(Booking, Space, User).join(Space, Booking.space_id == Space.id).join(
        User, Booking.user_id == User.id
    )

    if current_user.role == UserRole.STAFF or mine_only:
        query = query.filter(Booking.user_id == current_user.id)
    elif current_user.role == UserRole.HOD and not department:
        query = query.filter(Space.department.ilike(current_user.department.strip()))

    if department:
        query = query.filter(Space.department.ilike(department.strip()))
    if space_id is not None:
        query = query.filter(Booking.space_id == space_id)
    if booking_status is not None:
        query = query.filter(Booking.status == booking_status)
    if booking_date is not None:
        query = query.filter(Booking.booking_date == booking_date)

    rows = query.order_by(Booking.booking_date.desc(), Booking.start_time.asc()).all()
    return [_to_response(b, s, u) for b, s, u in rows]


def _check_approval_permission(current_user: User, space: Space) -> None:
    if current_user.role == UserRole.ADMIN:
        return
    if current_user.role == UserRole.HOD:
        if current_user.department.strip().lower() == space.department.strip().lower():
            return
    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="You do not have permission to approve or reject bookings for this department.",
    )


def approve_booking(db: Session, booking_id: int, current_user: User) -> BookingResponse:
    # Lock row inside transaction to prevent race-condition duplicate approvals
    booking = (
        db.query(Booking).filter(Booking.id == booking_id).with_for_update().first()
    )
    if not booking:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Booking not found.")

    space = db.query(Space).filter(Space.id == booking.space_id).first()
    requester = db.query(User).filter(User.id == booking.user_id).first()
    _check_approval_permission(current_user, space)

    if booking.status != BookingStatus.PENDING:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Only Pending bookings can be approved (current status: {booking.status.value}).",
        )

    if has_approved_conflict(
        db,
        booking.space_id,
        booking.booking_date,
        booking.start_time,
        booking.end_time,
        exclude_booking_id=booking.id,
    ):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Cannot approve: another approved booking overlaps this time slot.",
        )

    booking.status = BookingStatus.APPROVED
    booking.approved_by_id = current_user.id
    booking.rejection_reason = None
    db.commit()
    db.refresh(booking)
    return _to_response(booking, space, requester)


def reject_booking(
    db: Session, booking_id: int, reason: str, current_user: User
) -> BookingResponse:
    booking = db.query(Booking).filter(Booking.id == booking_id).first()
    if not booking:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Booking not found.")

    space = db.query(Space).filter(Space.id == booking.space_id).first()
    requester = db.query(User).filter(User.id == booking.user_id).first()
    _check_approval_permission(current_user, space)

    if booking.status != BookingStatus.PENDING:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Only Pending bookings can be rejected (current status: {booking.status.value}).",
        )

    booking.status = BookingStatus.REJECTED
    booking.approved_by_id = current_user.id
    booking.rejection_reason = reason.strip()
    db.commit()
    db.refresh(booking)
    return _to_response(booking, space, requester)


def cancel_booking(db: Session, booking_id: int, current_user: User) -> BookingResponse:
    booking = db.query(Booking).filter(Booking.id == booking_id).first()
    if not booking:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Booking not found.")

    if current_user.role != UserRole.ADMIN and booking.user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only cancel your own bookings.",
        )

    if booking.status not in (BookingStatus.PENDING, BookingStatus.APPROVED):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Cannot cancel a booking with status '{booking.status.value}'.",
        )

    space = db.query(Space).filter(Space.id == booking.space_id).first()
    requester = db.query(User).filter(User.id == booking.user_id).first()
    booking.status = BookingStatus.CANCELLED
    db.commit()
    db.refresh(booking)
    return _to_response(booking, space, requester)
