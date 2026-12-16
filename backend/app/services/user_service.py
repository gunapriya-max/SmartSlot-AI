from typing import List, Optional

from fastapi import HTTPException, status
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.core.security import get_password_hash
from app.models.user import User, UserRole
from app.schemas.user import UserCreate, UserStatsResponse, UserUpdate


def list_users(
    db: Session,
    search: Optional[str] = None,
    role: Optional[UserRole] = None,
    is_active: Optional[bool] = None,
) -> List[User]:
    """List users with optional search, role filter, and status filter."""
    query = db.query(User)

    if search:
        term = f"%{search.strip()}%"
        query = query.filter(
            or_(
                User.full_name.ilike(term),
                User.email.ilike(term),
                User.department.ilike(term),
            )
        )

    if role is not None:
        query = query.filter(User.role == role)

    if is_active is not None:
        query = query.filter(User.is_active == is_active)

    return query.order_by(User.created_at.desc()).all()


def get_user_by_id(db: Session, user_id: int) -> User:
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found.",
        )
    return user


def create_user(db: Session, payload: UserCreate) -> User:
    normalized_email = payload.email.lower().strip()
    existing = db.query(User).filter(User.email == normalized_email).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A user with this email already exists.",
        )

    user = User(
        full_name=payload.full_name.strip(),
        email=normalized_email,
        hashed_password=get_password_hash(payload.password),
        role=payload.role,
        department=payload.department.strip(),
        phone_number=payload.phone_number.strip() if payload.phone_number else None,
        is_active=payload.is_active,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def update_user(db: Session, user_id: int, payload: UserUpdate, current_admin_id: int) -> User:
    user = get_user_by_id(db, user_id)

    if payload.email is not None:
        normalized_email = payload.email.lower().strip()
        existing = (
            db.query(User)
            .filter(User.email == normalized_email, User.id != user_id)
            .first()
        )
        if existing:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Another user with this email already exists.",
            )
        user.email = normalized_email

    if payload.full_name is not None:
        user.full_name = payload.full_name.strip()

    if payload.department is not None:
        user.department = payload.department.strip()

    if payload.phone_number is not None:
        user.phone_number = payload.phone_number.strip() or None

    if payload.role is not None:
        if user.id == current_admin_id and payload.role != UserRole.ADMIN:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="You cannot remove your own ADMIN role.",
            )
        user.role = payload.role

    if payload.is_active is not None:
        if user.id == current_admin_id and not payload.is_active:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="You cannot deactivate your own account.",
            )
        user.is_active = payload.is_active

    if payload.password:
        user.hashed_password = get_password_hash(payload.password)

    db.commit()
    db.refresh(user)
    return user


def get_user_stats(db: Session) -> UserStatsResponse:
    users = db.query(User).all()
    total_users = len(users)
    active_users = sum(1 for u in users if u.is_active)
    return UserStatsResponse(
        total_users=total_users,
        active_users=active_users,
        inactive_users=total_users - active_users,
        total_admins=sum(1 for u in users if u.role == UserRole.ADMIN),
        total_hods=sum(1 for u in users if u.role == UserRole.HOD),
        total_staff=sum(1 for u in users if u.role == UserRole.STAFF),
    )
