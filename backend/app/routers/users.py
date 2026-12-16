from typing import List, Optional

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.dependencies.auth import require_roles
from app.models.user import User, UserRole
from app.schemas.user import UserCreate, UserResponse, UserStatsResponse, UserUpdate
from app.services import user_service

router = APIRouter(prefix="/users", tags=["User Management"])


@router.get("/stats", response_model=UserStatsResponse)
def get_stats(
    db: Session = Depends(get_db),
    _: User = Depends(require_roles([UserRole.ADMIN])),
):
    """Return user statistics for the Admin dashboard."""
    return user_service.get_user_stats(db)


@router.get("", response_model=List[UserResponse])
def list_users(
    search: Optional[str] = Query(default=None, description="Search by name, email, or department"),
    role: Optional[UserRole] = Query(default=None, description="Filter by user role"),
    is_active: Optional[bool] = Query(default=None, description="Filter by account status"),
    db: Session = Depends(get_db),
    _: User = Depends(require_roles([UserRole.ADMIN])),
):
    """List all users with optional search and filters (Admin only)."""
    return user_service.list_users(db=db, search=search, role=role, is_active=is_active)


@router.post("", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
def create_user(
    payload: UserCreate,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles([UserRole.ADMIN])),
):
    """Create a new user (Admin only)."""
    return user_service.create_user(db=db, payload=payload)


@router.get("/{user_id}", response_model=UserResponse)
def get_user(
    user_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles([UserRole.ADMIN])),
):
    """Get a single user by ID (Admin only)."""
    return user_service.get_user_by_id(db=db, user_id=user_id)


@router.patch("/{user_id}", response_model=UserResponse)
def update_user(
    user_id: int,
    payload: UserUpdate,
    db: Session = Depends(get_db),
    current_admin: User = Depends(require_roles([UserRole.ADMIN])),
):
    """Update user details, role, or account status (Admin only)."""
    return user_service.update_user(
        db=db,
        user_id=user_id,
        payload=payload,
        current_admin_id=current_admin.id,
    )
