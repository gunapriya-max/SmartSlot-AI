from typing import Dict, List, Optional

from fastapi import HTTPException, status
from sqlalchemy import asc, desc, or_
from sqlalchemy.orm import Session

from app.models.space import Space, SpaceType
from app.models.user import User, UserRole
from app.schemas.space import SpaceCreate, SpaceStatsResponse, SpaceUpdate


def _check_department_permission(current_user: User, target_department: str) -> None:
    """Ensure HODs can only manage spaces in their own department."""
    if current_user.role == UserRole.HOD:
        if current_user.department.strip().lower() != target_department.strip().lower():
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="HODs can only manage spaces belonging to their own department.",
            )


def list_spaces(
    db: Session,
    search: Optional[str] = None,
    department: Optional[str] = None,
    space_type: Optional[SpaceType] = None,
    is_active: Optional[bool] = None,
    sort_by: Optional[str] = None,
) -> List[Space]:
    """List spaces with search, filters, and optional capacity sorting."""
    query = db.query(Space)

    if search:
        term = f"%{search.strip()}%"
        query = query.filter(
            or_(
                Space.name.ilike(term),
                Space.space_id.ilike(term),
                Space.building_name.ilike(term),
                Space.department.ilike(term),
            )
        )

    if department:
        query = query.filter(Space.department.ilike(department.strip()))

    if space_type is not None:
        query = query.filter(Space.space_type == space_type)

    if is_active is not None:
        query = query.filter(Space.is_active == is_active)

    if sort_by == "capacity_asc":
        query = query.order_by(asc(Space.max_capacity))
    elif sort_by == "capacity_desc":
        query = query.order_by(desc(Space.max_capacity))
    else:
        query = query.order_by(desc(Space.created_at))

    return query.all()


def get_space_by_id(db: Session, id: int) -> Space:
    space = db.query(Space).filter(Space.id == id).first()
    if not space:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Space not found.",
        )
    return space


def create_space(db: Session, payload: SpaceCreate, current_user: User) -> Space:
    _check_department_permission(current_user, payload.department)

    normalized_space_id = payload.space_id.strip().upper()
    existing = db.query(Space).filter(Space.space_id == normalized_space_id).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"A space with Space ID '{normalized_space_id}' already exists.",
        )

    space = Space(
        space_id=normalized_space_id,
        name=payload.name.strip(),
        department=payload.department.strip(),
        space_type=payload.space_type,
        building_name=payload.building_name.strip(),
        floor_number=payload.floor_number.strip(),
        max_capacity=payload.max_capacity,
        num_seats=payload.num_seats,
        description=payload.description.strip() if payload.description else None,
        facilities=[f.strip() for f in payload.facilities if f.strip()],
        is_active=payload.is_active,
        created_by_id=current_user.id,
    )
    db.add(space)
    db.commit()
    db.refresh(space)
    return space


def update_space(db: Session, id: int, payload: SpaceUpdate, current_user: User) -> Space:
    space = get_space_by_id(db, id)
    _check_department_permission(current_user, space.department)

    if payload.department is not None:
        _check_department_permission(current_user, payload.department)
        space.department = payload.department.strip()

    if payload.space_id is not None:
        normalized_space_id = payload.space_id.strip().upper()
        existing = (
            db.query(Space)
            .filter(Space.space_id == normalized_space_id, Space.id != id)
            .first()
        )
        if existing:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Another space with Space ID '{normalized_space_id}' already exists.",
            )
        space.space_id = normalized_space_id

    if payload.name is not None:
        space.name = payload.name.strip()
    if payload.space_type is not None:
        space.space_type = payload.space_type
    if payload.building_name is not None:
        space.building_name = payload.building_name.strip()
    if payload.floor_number is not None:
        space.floor_number = payload.floor_number.strip()
    if payload.description is not None:
        space.description = payload.description.strip() or None
    if payload.facilities is not None:
        space.facilities = [f.strip() for f in payload.facilities if f.strip()]
    if payload.is_active is not None:
        space.is_active = payload.is_active

    new_capacity = payload.max_capacity if payload.max_capacity is not None else space.max_capacity
    new_seats = payload.num_seats if payload.num_seats is not None else space.num_seats
    if new_seats > new_capacity:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Number of seats cannot exceed maximum capacity.",
        )
    space.max_capacity = new_capacity
    space.num_seats = new_seats

    db.commit()
    db.refresh(space)
    return space


def delete_space(db: Session, id: int, current_user: User) -> None:
    space = get_space_by_id(db, id)
    _check_department_permission(current_user, space.department)
    db.delete(space)
    db.commit()


def get_space_stats(db: Session) -> SpaceStatsResponse:
    spaces = db.query(Space).all()
    total_spaces = len(spaces)
    active_spaces = sum(1 for s in spaces if s.is_active)
    total_capacity = sum(s.max_capacity for s in spaces)

    distribution: Dict[str, int] = {}
    for s in spaces:
        key = s.space_type.value if hasattr(s.space_type, "value") else str(s.space_type)
        distribution[key] = distribution.get(key, 0) + 1

    return SpaceStatsResponse(
        total_spaces=total_spaces,
        active_spaces=active_spaces,
        inactive_spaces=total_spaces - active_spaces,
        total_capacity=total_capacity,
        type_distribution=distribution,
    )
