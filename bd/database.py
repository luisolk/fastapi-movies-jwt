import os
from urllib.parse import urlparse
from sqlalchemy import create_engine
from sqlalchemy.orm.session import sessionmaker
from sqlalchemy.orm import declarative_base

raw_db_url = os.getenv("DATABASE_URL", "").strip()

if raw_db_url:
    if raw_db_url.startswith("postgres://"):
        databaseUrl = raw_db_url.replace("postgres://", "postgresql://", 1)
    else:
        databaseUrl = raw_db_url
    parsed = urlparse(databaseUrl)
    DB_MODE = "PostgreSQL (Railway Cloud)"
    DB_HOST = parsed.hostname or "postgres.railway.internal"
    DB_NAME = (parsed.path or "/railway").lstrip("/") or "railway"
    engine = create_engine(databaseUrl, echo=False, pool_pre_ping=True)
else:
    sqliteName = "movies.sqlite"
    base_dir = os.path.dirname(os.path.realpath(__file__))
    databaseUrl = f"sqlite:///{os.path.join(base_dir, sqliteName)}"
    DB_MODE = "SQLite (Local)"
    DB_HOST = "localhost (archivo movies.sqlite)"
    DB_NAME = sqliteName
    engine = create_engine(
        databaseUrl,
        echo=False,
        connect_args={"check_same_thread": False},
    )

Session = sessionmaker(bind=engine)

Base = declarative_base()
