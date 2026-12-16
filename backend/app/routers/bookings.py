from datetime import date
from typing import List, Optional

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.dependencies.auth import get_current_user, require_roles
from app.models.booking import BookingStatus
from app.models.user import User, UserRole
from app.schemas.booking import BookingCreate, BookingRejectRequest, BookingResponse
from app.services import booking_service

router = APIRouter(prefix="/bookings", tags=["Booking & Approval Management"])


@router.get("", response_model=List[BookingResponse])
def list_bookings(
    department: Optional[str] = Query(default=None),
    space_id: Optional[int] = Query(default=None),
    booking_status: Optional[BookingStatus] = Query(default=None, alias="status"),
    booking_date: Optional[date] = Query(default=None),
    mine_only: bool = Query(default=False),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """List bookings (filtered by role, department, space, status, or date)."""
    return booking_service.list_bookings(
        db=db,
        current_user=current_user,
        department=department,
        space_id=space_id,
        booking_status=booking_status,
        booking_date=booking_date,
        mine_only=mine_only,
    )


@router.post("", response_model=BookingResponse, status_code=status.HTTP_201_CREATED)
def create_booking(
    payload: BookingCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles([UserRole.STAFF, UserRole.HOD, UserRole.ADMIN])),
):
    """Submit a new space booking request."""
    return booking_service.create_booking(db=db, payload=payload, current_user=current_user)


@router.post("/{booking_id}/approve", response_model=BookingResponse)
def approve_booking(
    booking_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles([UserRole.ADMIN, UserRole.HOD])),
):
    """Approve a pending booking (Admin or department HOD)."""
    return booking_service.approve_booking(db=db, booking_id=booking_id, current_user=current_user)


@router.post("/{booking_id}/reject", response_model=BookingResponse)
def reject_booking(
    booking_id: int,
    payload: BookingRejectRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles([UserRole.ADMIN, UserRole.HOD])),
):
    """Reject a pending booking with a reason (Admin or department HOD)."""
    return booking_service.reject_booking(
        db=db, booking_id=booking_id, reason=payload.rejection_reason, current_user=current_user
    )


@router.post("/{booking_id}/cancel", response_model=BookingResponse)
def cancel_booking(
    booking_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Cancel an eligible booking."""
    return booking_service.cancel_booking(db=db, booking_id=booking_id, current_user=current_user)
