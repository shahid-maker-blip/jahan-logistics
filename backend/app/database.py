import os

from dotenv import load_dotenv
from sqlalchemy import create_engine
from sqlalchemy.engine import URL
from sqlalchemy.orm import declarative_base, sessionmaker

load_dotenv()


def _database_url():
    """Pick the database connection.

    1. DATABASE_URL (Neon, Supabase... e.g. postgresql://user:pass@host/db)
    2. DB_HOST / DB_NAME / DB_USER / DB_PASSWORD (local PostgreSQL)
    3. A local SQLite file, so the API always starts in development.
    """
    url = (os.getenv("DATABASE_URL") or os.getenv("POSTGRES_URL") or "").strip()
    if not url:
        # Vercel storage connections may add a prefix, e.g. STORAGE_DATABASE_URL.
        for key, value in sorted(os.environ.items()):
            if value and (key.endswith("_DATABASE_URL") or key.endswith("_POSTGRES_URL")) \
                    and "UNPOOLED" not in key and "NON_POOLING" not in key:
                url = value.strip()
                break
    if url:
        if url.startswith("postgres://"):
            url = "postgresql://" + url[len("postgres://"):]
        if url.startswith("postgresql://"):
            url = "postgresql+psycopg://" + url[len("postgresql://"):]
        return url

    if os.getenv("DB_NAME") and os.getenv("DB_USER"):
        return URL.create(
            drivername="postgresql+psycopg",
            username=os.getenv("DB_USER"),
            password=os.getenv("DB_PASSWORD"),
            host=os.getenv("DB_HOST", "localhost"),
            port=int(os.getenv("DB_PORT", "5432")),
            database=os.getenv("DB_NAME"),
        )

    return "sqlite:///./jahan_logistics.db"


DATABASE_URL = _database_url()
IS_SQLITE = str(DATABASE_URL).startswith("sqlite")

engine = create_engine(
    DATABASE_URL,
    pool_pre_ping=True,
    connect_args={"check_same_thread": False} if IS_SQLITE else {},
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
