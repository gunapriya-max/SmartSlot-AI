"""Create an initial Admin user securely from CLI arguments or interactive prompt."""
import argparse
import getpass
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.core.security import get_password_hash  # noqa: E402
from app.db.database import SessionLocal  # noqa: E402
from app.models.user import User, UserRole  # noqa: E402


def main() -> None:
    parser = argparse.ArgumentParser(description="Create initial SmartSlot AI Admin user")
    parser.add_argument("--name", default="System Administrator", help="Admin full name")
    parser.add_argument("--email", required=True, help="Admin email address")
    parser.add_argument("--department", default="Administration", help="Department name")
    parser.add_argument("--phone", default=None, help="Phone number (optional)")
    args = parser.parse_args()

    password = getpass.getpass("Enter Admin password (min 8 chars): ")
    confirm = getpass.getpass("Confirm Admin password: ")

    if password != confirm:
        print("Error: Passwords do not match.")
        sys.exit(1)
    if len(password) < 8:
        print("Error: Password must be at least 8 characters long.")
        sys.exit(1)

    db = SessionLocal()
    try:
        email = args.email.lower().strip()
        existing = db.query(User).filter(User.email == email).first()
        if existing:
            print(f"Error: User with email '{email}' already exists.")
            sys.exit(1)

        admin = User(
            full_name=args.name.strip(),
            email=email,
            hashed_password=get_password_hash(password),
            role=UserRole.ADMIN,
            department=args.department.strip(),
            phone_number=args.phone,
            is_active=True,
        )
        db.add(admin)
        db.commit()
        print(f"Admin user '{email}' created successfully.")
    finally:
        db.close()


if __name__ == "__main__":
    main()
