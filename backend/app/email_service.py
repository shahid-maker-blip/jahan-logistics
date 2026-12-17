"""Outgoing email.

Many free hosts block SMTP ports (25/465/587), so the preferred
transport is Brevo's HTTPS API (free: 300 emails/day). Set BREVO_API_KEY and
EMAIL_FROM (a sender address you verified in Brevo).

If BREVO_API_KEY is not set, SMTP is used instead (works locally or on paid
hosts): SMTP_HOST, SMTP_PORT (465 = SSL, 587 = STARTTLS), SMTP_USER,
SMTP_PASSWORD, SMTP_FROM.
"""
import json
import os
import smtplib
import ssl
import urllib.error
import urllib.request
from email.message import EmailMessage
from email.utils import parseaddr

from dotenv import load_dotenv

load_dotenv()

BREVO_URL = "https://api.brevo.com/v3/smtp/email"

# Last delivery error, shown to admins by the email test.
LAST_ERROR = {"message": ""}


def _sender():
    raw = os.getenv("EMAIL_FROM") or os.getenv("SMTP_FROM") or os.getenv("SMTP_USER") or ""
    name, address = parseaddr(raw)
    return (name or os.getenv("EMAIL_FROM_NAME", "Jahan Logistics")), address


def email_configured() -> bool:
    if os.getenv("BREVO_API_KEY"):
        return bool(_sender()[1])
    return bool(os.getenv("SMTP_HOST") and os.getenv("SMTP_USER") and os.getenv("SMTP_PASSWORD"))


def _send_brevo(to_email, subject, body, html, reply_to):
    name, address = _sender()
    payload = {
        "sender": {"name": name, "email": address},
        "to": [{"email": to_email}],
        "subject": subject,
        "textContent": body,
    }
    if html:
        payload["htmlContent"] = html
    if reply_to:
        payload["replyTo"] = {"email": reply_to}
    request = urllib.request.Request(
        BREVO_URL,
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "api-key": os.environ["BREVO_API_KEY"],
            "Content-Type": "application/json",
            "Accept": "application/json",
            "User-Agent": "JahanLogistics/1.0 (+https://jahan-logistics-web.vercel.app)",
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(request, timeout=20) as response:
            return 200 <= response.status < 300
    except urllib.error.HTTPError as error:
        detail = error.read().decode(errors="ignore")
        LAST_ERROR["message"] = f"Brevo {error.code}: {detail}"
        print(f"[EMAIL ERROR] {LAST_ERROR['message']}")
        return False


def _send_smtp(to_email, subject, body, html, reply_to):
    host = os.getenv("SMTP_HOST")
    port = int(os.getenv("SMTP_PORT", "587"))
    user = os.getenv("SMTP_USER")
    password = os.getenv("SMTP_PASSWORD")
    name, address = _sender()

    msg = EmailMessage()
    msg["Subject"] = subject
    msg["From"] = f"{name} <{address}>" if address else user
    msg["To"] = to_email
    if reply_to:
        msg["Reply-To"] = reply_to
    msg.set_content(body)
    if html:
        msg.add_alternative(html, subtype="html")

    context = ssl.create_default_context()
    if port == 465:
        with smtplib.SMTP_SSL(host, port, context=context, timeout=30) as server:
            server.login(user, password)
            server.send_message(msg)
    else:
        with smtplib.SMTP(host, port, timeout=30) as server:
            server.starttls(context=context)
            server.login(user, password)
            server.send_message(msg)
    return True


def send_email(to_email: str, subject: str, body: str, html: str | None = None,
               reply_to: str | None = None) -> bool:
    LAST_ERROR["message"] = ""
    if not email_configured():
        LAST_ERROR["message"] = "Email is not configured (BREVO_API_KEY / EMAIL_FROM missing)."
        print("[EMAIL ERROR] Email is not configured (set BREVO_API_KEY + EMAIL_FROM, or SMTP_*).")
        return False
    try:
        if os.getenv("BREVO_API_KEY"):
            sent = _send_brevo(to_email, subject, body, html, reply_to)
        else:
            sent = _send_smtp(to_email, subject, body, html, reply_to)
        if sent:
            print(f"[EMAIL SENT] '{subject}' -> {to_email}")
        return sent
    except Exception as error:  # network, auth, timeout...
        LAST_ERROR["message"] = f"{type(error).__name__}: {error}"
        print(f"[EMAIL ERROR] {LAST_ERROR['message']}")
        return False


def send_account_email(to_email: str, subject: str, body: str) -> bool:
    """Kept for existing callers (verification and password reset)."""
    return send_email(to_email, subject, body)
