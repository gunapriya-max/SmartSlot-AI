from typing import List, Optional

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.dependencies.auth import get_current_user, require_roles
from app.models.space import SpaceType
from app.models.user import User, UserRole
from app.schemas.auth import MessageResponse
from app.schemas.space import SpaceCreate, SpaceResponse, SpaceStatsResponse, SpaceUpdate
from app.services import space_service

router = APIRouter(prefix="/spaces", tags=["Space & Infrastructure Management"])


@router.get("/stats", response_model=SpaceStatsResponse)
def get_stats(
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    """Return space statistics for the Space Management dashboard."""
    return space_service.get_space_stats(db)


@router.get("", response_model=List[SpaceResponse])
def list_spaces(
    search: Optional[str] = Query(default=None, description="Search by name, ID, building, or department"),
    department: Optional[str] = Query(default=None, description="Filter by department"),
    space_type: Optional[SpaceType] = Query(default=None, description="Filter by space type"),
    is_active: Optional[bool] = Query(default=None, description="Filter by operational status"),
    sort_by: Optional[str] = Query(default=None, description="Sort by capacity_asc or capacity_desc"),
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    """List all registered spaces (Admin, HOD, and Staff)."""
    return space_service.list_spaces(
        db=db,
        search=search,
        department=department,
        space_type=space_type,
        is_active=is_active,
        sort_by=sort_by,
    )


@router.post("", response_model=SpaceResponse, status_code=status.HTTP_201_CREATED)
def create_space(
    payload: SpaceCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles([UserRole.ADMIN, UserRole.HOD])),
):
    """Register a new space (Admin or HOD for their department)."""
    return space_service.create_space(db=db, payload=payload, current_user=current_user)


@router.get("/{id}", response_model=SpaceResponse)
def get_space(
    id: int,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    """Get detailed information for a single space."""
    return space_service.get_space_by_id(db=db, id=id)


@router.patch("/{id}", response_model=SpaceResponse)
def update_space(
    id: int,
    payload: SpaceUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles([UserRole.ADMIN, UserRole.HOD])),
):
    """Update a space (Admin or HOD for their department)."""
    return space_service.update_space(db=db, id=id, payload=payload, current_user=current_user)


@router.delete("/{id}", response_model=MessageResponse)
def delete_space(
    id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles([UserRole.ADMIN, UserRole.HOD])),
):
    """Delete a space (Admin or HOD for their department)."""
    space_service.delete_space(db=db, id=id, current_user=current_user)
    return MessageResponse(message="Space deleted successfully.")
