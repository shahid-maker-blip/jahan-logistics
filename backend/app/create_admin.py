"""Promote an existing customer account to administrator from the backend terminal."""
from sqlalchemy.orm import Session
from app.database import SessionLocal
from app.models import Customer


def main():
    email = input("Existing account email to promote: ").strip().lower()
    confirmation = input(f"Type PROMOTE to grant admin access to {email}: ").strip()
    if confirmation != "PROMOTE":
        print("Cancelled.")
        return
    db: Session = SessionLocal()
    try:
        customer = db.query(Customer).filter(Customer.email == email).first()
        if not customer:
            print("Account not found. Register this account first, then run this command again.")
            return
        customer.role = "admin"
        customer.is_active = True
        db.commit()
        print(f"Admin role assigned to {email}. Sign out and sign in again to receive an admin token.")
    finally:
        db.close()


if __name__ == "__main__":
    main()
