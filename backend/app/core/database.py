"""
Weave Database Engine & Session Management
Supports PostgreSQL 15 with resilient local SQLite fallback for development.
"""

import logging
from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker, declarative_base
from backend.app.core.config import settings

logger = logging.getLogger(__name__)


def _enable_sqlite_foreign_keys(dbapi_connection, _connection_record):
    cursor = dbapi_connection.cursor()
    cursor.execute("PRAGMA foreign_keys=ON")
    cursor.execute("PRAGMA journal_mode=WAL")
    cursor.execute("PRAGMA busy_timeout=15000")
    cursor.close()


def build_engine(database_url: str | None = None):
    """Creates a SQLAlchemy engine with PostgreSQL -> SQLite fallback."""
    target_url = database_url or settings.DATABASE_URL
    connect_args = {"check_same_thread": False} if target_url.startswith("sqlite") else {}

    try:
        eng = create_engine(
            target_url,
            connect_args=connect_args,
            pool_pre_ping=True,
        )
        with eng.connect():
            logger.info(
                f"Database connection established successfully: "
                f"{eng.url.render_as_string(hide_password=True)}"
            )
    except Exception as e:
        logger.warning(f"Could not connect to configured DB ({target_url}): {e}")
        sqlite_url = f"sqlite:///{settings.SQLITE_DB_PATH}"
        logger.warning(f"Falling back to local SQLite database: {sqlite_url}")
        eng = create_engine(
            sqlite_url,
            connect_args={"check_same_thread": False},
            pool_pre_ping=True,
        )

    if eng.url.get_backend_name() == "sqlite":
        event.listen(eng, "connect", _enable_sqlite_foreign_keys)

    return eng


engine = build_engine()
SessionLocal = sessionmaker(autocommit=False, autoflush=False, expire_on_commit=False, bind=engine)
Base = declarative_base()


def get_db():
    """Dependency that yields an active database session and closes on exit."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def init_db():
    """Initializes all database tables defined in SQLAlchemy models."""
    from backend.app.models.models import (  # noqa: F401
        User, RefreshToken, Upload, Generation, ConceptImage, ImageScore, EditEvent, Board, BoardItem, SavedLook
    )
    Base.metadata.create_all(bind=engine)
    logger.info("All Weave database tables verified/created successfully.")
