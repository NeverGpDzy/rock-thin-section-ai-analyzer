from pathlib import Path
import sys


ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from app.core.config import get_settings
from app.db.init_db import create_db_and_tables, create_initial_admin
from app.db.session import SessionLocal
from app.utils.storage import ensure_storage_dirs


def main() -> None:
    settings = get_settings()
    ensure_storage_dirs(settings)
    create_db_and_tables()
    with SessionLocal() as db:
        create_initial_admin(db)
    print("Database initialized.")


if __name__ == "__main__":
    main()
