import html
import os

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy.orm import Session

from app.database import get_db
from app.email_service import send_email
from app.extended_models import Enquiry

router = APIRouter(prefix="/enquiries", tags=["Enquiries"])


def notify_address() -> str:
    # Where the website's quote and contact messages are delivered.
    return os.getenv("QUOTE_NOTIFY_EMAIL", "shahidraaza30@gmail.com")


class QuoteRequest(BaseModel):
    name: str = Field(min_length=2, max_length=150)
    email: EmailStr
    phone: str = Field(min_length=5, max_length=40)
    freight_type: str = Field(min_length=2, max_length=60)
    origin: str = Field(min_length=2, max_length=180)
    destination: str = Field(min_length=2, max_length=180)
    details: str | None = Field(default=None, max_length=4000)
    website: str | None = None  # honeypot: real visitors leave this empty


class ContactRequest(BaseModel):
    name: str = Field(min_length=2, max_length=150)
    email: EmailStr
    message: str = Field(min_length=2, max_length=4000)
    website: str | None = None  # honeypot


def _html_table(title: str, rows: list[tuple[str, str]]) -> str:
    cells = "".join(
        f"<tr><td style='padding:8px 12px;color:#667085;border-bottom:1px solid #eee'>{html.escape(k)}</td>"
        f"<td style='padding:8px 12px;border-bottom:1px solid #eee'><strong>{html.escape(v or '-')}</strong></td></tr>"
        for k, v in rows
    )
    return (
        "<div style='font-family:Arial,sans-serif;max-width:620px'>"
        f"<h2 style='color:#e96519'>{html.escape(title)}</h2>"
        f"<table style='border-collapse:collapse;width:100%'>{cells}</table>"
        "<p style='color:#98a2b3;font-size:12px'>Sent from the Jahan Logistics website. "
        "Reply to this email to answer the customer directly.</p></div>"
    )


def _deliver(db: Session, enquiry: Enquiry, title: str, rows: list[tuple[str, str]],
             confirmation: str):
    text = title + "\n\n" + "\n".join(f"{k}: {v or '-'}" for k, v in rows)
    sent = send_email(
        notify_address(),
        f"{title} - {enquiry.name}",
        text,
        html=_html_table(title, rows),
        reply_to=enquiry.email,
    )
    try:
        enquiry.email_sent = sent
        db.commit()
    except Exception as error:  # e.g. the database connection dropped while emailing
        db.rollback()
        print(f"[DB WARNING] could not save email_sent flag: {error}")
    enquiry.email_sent = sent
    # Courtesy confirmation to the customer (failure is not an error).
    try:
        send_email(
            enquiry.email,
            "We received your enquiry - Jahan Logistics",
            f"Hello {enquiry.name},\n\n{confirmation}\n\nJahan Logistics\nAliraza@jahanlogistics.com.pk",
        )
    except Exception as error:
        print(f"[EMAIL ERROR] confirmation: {error}")


@router.post("/quote", status_code=status.HTTP_201_CREATED)
def request_quote(data: QuoteRequest, db: Session = Depends(get_db)):
    if data.website:
        return {"message": "Thank you."}
    enquiry = Enquiry(kind="quote", name=data.name.strip(), email=str(data.email).lower(),
                      phone=data.phone.strip(), freight_type=data.freight_type,
                      origin=data.origin.strip(), destination=data.destination.strip(),
                      message=(data.details or "").strip() or None)
    db.add(enquiry)
    db.commit()
    db.refresh(enquiry)
    _deliver(db, enquiry, "New quote request", [
        ("Name", enquiry.name), ("Email", enquiry.email), ("Phone", enquiry.phone),
        ("Freight type", enquiry.freight_type), ("Origin", enquiry.origin),
        ("Destination", enquiry.destination), ("Shipment details", enquiry.message or ""),
    ], f"Thank you for your quote request for {enquiry.freight_type} from {enquiry.origin} "
       f"to {enquiry.destination}. Our team will contact you shortly.")
    if not enquiry.email_sent:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE,
                            "Your request was saved, but email delivery failed. "
                            "Please also email Aliraza@jahanlogistics.com.pk.")
    return {"message": "Thank you! Your quote request has been sent. We will contact you shortly.",
            "id": enquiry.id}


@router.post("/contact", status_code=status.HTTP_201_CREATED)
def contact(data: ContactRequest, db: Session = Depends(get_db)):
    if data.website:
        return {"message": "Thank you."}
    enquiry = Enquiry(kind="contact", name=data.name.strip(), email=str(data.email).lower(),
                      message=data.message.strip())
    db.add(enquiry)
    db.commit()
    db.refresh(enquiry)
    _deliver(db, enquiry, "New website enquiry", [
        ("Name", enquiry.name), ("Email", enquiry.email), ("Message", enquiry.message or ""),
    ], "Thank you for contacting Jahan Logistics. Our team will reply to you shortly.")
    if not enquiry.email_sent:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE,
                            "Your message was saved, but email delivery failed. "
                            "Please also email Aliraza@jahanlogistics.com.pk.")
    return {"message": "Thank you! Your message has been sent.", "id": enquiry.id}
