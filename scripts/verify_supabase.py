"""
Utility script to verify connection and schema initialization for a Supabase/PostgreSQL instance.
Run from project root: python scripts/verify_supabase.py
"""
import os
import sys
from dotenv import load_dotenv

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

load_dotenv()

db_url = os.environ.get("DATABASE_URL")
if not db_url:
    print("Error: DATABASE_URL is not set in the environment or .env file.")
    sys.exit(1)

masked_url = db_url
try:
    if "@" in db_url:
        protocol_user, rest = db_url.split("://")[1].split("@")
        if ":" in protocol_user:
            user = protocol_user.split(":")[0]
            masked_url = f"{db_url.split('://')[0]}://{user}:***@{rest}"
except Exception:
    pass

print(f"Connecting to DATABASE_URL: {masked_url}")
if "supabase" not in db_url.lower():
    print("Warning: Given database URL does not appear to point to Supabase.")

print("Initializing schema...")
try:
    import db.database as db
    db.init_db()
    print("Schema initialized successfully.")
except Exception as e:
    print(f"Failed to initialize schema: {e}")
    sys.exit(1)

print("Running verification checks...")
try:
    email = "supabase_test@example.com"
    name = "Supabase Verifier"
    password = "SuperSecretPassword123!"
    
    print(f"Creating user {email}...")
    success, result = db.create_user(email, name, password)
    if not success:
        print("Test user may already exist; cleaning up existing record...")
        conn = db.get_connection()
        cursor = db.get_cursor(conn)
        cursor.execute("DELETE FROM users WHERE email = %s", (email,))
        conn.commit()
        conn.close()
        
        success, result = db.create_user(email, name, password)
        if not success:
            raise RuntimeError(f"Failed to create user: {result}")
    
    print("Verifying user authentication...")
    verify_result = db.verify_user(email, password)
    if not verify_result or verify_result["name"] != name:
        raise RuntimeError("Failed to verify user credentials or name mismatch.")
    
    print("Cleaning up test user record...")
    conn = db.get_connection()
    cursor = db.get_cursor(conn)
    cursor.execute("DELETE FROM users WHERE email = %s", (email,))
    conn.commit()
    conn.close()
    
    print("Verification complete. Supabase database is connected and fully operational.")
except Exception as e:
    print(f"Verification check failed: {e}")
    sys.exit(1)
