"""Safely reset the password for an existing Admin user without creating duplicates."""
import argparse
import getpass
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.core.security import get_password_hash  # noqa: E402
from app.db.database import SessionLocal  # noqa: E402
from app.models.user import User  # noqa: E402


def main() -> None:
    parser = argparse.ArgumentParser(description="Reset password for an existing SmartSlot AI user")
    parser.add_argument(
        "--email",
        default="admin@smartslot.edu",
        help="Email address of the existing user (default: admin@smartslot.edu)",
    )
    args = parser.parse_args()

    password = getpass.getpass("Enter new password (min 8 chars): ")
    confirm = getpass.getpass("Confirm new password: ")

    if password != confirm:
        print("Error: Passwords do not match.")
        sys.exit(1)
    if len(password) < 8:
        print("Error: Password must be at least 8 characters long.")
        sys.exit(1)

    db = SessionLocal()
    try:
        email = args.email.lower().strip()
        user = db.query(User).filter(User.email == email).first()
        if not user:
            print(f"Error: User '{email}' not found.")
            sys.exit(1)

        user.hashed_password = get_password_hash(password)
        db.commit()
        print(f"Password updated successfully for '{email}'.")
    finally:
        db.close()


if __name__ == "__main__":
    main()
