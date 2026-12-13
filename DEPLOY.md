# Putting Jahan Logistics live (free)

| Part | Host | Cost |
|---|---|---|
| Website (React) | Cloudflare Pages: https://jahan-logistics.pages.dev | Free |
| API (FastAPI) | Render web service `jahan-logistics-api` | Free |
| Database | Neon PostgreSQL | Free |
| Email | Brevo (HTTPS API, 300 emails/day) | Free |

Render's free plan blocks SMTP, so email is sent through Brevo's HTTPS API.
Its free database is deleted after 30 days, so the data lives in Neon instead.

## 1. Database: Neon (3 min)
1. Sign up at https://neon.tech with GitHub and create a project named `jahan-logistics`.
2. Copy the **connection string**, e.g. `postgresql://user:pass@ep-xxx.aws.neon.tech/neondb?sslmode=require`.

## 2. Email: Brevo (5 min)
1. Sign up at https://www.brevo.com.
2. **Senders, Domains & Dedicated IPs → Senders → Add a sender**: `shahidraaza30@gmail.com`, then click the confirmation link that arrives in Gmail.
3. **SMTP & API → API Keys → Generate a new API key**, and copy it (it starts with `xkeysib-`).

## 3. API: Render (5 min)
1. Sign up at https://render.com with GitHub.
2. **New → Blueprint**, pick `shahid-maker-blip/jahan-logistics`. Render reads `render.yaml`.
3. When asked, paste `DATABASE_URL` (Neon) and `BREVO_API_KEY` (Brevo), then click **Apply**.
4. When it is live, open `https://jahan-logistics-api.onrender.com/health`. It should show
   `"database":"connected","email":"configured"`.

If Render gives the service a different URL, open Cloudflare Pages → jahan-logistics →
Settings → Environment variables, add `VITE_API_URL` = that URL, and redeploy.

## 4. Admin account
Sign up on the website with **shahidraaza30@gmail.com**, then log in. Because that address is in
`ADMIN_EMAILS`, it becomes an administrator and opens `/admin`.

## How it works
- **Tracking:** in /admin, use *Create shipment* (pick the customer and enter a tracking number like `JL-100245`).
  Use the *Update* row to add statuses such as In Transit or Delivered. Anyone can track the number on the homepage,
  and the customer also sees it in /dashboard.
- **Quotes / contact form:** saved in the database, emailed to `QUOTE_NOTIFY_EMAIL`
  (shahidraaza30@gmail.com) with Reply-To set to the customer, and the customer gets a confirmation email.
  They are also listed under *Enquiries* in /admin. If the API is unreachable, the form opens the visitor's
  mail app addressed to Aliraza@jahanlogistics.com.pk.
- **Accounts:** sign up sends a verification email. Forgot-password emails a reset link.
- **Free-tier note:** Render sleeps after 15 minutes idle, so the first request can take about 50 seconds.
  The site pings the API on page load to wake it early.

## Run locally
```bash
cd backend && python -m venv .venv && . .venv/bin/activate && pip install -r requirements.txt
cp .env.example .env   # leave DATABASE_URL empty to use local SQLite
uvicorn app.main:app --reload
cd ../frontend && npm install && npm run dev
```
