import argparse
from pathlib import Path
import sys

from sqlalchemy import select


ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from app.core.security import get_password_hash
from app.db.session import SessionLocal
from app.models import User
from app.models.enums import RoleEnum


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Create or update an admin user.")
    parser.add_argument("--username", required=True)
    parser.add_argument("--password", required=True)
    parser.add_argument("--email", default=None)
    parser.add_argument("--nickname", default="管理员")
    return parser.parse_args()


def main() -> None:
    args = parse_args()
    with SessionLocal() as db:
        existing = db.execute(select(User).where(User.username == args.username)).scalar_one_or_none()
        if existing:
            existing.password_hash = get_password_hash(args.password)
            existing.role = RoleEnum.admin
            existing.email = args.email
            existing.nickname = args.nickname
            db.add(existing)
        else:
            db.add(
                User(
                    username=args.username,
                    password_hash=get_password_hash(args.password),
                    role=RoleEnum.admin,
                    email=args.email,
                    nickname=args.nickname,
                    is_active=True,
                )
            )
        db.commit()
    print("Admin user is ready.")


if __name__ == "__main__":
    main()
