JAHAN LOGISTICS - UPDATED PROJECT

Use these folders:
- frontend/ : main React + Vite website (the current design and login/signup pages)
- backend/  : FastAPI API and PostgreSQL integration

Backend:
1. Open a terminal in backend/
2. Activate your Python virtual environment.
3. Install dependencies: pip install -r requirements.txt
4. Ensure backend/.env contains your PostgreSQL and JWT settings.
5. Start: uvicorn app.main:app --reload

Frontend:
1. Open another terminal in frontend/
2. Install dependencies: npm install
3. Optional: copy .env.example to .env and set VITE_API_URL
4. Start: npm run dev

The frontend defaults to http://127.0.0.1:8000 for the API.
The FastAPI CORS configuration allows Vite on ports 5173 and 5174.

Important:
- The nested jahan-logistics/frontend folder is an older duplicate starter project.
  Use the top-level frontend/ folder.
- Shipment tracking is still a placeholder because no tracking API/service is
  included in the supplied project.
- Verify the PostgreSQL service and credentials on the target computer before
  the final demo.
