
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.database import Base, engine
from app import models
from app.routes.auth import router as auth_router
from app.routes.portal import router as portal_router
from app.routes.admin import router as admin_router
from app import extended_models
from sqlalchemy import inspect, text

# Create database tables
Base.metadata.create_all(bind=engine)
# Lightweight forward migration for existing customer databases.
with engine.begin() as connection:
    columns = {c['name'] for c in inspect(engine).get_columns('customers')}
    if 'email_verified' not in columns:
        connection.execute(text('ALTER TABLE customers ADD COLUMN email_verified BOOLEAN NOT NULL DEFAULT FALSE'))
    if 'role' not in columns:
        connection.execute(text("ALTER TABLE customers ADD COLUMN role VARCHAR(20) NOT NULL DEFAULT 'customer'"))

app = FastAPI(
    title="Jahan Logistics API",
    description="Backend API for Jahan Logistics customer services",
    version="1.0.0",
)

# Allow communication with the React frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:5174",
        "http://127.0.0.1:5174",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register authentication routes
app.include_router(auth_router)
app.include_router(portal_router)
app.include_router(admin_router)


@app.get("/")
def home():
    return {
        "message": "Welcome to Jahan Logistics API",
        "status": "running",
    }


@app.get("/health")
def health_check():
    return {
        "status": "healthy",
        "database": "connected",
    }
