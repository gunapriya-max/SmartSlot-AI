"""Initialize SmartSlot AI MySQL database tables."""
import sys
from pathlib import Path

# Add backend root to sys.path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.db.base import Base  # noqa: E402
from app.db.database import engine  # noqa: E402


def init_db() -> None:
    print("Creating database tables in MySQL...")
    Base.metadata.create_all(bind=engine)
    print("Database tables created successfully.")


if __name__ == "__main__":
    init_db()
