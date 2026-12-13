from datetime import datetime
from typing import Optional

from fastapi import APIRouter, Depends, Header, HTTPException, status
from jose import JWTError, jwt
from pydantic import BaseModel, Field
from sqlalchemy import desc, func
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Customer
from app.extended_models import Enquiry, Shipment, ShipmentEvent
from app.security import SECRET_KEY, ALGORITHM

router = APIRouter(prefix="/admin", tags=["Administration"])


def require_admin(authorization: str = Header(default=""), db: Session = Depends(get_db)) -> Customer:
    if not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Bearer token required")
    try:
        payload = jwt.decode(authorization[7:], SECRET_KEY, algorithms=[ALGORITHM])
        customer_id = int(payload.get("sub"))
    except (JWTError, TypeError, ValueError):
        raise HTTPException(status_code=401, detail="Invalid or expired token")
    account = db.query(Customer).filter(Customer.id == customer_id).first()
    if not account or not account.is_active:
        raise HTTPException(status_code=401, detail="Account unavailable")
    if account.role != "admin":
        raise HTTPException(status_code=403, detail="Administrator access required")
    return account


class AccountStatusUpdate(BaseModel):
    is_active: bool


class AdminShipmentCreate(BaseModel):
    customer_id: Optional[int] = None          # a registered customer, or...
    customer_name: Optional[str] = Field(default=None, max_length=150)  # ...a name typed by the admin
    customer_phone: Optional[str] = Field(default=None, max_length=40)
    customer_email: Optional[str] = Field(default=None, max_length=255)
    tracking_number: str = Field(min_length=4, max_length=80)
    carrier: str = Field(default="Jahan Logistics", max_length=80)
    service: Optional[str] = None
    origin: str = Field(min_length=2, max_length=180)
    destination: str = Field(min_length=2, max_length=180)
    estimated_delivery: Optional[datetime] = None


class ShipmentEventCreate(BaseModel):
    status: str = Field(min_length=2, max_length=80)
    location: Optional[str] = None
    description: Optional[str] = None


@router.get("/dashboard")
def admin_dashboard(_: Customer = Depends(require_admin), db: Session = Depends(get_db)):
    return {
        "total_customers": db.query(func.count(Customer.id)).scalar() or 0,
        "active_customers": db.query(func.count(Customer.id)).filter(Customer.is_active.is_(True)).scalar() or 0,
        "total_shipments": db.query(func.count(Shipment.id)).scalar() or 0,
        "in_transit": db.query(func.count(Shipment.id)).filter(Shipment.status.in_(["In Transit", "in transit", "Out for delivery", "Picked up"])).scalar() or 0,
        "delivered": db.query(func.count(Shipment.id)).filter(func.lower(Shipment.status) == "delivered").scalar() or 0,
    }


@router.get("/customers")
def list_customers(_: Customer = Depends(require_admin), db: Session = Depends(get_db)):
    customers = db.query(Customer).order_by(desc(Customer.created_at)).all()
    return [{"id": c.id, "full_name": c.full_name, "email": c.email, "phone": c.phone,
             "company": c.company, "role": c.role, "is_active": c.is_active,
             "email_verified": c.email_verified, "created_at": c.created_at.isoformat() if c.created_at else None}
            for c in customers]


@router.patch("/customers/{customer_id}/status")
def update_customer_status(customer_id: int, data: AccountStatusUpdate,
                           _: Customer = Depends(require_admin), db: Session = Depends(get_db)):
    customer = db.query(Customer).filter(Customer.id == customer_id).first()
    if not customer:
        raise HTTPException(status_code=404, detail="Customer not found")
    if customer.role == "admin":
        raise HTTPException(status_code=400, detail="Admin accounts cannot be disabled here")
    customer.is_active = data.is_active
    db.commit()
    return {"message": "Customer account updated", "id": customer.id, "is_active": customer.is_active}


def _create_shipment(data: AdminShipmentCreate, admin: Customer, db: Session):
    customer = None
    if data.customer_id:
        customer = db.query(Customer).filter(Customer.id == data.customer_id).first()
        if not customer:
            raise HTTPException(status_code=404, detail="Customer not found")
    name = (data.customer_name or "").strip() or (customer.full_name if customer else "")
    if not name:
        raise HTTPException(status_code=422, detail="Enter the customer's name or choose a registered customer")
    number = data.tracking_number.strip().upper()
    if db.query(Shipment).filter(func.upper(Shipment.tracking_number) == number).first():
        raise HTTPException(status_code=409, detail="Tracking number already exists")
    email = (data.customer_email or "").strip().lower() or (customer.email if customer else None)
    shipment = Shipment(customer_id=customer.id if customer else None, customer_name=name,
                        customer_phone=(data.customer_phone or "").strip() or (customer.phone if customer else None),
                        customer_email=email, tracking_number=number,
                        carrier=data.carrier, service=data.service, origin=data.origin,
                        destination=data.destination, status="Shipment created",
                        estimated_delivery=data.estimated_delivery)
    db.add(shipment)
    db.flush()
    db.add(ShipmentEvent(shipment_id=shipment.id, status="Shipment created", location=data.origin,
                         description="Shipment booked", source="admin"))
    db.commit()
    db.refresh(shipment)
    return {"id": shipment.id, "tracking_number": shipment.tracking_number,
            "customer_name": shipment.customer_name, "status": shipment.status}


@router.post("/shipments", status_code=status.HTTP_201_CREATED)
def create_shipment(data: AdminShipmentCreate, admin: Customer = Depends(require_admin),
                    db: Session = Depends(get_db)):
    return _create_shipment(data, admin, db)


@router.post("/shipments/{customer_id}", status_code=status.HTTP_201_CREATED)
def create_shipment_for_customer(customer_id: int, data: AdminShipmentCreate,
                                 admin: Customer = Depends(require_admin), db: Session = Depends(get_db)):
    data.customer_id = customer_id
    return _create_shipment(data, admin, db)


@router.post("/shipments/{tracking_number}/events")
def add_shipment_event(tracking_number: str, data: ShipmentEventCreate,
                       _: Customer = Depends(require_admin), db: Session = Depends(get_db)):
    shipment = db.query(Shipment).filter(Shipment.tracking_number == tracking_number).first()
    if not shipment:
        raise HTTPException(status_code=404, detail="Shipment not found")
    shipment.status = data.status
    db.add(ShipmentEvent(shipment_id=shipment.id, status=data.status, location=data.location,
                         description=data.description, source="admin"))
    db.commit()
    return {"message": "Shipment event added", "tracking_number": tracking_number, "status": shipment.status}


@router.get("/shipments")
def list_shipments(_: Customer = Depends(require_admin), db: Session = Depends(get_db)):
    rows = (db.query(Shipment, Customer)
            .outerjoin(Customer, Customer.id == Shipment.customer_id)
            .order_by(desc(Shipment.updated_at)).all())
    return [{"id": s.id, "tracking_number": s.tracking_number, "status": s.status,
             "origin": s.origin, "destination": s.destination, "carrier": s.carrier,
             "service": s.service,
             "customer_name": s.customer_name or (c.full_name if c else ""),
             "customer_email": s.customer_email or (c.email if c else ""),
             "customer_phone": s.customer_phone or (c.phone if c else ""),
             "registered": c is not None,
             "updated_at": s.updated_at.isoformat() if s.updated_at else None}
            for s, c in rows]


@router.get("/enquiries")
def list_enquiries(_: Customer = Depends(require_admin), db: Session = Depends(get_db)):
    rows = db.query(Enquiry).order_by(desc(Enquiry.created_at)).limit(200).all()
    return [{"id": e.id, "kind": e.kind, "name": e.name, "email": e.email, "phone": e.phone,
             "freight_type": e.freight_type, "origin": e.origin, "destination": e.destination,
             "message": e.message, "email_sent": e.email_sent,
             "created_at": e.created_at.isoformat() if e.created_at else None}
            for e in rows]


@router.delete("/shipments/{tracking_number}")
def delete_shipment(tracking_number: str, _: Customer = Depends(require_admin),
                    db: Session = Depends(get_db)):
    number = tracking_number.strip().upper()
    shipment = db.query(Shipment).filter(func.upper(Shipment.tracking_number) == number).first()
    if not shipment:
        raise HTTPException(status_code=404, detail="Shipment not found")
    db.query(ShipmentEvent).filter(ShipmentEvent.shipment_id == shipment.id).delete(synchronize_session=False)
    db.delete(shipment)
    db.commit()
    return {"message": f"Shipment {shipment.tracking_number} deleted", "tracking_number": shipment.tracking_number}


@router.post("/test-email")
def test_email(admin: Customer = Depends(require_admin)):
    """Send a test email to the quote inbox and report Brevo's exact answer."""
    import os
    from app.email_service import LAST_ERROR, _sender, send_email
    to = os.getenv("QUOTE_NOTIFY_EMAIL", "shahidraaza30@gmail.com")
    ok = send_email(to, "Jahan Logistics - test email",
                    "This is a test email from your Jahan Logistics website. Email delivery is working.")
    return {"sent": ok, "to": to, "from": _sender()[1], "error": LAST_ERROR["message"] or None,
            "brevo_key_prefix": (os.getenv("BREVO_API_KEY", "")[:8] + "…") if os.getenv("BREVO_API_KEY") else None}
