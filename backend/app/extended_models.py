from sqlalchemy import Column, Integer, String, DateTime, ForeignKey, Text, Boolean
from sqlalchemy.sql import func
from app.database import Base

class Shipment(Base):
    __tablename__ = 'shipments'
    id = Column(Integer, primary_key=True)
    # Optional: a shipment can belong to a registered customer, or just carry a typed name.
    customer_id = Column(Integer, ForeignKey('customers.id'), nullable=True, index=True)
    customer_name = Column(String(150), nullable=True)
    customer_phone = Column(String(40), nullable=True)
    customer_email = Column(String(255), nullable=True, index=True)
    tracking_number = Column(String(80), unique=True, nullable=False, index=True)
    carrier = Column(String(80), nullable=False, default='Jahan Logistics')
    service = Column(String(80), nullable=True)
    origin = Column(String(180), nullable=False)
    destination = Column(String(180), nullable=False)
    status = Column(String(40), nullable=False, default='Shipment created')
    estimated_delivery = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False)

class ShipmentEvent(Base):
    __tablename__ = 'shipment_events'
    id = Column(Integer, primary_key=True)
    shipment_id = Column(Integer, ForeignKey('shipments.id'), nullable=False, index=True)
    status = Column(String(80), nullable=False)
    location = Column(String(180), nullable=True)
    description = Column(Text, nullable=True)
    event_time = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    source = Column(String(40), nullable=False, default='manual')

class AccountToken(Base):
    __tablename__ = 'account_tokens'
    id = Column(Integer, primary_key=True)
    customer_id = Column(Integer, ForeignKey('customers.id'), nullable=False, index=True)
    token_hash = Column(String(64), unique=True, nullable=False, index=True)
    purpose = Column(String(30), nullable=False)
    expires_at = Column(DateTime(timezone=True), nullable=False)
    used = Column(Boolean, nullable=False, default=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)

class Enquiry(Base):
    """Quote requests and contact-form messages sent from the website."""
    __tablename__ = 'enquiries'
    id = Column(Integer, primary_key=True)
    kind = Column(String(20), nullable=False, default='quote')  # quote | contact
    name = Column(String(150), nullable=False)
    email = Column(String(255), nullable=False)
    phone = Column(String(40), nullable=True)
    freight_type = Column(String(60), nullable=True)
    origin = Column(String(180), nullable=True)
    destination = Column(String(180), nullable=True)
    message = Column(Text, nullable=True)
    email_sent = Column(Boolean, nullable=False, default=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
