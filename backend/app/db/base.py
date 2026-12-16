# Import all models here so SQLAlchemy metadata registers them
# Future modules (spaces, cameras, bookings, etc.) will also be imported here.
from app.db.database import Base  # noqa: F401
from app.models.user import User  # noqa: F401
from app.models.space import Space  # noqa: F401
from app.models.camera import Camera, OccupancySnapshot  # noqa: F401
from app.models.booking import Booking  # noqa: F401
from app.models.face import FaceProfile  # noqa: F401
from app.models.recommendation_log import RecommendationLog  # noqa: F401
