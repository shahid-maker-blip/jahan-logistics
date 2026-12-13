
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from jose import JWTError, jwt

import os

from app.database import get_db
from app.models import Customer
from app.schemas import (
    CustomerRegister,
    CustomerResponse,
    LoginRequest,
    TokenResponse,
)
from app.security import (
    hash_password,
    verify_password,
    create_access_token,
    SECRET_KEY,
    ALGORITHM,
)

router = APIRouter(
    prefix="/auth",
    tags=["Authentication"]
)

security = HTTPBearer()


# ============================================
# CUSTOMER REGISTRATION
# ============================================

@router.post(
    "/register",
    response_model=CustomerResponse,
    status_code=status.HTTP_201_CREATED
)
def register_customer(
    customer_data: CustomerRegister,
    db: Session = Depends(get_db)
):
    # Normalize the email address
    email = str(customer_data.email).strip().lower()

    # Check whether the email already exists
    existing_customer = db.query(Customer).filter(
        Customer.email == email
    ).first()

    if existing_customer:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists."
        )

    # Hash the password
    hashed_password = hash_password(customer_data.password)

    # Create customer record
    new_customer = Customer(
        full_name=customer_data.full_name.strip(),
        email=email,
        phone=customer_data.phone.strip(),
        company=(
            customer_data.company.strip()
            if customer_data.company else None
        ),
        hashed_password=hashed_password,
        role="customer"
    )

    try:
        db.add(new_customer)
        db.commit()
        db.refresh(new_customer)

    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists."
        )

    # Send the email-verification link (never blocks registration).
    try:
        from app.routes.portal import send_verification
        send_verification(db, new_customer)
    except Exception as error:
        print(f"[EMAIL ERROR] verification after register: {error}")

    return new_customer


# ============================================
# CUSTOMER LOGIN
# ============================================

@router.post(
    "/login",
    response_model=TokenResponse,
    status_code=status.HTTP_200_OK
)
def login_customer(
    login_data: LoginRequest,
    db: Session = Depends(get_db)
):
    # Normalize email
    email = str(login_data.email).strip().lower()

    # Find customer
    customer = db.query(Customer).filter(
        Customer.email == email
    ).first()

    # Verify email and password
    if not customer or not verify_password(
        login_data.password,
        customer.hashed_password
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password."
        )

    # Check account status
    if not customer.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Your account is inactive. Please contact support."
        )

    # Accounts listed in ADMIN_EMAILS (comma separated) are promoted to admin.
    admin_emails = {e.strip().lower() for e in os.getenv("ADMIN_EMAILS", "").split(",") if e.strip()}
    if customer.email in admin_emails and customer.role != "admin":
        customer.role = "admin"
        db.commit()

    # Generate JWT access token
    access_token = create_access_token(
        subject=str(customer.id),
        role=customer.role
    )

    return {
        "access_token": access_token,
        "token_type": "bearer",
        "role": customer.role
    }


# ============================================
# GET CURRENT CUSTOMER PROFILE
# ============================================

@router.get("/me", response_model=CustomerResponse)
def get_current_customer(
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: Session = Depends(get_db)
):
    try:
        payload = jwt.decode(
            credentials.credentials,
            SECRET_KEY,
            algorithms=[ALGORITHM]
        )
        customer_id = int(payload.get("sub"))
    except (JWTError, TypeError, ValueError):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired token.",
            headers={"WWW-Authenticate": "Bearer"}
        )

    customer = db.query(Customer).filter(
        Customer.id == customer_id
    ).first()

    if not customer:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Customer not found."
        )

    if not customer.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Your account is inactive."
        )

    return customer


# ============================================
# CHANGE PASSWORD (signed-in users, incl. admins)
# ============================================

class PasswordChangeRequest(BaseModel):
    current_password: str = Field(min_length=1)
    new_password: str = Field(min_length=8, max_length=72)


@router.post("/change-password")
def change_password(
    data: PasswordChangeRequest,
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: Session = Depends(get_db)
):
    customer = get_current_customer(credentials, db)
    if not verify_password(data.current_password, customer.hashed_password):
        raise HTTPException(status_code=400, detail="Your current password is incorrect.")
    if data.current_password == data.new_password:
        raise HTTPException(status_code=400, detail="Choose a new password that is different from the current one.")
    customer.hashed_password = hash_password(data.new_password)
    db.commit()
    return {"message": "Password changed successfully."}
