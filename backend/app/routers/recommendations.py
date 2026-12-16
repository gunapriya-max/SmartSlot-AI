from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.dependencies.auth import get_current_user
from app.models.user import User
from app.schemas.recommendation import RecommendationRequest, RecommendationResponse
from app.services import recommendation_service

router = APIRouter(prefix="/recommendations", tags=["Smart Space Recommendation"])


@router.post("", response_model=RecommendationResponse)
def get_recommendations(
    payload: RecommendationRequest,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    """Recommend eligible spaces and alternatives based on user requirements and live occupancy."""
    return recommendation_service.recommend_spaces(db=db, req=payload)
