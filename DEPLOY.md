# Putting Jahan Logistics live (free)

| Part | Host | Cost |
|---|---|---|
| Website (React) | Cloudflare Pages: https://jahan-logistics.pages.dev | Free |
| API (FastAPI) | Vercel project `jahan-logistics` | Free (Hobby) |
| Database | Neon PostgreSQL | Free |
| Email | Brevo (HTTPS API, 300 emails/day) | Free |

## 1. Database: Neon
1. Go to https://console.neon.tech, sign in with GitHub, and create a project named `jahan-logistics`.
2. Copy the **connection string** (`postgresql://...neon.tech/neondb?sslmode=require`).

## 2. Email: Brevo
1. Go to https://app.brevo.com and sign up.
2. **Senders, Domains & Dedicated IPs → Senders → Add a sender**: `shahidraaza30@gmail.com`, then confirm it from Gmail.
3. **SMTP & API → API Keys → Generate a new API key**, and copy it (`xkeysib-...`).
   Give it **Transactional email: All** permission.
4. **Settings → Security → Authorized IPs → Deactivate for API keys.** Vercel's IP addresses keep changing,
   so Brevo's IP blocking would reject the emails (error `401 unrecognised IP address`).
   In `/admin`, use **Test email** to check delivery at any time.

## 3. API: Vercel
1. Go to https://vercel.com/new, sign in with GitHub, and import `shahid-maker-blip/jahan-logistics`.
2. **Project Name:** `jahan-logistics` · **Root Directory:** `backend` (Vercel detects FastAPI in `app/main.py`).
3. **Environment Variables:**

| Name | Value |
|---|---|
| `DATABASE_URL` | Neon connection string |
| `BREVO_API_KEY` | Brevo key |
| `EMAIL_FROM` | `Jahan Logistics <shahidraaza30@gmail.com>` |
| `QUOTE_NOTIFY_EMAIL` | `shahidraaza30@gmail.com` |
| `ADMIN_EMAILS` | `shahidraaza30@gmail.com` |
| `FRONTEND_URL` | `https://jahan-logistics.pages.dev` |
| `JWT_SECRET_KEY` | any long random text (40+ characters) |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | `120` |
| `GROQ_API_KEY` | optional: Groq key for AI answers in the chat assistant (https://console.groq.com/keys) |

4. Click **Deploy**, then open `https://jahan-logistics.vercel.app/health`. It should show
   `"database":"connected","email":"configured"`.

If Vercel gives a different URL, add `VITE_API_URL` = that URL in Cloudflare Pages → Settings →
Environment variables, then redeploy the site.

## 4. Admin account
Sign up on the website with **shahidraaza30@gmail.com**, then log in. That account becomes admin and opens `/admin`.

## How it works
- **Chat assistant:** the chat bubble answers questions, tracks any tracking number typed in it, and points
  visitors to the quote form. It works without `GROQ_API_KEY` (built-in answers) and uses AI when the key is set.
- **Tracking:** in /admin, use *Create shipment*, then use *Update* to add statuses. Anyone can track the
  number on the homepage, and customers also see it in /dashboard.
- **Quotes / contact form:** saved in the database, emailed to shahidraaza30@gmail.com (Reply-To is the
  customer), and the customer gets a confirmation. They are listed under *Enquiries* in /admin.
- **Accounts:** sign-up sends a verification email. Forgot-password emails a reset link.

## Run locally
```bash
cd backend && python -m venv .venv && . .venv/bin/activate && pip install -r requirements.txt
cp .env.example .env   # leave DATABASE_URL empty to use local SQLite
uvicorn app.main:app --reload
cd ../frontend && npm install && npm run dev
```
