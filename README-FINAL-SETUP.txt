JAHAN LOGISTICS - COMPLETE SOURCE PACKAGE

PROJECT STRUCTURE
- frontend/: React + TypeScript + Vite website
  - index.html: browser entry HTML
  - src/App.tsx: main homepage, customer profile display, logout, tracking placeholder
  - src/App.css and src/index.css: website styles
  - src/main.tsx: React Router routes
  - src/pages/AuthPages.tsx: customer login and registration pages
  - public/: logo, favicon and static assets
- backend/: FastAPI + SQLAlchemy + PostgreSQL API
  - app/main.py: FastAPI app, CORS and route registration
  - app/database.py: PostgreSQL connection and SQLAlchemy session
  - app/models.py: Customer database model
  - app/schemas.py: request/response validation
  - app/security.py: password hashing and JWT creation
  - app/routes/auth.py: register, login and current-customer endpoints
  - requirements.txt: Python dependencies

DATABASE
Create a PostgreSQL database named jahan_logistics. The backend uses the PostgreSQL server configured in backend/.env.
The Customer model creates a table named customers when the backend starts (Base.metadata.create_all). Fields:
- id (primary key)
- full_name
- email (unique)
- phone
- company (optional)
- hashed_password (bcrypt hash; plaintext password is not stored)
- is_active
- created_at

Create backend/.env from backend/.env.example and enter your own DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASSWORD and a newly generated JWT_SECRET_KEY. Never share or commit .env. This ZIP intentionally does not include the real .env.

WINDOWS STARTUP
1) PostgreSQL service must be running and database jahan_logistics must exist.
2) Backend terminal:
   cd D:\Jahan-Logistics\backend
   py -m venv .venv
   .\.venv\Scripts\python.exe -m pip install -r requirements.txt
   .\.venv\Scripts\python.exe -m uvicorn app.main:app --reload
3) Frontend terminal:
   cd D:\Jahan-Logistics\frontend
   npm install
   npm run dev
4) Open http://localhost:5173
5) API docs: http://127.0.0.1:8000/docs

CUSTOMER REGISTRATION AND LOGIN
- A new customer visits the website and chooses Get Started / Create an account (/signup).
- They enter full name, email, phone, optional company and a password (minimum 8 characters).
- Frontend sends POST /auth/register. Backend validates the data, hashes the password and inserts a row into customers. Email must be unique.
- The customer then visits Log in (/login), enters the same email and password.
- Frontend sends POST /auth/login. Backend verifies the password and returns a JWT access token.
- Frontend stores the token in localStorage under jahan_access_token.
- Homepage sends GET /auth/me with Authorization: Bearer <token> and displays the customer's name. Logout removes the token.

API ENDPOINTS
POST /auth/register - create a customer account
POST /auth/login - authenticate and return JWT token
GET /auth/me - return the authenticated customer's profile (Bearer token required)
GET / - API welcome response
GET /health - simple API health response

CURRENT SCOPE / HONEST LIMITATIONS
Customer registration, login, JWT profile retrieval and logout are implemented. The homepage shipment tracking form currently displays a setup message; there is no shipment table, tracking API, carrier integration, customer shipment dashboard, password reset or email verification in this source. These require shipment data and additional backend work. Do not present them as operational until implemented and tested.

SECURITY
- Keep backend/.env private and excluded from Git.
- Use a unique strong database password and JWT secret.
- Rotate any credentials previously exposed in screenshots.
- Use HTTPS and secure token handling before public production deployment.
