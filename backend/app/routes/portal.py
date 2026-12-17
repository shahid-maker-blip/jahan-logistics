
import os
import secrets
import hashlib
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Header
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session
from sqlalchemy import desc, func, or_
from jose import jwt, JWTError

from app.database import get_db
from app.models import Customer
from app.extended_models import Shipment, ShipmentEvent, AccountToken
from app.security import SECRET_KEY, ALGORITHM, hash_password
from app.email_service import send_account_email


router = APIRouter(tags=["Customer Portal"])


# ============================================
# AUTHENTICATION
# ============================================

def current_customer(
    authorization: str = Header(default=""),
    db: Session = Depends(get_db)
):
    if not authorization.startswith("Bearer "):
        raise HTTPException(401, "Bearer token required")

    try:
        payload = jwt.decode(
            authorization[7:],
            SECRET_KEY,
            algorithms=[ALGORITHM]
        )
        cid = int(payload.get("sub"))
    except (JWTError, TypeError, ValueError):
        raise HTTPException(401, "Invalid or expired token")

    customer = db.query(Customer).filter(
        Customer.id == cid,
        Customer.is_active == True
    ).first()

    if not customer:
        raise HTTPException(401, "Customer account unavailable")

    if customer.role != "customer":
        raise HTTPException(403, "Customer account access required")

    return customer


# ============================================
# REQUEST MODELS
# ============================================

class TokenEmail(BaseModel):
    email: str


class TokenAction(BaseModel):
    token: str


class PasswordChange(BaseModel):
    token: str
    new_password: str = Field(min_length=8, max_length=72)


class ShipmentCreate(BaseModel):
    tracking_number: str = Field(min_length=4, max_length=80)
    carrier: str = "Jahan Logistics"
    service: str | None = None
    origin: str
    destination: str
    estimated_delivery: datetime | None = None


class EventCreate(BaseModel):
    status: str
    location: str | None = None
    description: str | None = None


class CarrierWebhook(BaseModel):
    tracking_number: str
    status: str
    location: str | None = None
    description: str | None = None
    occurred_at: datetime | None = None


# ============================================
# ACCOUNT TOKEN HELPERS
# ============================================

def token_digest(token):
    return hashlib.sha256(token.encode()).hexdigest()


def issue_account_token(db, customer, purpose):
    raw = secrets.token_urlsafe(36)

    expiry_hours = 24 if purpose == "verify" else 1

    record = AccountToken(
        customer_id=customer.id,
        token_hash=token_digest(raw),
        purpose=purpose,
        expires_at=datetime.now(timezone.utc)
        + timedelta(hours=expiry_hours)
    )

    db.add(record)
    db.commit()

    return raw


def token_customer(db, raw, purpose):
    row = db.query(AccountToken).filter_by(
        token_hash=token_digest(raw),
        purpose=purpose,
        used=False
    ).first()

    if not row:
        raise HTTPException(400, "Token is invalid or expired")

    expiry = row.expires_at

    if expiry.tzinfo is None:
        expiry = expiry.replace(tzinfo=timezone.utc)

    if expiry < datetime.now(timezone.utc):
        raise HTTPException(400, "Token is invalid or expired")

    customer = db.query(Customer).filter_by(
        id=row.customer_id
    ).first()

    if not customer:
        raise HTTPException(400, "Account not found")

    return row, customer


# ============================================
# EMAIL VERIFICATION
# ============================================

@router.post("/account/request-verification")
def request_verification(
    data: TokenEmail,
    db: Session = Depends(get_db)
):
    customer = db.query(Customer).filter(
        Customer.email == data.email.strip().lower()
    ).first()

    if not customer:
        return {
            "message": "If the account exists, a verification email will be sent."
        }

    sent = send_verification(db, customer)

    return {
        "message": "Verification email sent."
        if sent else
        "Email service is not configured. Please contact support."
    }


def frontend_url():
    return os.getenv("FRONTEND_URL", "https://jahan-logistics-web.vercel.app").rstrip("/")


def send_verification(db, customer):
    raw = issue_account_token(db, customer, "verify")
    url = f"{frontend_url()}/verify-email?token={raw}"
    sent = send_account_email(
        customer.email,
        "Verify your Jahan Logistics account",
        f"Hello {customer.full_name},\n\nWelcome to Jahan Logistics. Open this link to verify "
        f"your email (valid 24 hours):\n{url}\n"
    )
    if not sent:
        print(f"\nEMAIL VERIFICATION LINK: {url}\n")
    return sent


@router.post("/account/verify-email")
def verify_email(
    data: TokenAction,
    db: Session = Depends(get_db)
):
    row, customer = token_customer(
        db, data.token, "verify"
    )

    customer.email_verified = True
    row.used = True

    db.commit()

    return {"message": "Email verified successfully."}


# ============================================
# FORGOT PASSWORD
# ============================================

@router.post("/account/forgot-password")
def forgot_password(
    data: TokenEmail,
    db: Session = Depends(get_db)
):
    customer = db.query(Customer).filter(
        Customer.email == data.email.strip().lower()
    ).first()

    if not customer:
        return {
            "message": "If the account exists, a password reset email will be sent."
        }

    raw = issue_account_token(db, customer, "reset")

    reset_url = f"{frontend_url()}/reset-password?token={raw}"

    sent = send_account_email(
        customer.email,
        "Reset your Jahan Logistics password",
        f"Reset your password using this link (valid 1 hour): {reset_url}"
    )

    if not sent:
        print(f"\nPASSWORD RESET LINK: {reset_url}\n")

    return {
        "message": "Password reset email sent."
        if sent else
        "Email service is not configured. Please contact support."
    }


# ============================================
# RESET PASSWORD
# ============================================

@router.post("/account/reset-password")
def reset_password(
    data: PasswordChange,
    db: Session = Depends(get_db)
):
    row, customer = token_customer(
        db, data.token, "reset"
    )

    customer.hashed_password = hash_password(
        data.new_password
    )

    row.used = True

    db.commit()

    return {
        "message": "Password updated successfully. You can now log in."
    }


# ============================================
# CUSTOMER DASHBOARD
# ============================================

def customer_shipments(db, customer):
    """Shipments linked to the account, plus ones the admin booked under the same email."""
    return db.query(Shipment).filter(
        or_(Shipment.customer_id == customer.id,
            func.lower(Shipment.customer_email) == customer.email.lower())
    ).order_by(desc(Shipment.created_at)).all()


@router.get("/customer/dashboard")
def dashboard(
    customer: Customer = Depends(current_customer),
    db: Session = Depends(get_db)
):
    shipments = customer_shipments(db, customer)

    return {
        "customer": {
            "id": customer.id,
            "full_name": customer.full_name,
            "email": customer.email,
            "email_verified": customer.email_verified
        },
        "total_shipments": len(shipments),
        "in_transit": sum(
            1 for s in shipments
            if s.status.lower() in (
                "in transit",
                "out for delivery",
                "picked up"
            )
        ),
        "delivered": sum(
            1 for s in shipments
            if s.status.lower() == "delivered"
        ),
        "shipments": [
            shipment_dict(s, db) for s in shipments
        ]
    }


def shipment_dict(s, db):
    events = db.query(ShipmentEvent).filter_by(
        shipment_id=s.id
    ).order_by(ShipmentEvent.event_time.asc()).all()

    return {
        "id": s.id,
        "tracking_number": s.tracking_number,
        "carrier": s.carrier,
        "service": s.service,
        "origin": s.origin,
        "destination": s.destination,
        "status": s.status,
        "estimated_delivery": (
            s.estimated_delivery.isoformat()
            if s.estimated_delivery else None
        ),
        "created_at": (
            s.created_at.isoformat()
            if s.created_at else None
        ),
        "events": [
            {
                "status": e.status,
                "location": e.location,
                "description": e.description,
                "event_time": (
                    e.event_time.isoformat()
                    if e.event_time else None
                ),
                "source": e.source
            }
            for e in events
        ]
    }


@router.get("/customer/shipments")
def shipment_history(
    customer: Customer = Depends(current_customer),
    db: Session = Depends(get_db)
):
    rows = customer_shipments(db, customer)

    return [shipment_dict(s, db) for s in rows]


# ============================================
# PUBLIC TRACKING
# ============================================

@router.get("/tracking/{tracking_number}")
def public_tracking(
    tracking_number: str,
    db: Session = Depends(get_db)
):
    number = tracking_number.strip()
    shipment = db.query(Shipment).filter(
        func.upper(Shipment.tracking_number) == number.upper()
    ).first()

    if not shipment:
        raise HTTPException(
            404,
            "No shipment found for this tracking number. Please check the number and try again."
        )

    return shipment_dict(shipment, db)


# ============================================
# STAFF / ADMIN OPERATIONS
# ============================================

def require_staff(x_staff_key: str | None, db):
    expected = os.getenv("STAFF_API_KEY")

    if (
        not expected
        or not x_staff_key
        or not secrets.compare_digest(expected, x_staff_key)
    ):
        raise HTTPException(403, "Staff API key required")


@router.post("/staff/shipments/{customer_id}", status_code=201)
def create_customer_shipment(
    customer_id: int,
    data: ShipmentCreate,
    x_staff_key: str | None = Header(default=None),
    db: Session = Depends(get_db)
):
    require_staff(x_staff_key, db)

    if not db.query(Customer).filter_by(id=customer_id).first():
        raise HTTPException(404, "Customer not found")

    if db.query(Shipment).filter_by(
        tracking_number=data.tracking_number
    ).first():
        raise HTTPException(409, "Tracking number already exists")

    shipment = Shipment(
        customer_id=customer_id,
        tracking_number=data.tracking_number,
        carrier=data.carrier,
        service=data.service,
        origin=data.origin,
        destination=data.destination,
        status="Shipment created",
        estimated_delivery=data.estimated_delivery
    )

    db.add(shipment)
    db.commit()
    db.refresh(shipment)

    db.add(
        ShipmentEvent(
            shipment_id=shipment.id,
            status="Shipment created",
            location=data.origin,
            description="Shipment record created",
            source="staff"
        )
    )

    db.commit()

    return shipment_dict(shipment, db)


@router.post("/staff/shipments/{tracking_number}/events")
def add_shipment_event(
    tracking_number: str,
    data: EventCreate,
    x_staff_key: str | None = Header(default=None),
    db: Session = Depends(get_db)
):
    require_staff(x_staff_key, db)

    shipment = db.query(Shipment).filter_by(
        tracking_number=tracking_number
    ).first()

    if not shipment:
        raise HTTPException(404, "Shipment not found")

    shipment.status = data.status

    db.add(
        ShipmentEvent(
            shipment_id=shipment.id,
            status=data.status,
            location=data.location,
            description=data.description,
            source="staff"
        )
    )

    db.commit()

    return {
        "message": "Shipment event recorded",
        "shipment": shipment_dict(shipment, db)
    }


# ============================================
# CARRIER WEBHOOK
# ============================================

@router.post("/integrations/carrier/webhook")
def carrier_webhook(
    data: CarrierWebhook,
    x_carrier_secret: str | None = Header(default=None),
    db: Session = Depends(get_db)
):
    secret = os.getenv("CARRIER_WEBHOOK_SECRET")

    if (
        not secret
        or not x_carrier_secret
        or not secrets.compare_digest(secret, x_carrier_secret)
    ):
        raise HTTPException(403, "Invalid carrier webhook secret")

    shipment = db.query(Shipment).filter_by(
        tracking_number=data.tracking_number
    ).first()

    if not shipment:
        raise HTTPException(404, "Shipment not found")

    shipment.status = data.status

    db.add(
        ShipmentEvent(
            shipment_id=shipment.id,
            status=data.status,
            location=data.location,
            description=data.description,
            source="carrier"
        )
    )

    db.commit()

    return {"message": "Carrier event accepted"}
