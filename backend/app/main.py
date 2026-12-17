import logging
import os
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import get_settings
from app.db.base import Base
from app.db.database import engine
from app.routers import analytics, auth, bookings, cameras, face_recognition, health, recommendations, spaces, users

logger = logging.getLogger("uvicorn.error")
settings = get_settings()


@asynccontextmanager
async def lifespan(_: FastAPI):
    has_db_url = bool(os.getenv("DATABASE_URL"))
    has_mysql_url = bool(os.getenv("MYSQL_URL"))
    source = "DATABASE_URL" if has_db_url else ("MYSQL_URL" if has_mysql_url else "DB_HOST")
    db_host = engine.url.host
    logger.info(
        "DB startup diagnostics: DATABASE_URL_present=%s, MYSQL_URL_present=%s, source=%s, host=%s, is_localhost=%s",
        has_db_url,
        has_mysql_url,
        source,
        db_host,
        db_host in ("localhost", "127.0.0.1"),
    )
    try:
        Base.metadata.create_all(bind=engine)
        logger.info("Database tables verified/created successfully.")
    except Exception as exc:
        logger.error("Database initialization warning: %s", exc)
    yield


app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    lifespan=lifespan,
    description=(
        "SmartSlot AI – AI-Powered Intelligent Space Management, "
        "Occupancy Monitoring and Recommendation System (Module 01: Foundation & Auth)."
    ),
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# API v1 routes (future modules will register routers under /api/v1)
API_PREFIX = "/api/v1"
app.include_router(health.router, prefix=API_PREFIX)
app.include_router(auth.router, prefix=API_PREFIX)
app.include_router(users.router, prefix=API_PREFIX)
app.include_router(spaces.router, prefix=API_PREFIX)
app.include_router(cameras.router, prefix=API_PREFIX)
app.include_router(recommendations.router, prefix=API_PREFIX)
app.include_router(bookings.router, prefix=API_PREFIX)
app.include_router(face_recognition.router, prefix=API_PREFIX)
app.include_router(analytics.router, prefix=API_PREFIX)


@app.get("/")
def root():
    return {
        "message": f"Welcome to {settings.APP_NAME} API",
        "version": settings.APP_VERSION,
        "docs": "/docs",
    }
