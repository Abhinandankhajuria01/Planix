import sys
import os
sys.path.append(os.path.dirname(os.path.abspath(__file__)))
import db.database as db

print("Testing user creation")
success, msg = db.create_user("test2@test.com", "Test2", "pass")
print(f"Create: {success}, {msg}")

print("Testing login with wrong pass")
res = db.verify_user("test2@test.com", "wrong")
print(f"Wrong pass: {res}")

print("Testing login with correct pass")
res = db.verify_user("test2@test.com", "pass")
print(f"Correct pass: {res}")
