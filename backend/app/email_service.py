
import os
import smtplib
import ssl
from email.message import EmailMessage
from dotenv import load_dotenv

load_dotenv()


def send_account_email(to_email: str, subject: str, body: str):
    host = os.getenv("SMTP_HOST", "smtp.gmail.com")
    user = os.getenv("SMTP_USER")
    password = os.getenv("SMTP_PASSWORD")
    sender = os.getenv("SMTP_FROM", user or "")
    port = int(os.getenv("SMTP_PORT", "465"))

    if not all([host, user, password, sender]):
        print("[EMAIL ERROR] SMTP configuration is incomplete.")
        return False

    try:
        msg = EmailMessage()
        msg["Subject"] = subject
        msg["From"] = sender
        msg["To"] = to_email
        msg.set_content(body)

        context = ssl.create_default_context()

        with smtplib.SMTP_SSL(
            host, port, context=context, timeout=30
        ) as server:
            server.login(user, password)
            server.send_message(msg)

        print(f"[EMAIL SENT] Password reset email sent to {to_email}")
        return True

    except Exception as e:
        print(f"[EMAIL ERROR] {type(e).__name__}: {e}")
        return False
