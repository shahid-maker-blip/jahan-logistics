JAHAN LOGISTICS - ENHANCED CUSTOMER PORTAL
==========================================

WHAT IS INCLUDED
----------------
1. Customer dashboard: /dashboard
2. Shipment history for the signed-in customer.
3. Public tracking lookup: GET /tracking/{tracking_number}
4. Staff shipment creation and event updates (protected by STAFF_API_KEY).
5. Carrier webhook receiver (protected by CARRIER_WEBHOOK_SECRET).
6. Password reset request + token-based password update.
7. Email verification request + token-based email verification.
8. SMTP email delivery configuration.

IMPORTANT INTEGRATION LIMITS
----------------------------
- Shipment records and tracking timelines are real records stored in PostgreSQL.
  Jahan Logistics staff create shipments and post status events using the staff API.
- The carrier endpoint is a normalized webhook integration. A carrier/aggregator
  must be configured to POST its tracking updates to /integrations/carrier/webhook
  with the agreed JSON fields and X-Carrier-Secret header. No carrier account or
  carrier API credentials were supplied, so no specific carrier network is live
  by default. To connect DHL, FedEx, UPS, TCS, Leopards, etc., map that provider's
  webhook/API payload to this normalized endpoint or implement its adapter.
- Email verification and password reset need a real SMTP account. Without SMTP
  settings, development links are printed in the backend terminal; the API never
  claims that an email was sent when SMTP is missing.
- Email verification is recorded but does not currently block login. This avoids
  locking out existing accounts during rollout. Enable enforcement only after
  SMTP delivery and verification have been tested.
- There is no shipment/customer data migration required beyond adding the
  email_verified boolean column. The app performs that small migration at startup.

INSTALL / RUN (Windows PowerShell)
----------------------------------
Backend terminal:
  cd D:\Jahan-Logistics\backend
  .\.venv\Scripts\python.exe -m pip install -r requirements.txt
  .\.venv\Scripts\python.exe -m uvicorn app.main:app --reload

Frontend terminal:
  cd D:\Jahan-Logistics\frontend
  npm.cmd install
  npm.cmd run dev

Open:
  Website: http://localhost:5173
  API docs: http://127.0.0.1:8000/docs
  Customer dashboard: http://localhost:5173/dashboard

ENVIRONMENT SETTINGS
--------------------
Keep backend/.env private. Add these values to the existing file:

FRONTEND_URL=http://localhost:5173
SMTP_HOST=your-smtp-host
SMTP_PORT=587
SMTP_USER=your-smtp-username
SMTP_PASSWORD=your-smtp-password
SMTP_FROM=Jahan Logistics <noreply@your-domain>
STAFF_API_KEY=generate-a-long-random-secret
CARRIER_WEBHOOK_SECRET=generate-a-different-long-random-secret

Do not commit .env to GitHub or include it in a public ZIP.

EMAIL WORKFLOW
--------------
1. Customer requests verification at POST /account/request-verification.
2. Customer clicks the link delivered by SMTP (or development link in backend log).
3. Frontend sends token to POST /account/verify-email.
4. Password recovery: POST /account/forgot-password, then customer uses link
   and submits new password to POST /account/reset-password.

SHIPMENT OPERATIONS
-------------------
Create shipment for customer ID 3 (example):
POST /staff/shipments/3
Header: X-Staff-Key: value-of-STAFF_API_KEY
JSON:
{
  "tracking_number": "JHL-2026-0001",
  "carrier": "Jahan Logistics",
  "service": "Road Freight",
  "origin": "Lahore, Pakistan",
  "destination": "Karachi, Pakistan"
}

Add a status event:
POST /staff/shipments/JHL-2026-0001/events
Header: X-Staff-Key: value-of-STAFF_API_KEY
JSON:
{
  "status": "In transit",
  "location": "Multan, Pakistan",
  "description": "Shipment departed the sorting facility"
}

Carrier webhook:
POST /integrations/carrier/webhook
Header: X-Carrier-Secret: value-of-CARRIER_WEBHOOK_SECRET
JSON:
{
  "tracking_number": "JHL-2026-0001",
  "status": "Out for delivery",
  "location": "Karachi, Pakistan",
  "description": "Shipment is with the local delivery agent"
}

CUSTOMER ENDPOINTS
------------------
GET /customer/dashboard             (Bearer JWT)
GET /customer/shipments              (Bearer JWT)
GET /tracking/{tracking_number}      (public tracking lookup)

SECURITY
--------
- Never expose STAFF_API_KEY, CARRIER_WEBHOOK_SECRET, SMTP_PASSWORD or JWT key
  in frontend code.
- Rotate any credentials previously shown in screenshots.
- Use HTTPS and strong random secrets in production.
- Add rate limiting, audit logging, backups, and role-based staff accounts before
  public production deployment.

VALIDATION
----------
Backend Python source was syntax-compiled while packaging. A live database test,
SMTP delivery test, carrier callback test, and full frontend production build have
not been performed in this packaging environment. Test these integrations using
your own PostgreSQL instance and provider credentials before production launch.
