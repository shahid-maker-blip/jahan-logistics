import os

import traceback

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import inspect, text

from app import extended_models, models  # noqa: F401  (register tables)
from app.database import Base, engine
from app.email_service import email_configured
from app.routes.admin import router as admin_router
from app.routes.assistant import LAST_AI_ERROR, router as assistant_router
from app.routes.auth import router as auth_router
from app.routes.enquiries import router as enquiries_router
from app.routes.portal import router as portal_router

# Create database tables
Base.metadata.create_all(bind=engine)

# Lightweight forward migration for existing customer databases.
with engine.begin() as connection:
    columns = {c["name"] for c in inspect(connection).get_columns("customers")}
    if "email_verified" not in columns:
        connection.execute(text("ALTER TABLE customers ADD COLUMN email_verified BOOLEAN NOT NULL DEFAULT FALSE"))
    if "role" not in columns:
        connection.execute(text("ALTER TABLE customers ADD COLUMN role VARCHAR(20) NOT NULL DEFAULT 'customer'"))

    # Shipments can now be created for walk-in customers without an account.
    ship_cols = {c["name"]: c for c in inspect(connection).get_columns("shipments")}
    for name, ddl in (("customer_name", "VARCHAR(150)"), ("customer_phone", "VARCHAR(40)"),
                      ("customer_email", "VARCHAR(255)")):
        if name not in ship_cols:
            connection.execute(text(f"ALTER TABLE shipments ADD COLUMN {name} {ddl}"))
    if engine.dialect.name == "postgresql" and not ship_cols["customer_id"]["nullable"]:
        connection.execute(text("ALTER TABLE shipments ALTER COLUMN customer_id DROP NOT NULL"))

app = FastAPI(
    title="Jahan Logistics API",
    description="Backend API for Jahan Logistics customer services",
    version="1.1.0",
)

default_origins = [
    "https://jahan-logistics.pages.dev",
    "https://jahan-logistics-web.vercel.app",
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:5174",
    "http://127.0.0.1:5174",
]
extra_origins = [o.strip().rstrip("/") for o in os.getenv("CORS_ORIGINS", "").split(",") if o.strip()]

@app.middleware("http")
async def catch_errors(request: Request, call_next):
    """Turn crashes into JSON errors. Registered before CORS so the response still
    carries CORS headers and the website can read the message."""
    try:
        return await call_next(request)
    except Exception:
        print("[SERVER ERROR]", traceback.format_exc())
        return JSONResponse(status_code=500, content={"detail": "Something went wrong on our side. Please try again."})


app.add_middleware(
    CORSMiddleware,
    allow_origins=default_origins + extra_origins,
    # Cloudflare preview deployments, e.g. https://abc123.jahan-logistics.pages.dev
    # Cloudflare previews (*.jahan-logistics.pages.dev) and Vercel frontend
    # deployments (jahan-logistics-web*.vercel.app).
    allow_origin_regex=r"https://(([a-z0-9-]+\.)?jahan-logistics\.pages\.dev|jahan-logistics-web[a-z0-9-]*\.vercel\.app)",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router)
app.include_router(portal_router)
app.include_router(admin_router)
app.include_router(enquiries_router)
app.include_router(assistant_router)


@app.get("/")
def home():
    return {"message": "Welcome to Jahan Logistics API", "status": "running"}


@app.get("/health")
def health_check():
    try:
        with engine.connect() as connection:
            connection.execute(text("SELECT 1"))
        database = "connected"
    except Exception:
        database = "unavailable"
    return {
        "status": "healthy" if database == "connected" else "degraded",
        "database": database,
        "email": "configured" if email_configured() else "not configured",
        "assistant": "ai" if os.getenv("GROQ_API_KEY", "").strip() else "built-in answers (GROQ_API_KEY not set)",
        "assistant_last_error": LAST_AI_ERROR["message"] or None,
    }
