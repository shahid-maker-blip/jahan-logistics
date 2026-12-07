
from sqlalchemy import text
from app.database import engine

try:
    with engine.connect() as connection:
        result = connection.execute(text("SELECT version()"))
        version = result.scalar()

        print("\nSUCCESS: PostgreSQL connection established!")
        print("Database: jahan_logistics")
        print("Server:", version)

except Exception as error:
    print("\nDATABASE CONNECTION FAILED")
    print("Error:", error)
