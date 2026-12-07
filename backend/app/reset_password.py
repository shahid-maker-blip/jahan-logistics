
from getpass import getpass

from app.database import SessionLocal
from app.models import Customer
from app.security import hash_password


def main():
    email = input("Enter your registered email: ").strip().lower()

    password = getpass("Enter your new password: ")
    confirm = getpass("Confirm your new password: ")

    if password != confirm:
        print("Passwords do not match.")
        return

    if len(password) < 8:
        print("Password must be at least 8 characters.")
        return

    if len(password.encode("utf-8")) > 72:
        print("Password must not exceed 72 UTF-8 bytes.")
        return

    db = SessionLocal()

    try:
        customer = db.query(Customer).filter(
            Customer.email == email
        ).first()

        if not customer:
            print("Account not found.")
            return

        customer.hashed_password = hash_password(password)
        db.commit()

        print("Password reset successfully.")
        print("Your existing account role remains unchanged.")

    except Exception as e:
        db.rollback()
        print("Password reset failed:", e)

    finally:
        db.close()


if __name__ == "__main__":
    main()
