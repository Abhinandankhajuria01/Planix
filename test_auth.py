"""
Auth integration tests — run with: pytest test_auth.py
Uses a fresh temporary SQLite database for every test; never touches data.db.
Fixes issue #20: was previously a bare script that wrote to the production DB.
"""
import os
import sys
import sqlite3
import tempfile
import datetime

import pytest

# Ensure the project root is on sys.path
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

# Redirect DB to a temp file BEFORE the first import of db.database,
# since it calls init_db() at import time.
os.environ.pop("DATABASE_URL", None)  # force SQLite mode
_tmpdir = tempfile.mkdtemp()
_test_db = os.path.join(_tmpdir, "test_auth.db")

import db.database as db  # noqa: E402

# Override the DB path and initialise the temp database
db.DB_PATH = _test_db
db.init_db()


# ---------------------------------------------------------------------------
# Fixtures
# ---------------------------------------------------------------------------

@pytest.fixture(autouse=True)
def reset_db():
    """Drop and recreate all tables before each test for isolation."""
    conn = sqlite3.connect(db.DB_PATH)
    conn.execute("PRAGMA foreign_keys = OFF")
    for table in [
        "otps", "member_logs", "project_photos", "project_payments",
        "project_members", "tasks", "calendar_events", "projects", "users"
    ]:
        conn.execute(f"DROP TABLE IF EXISTS {table}")
    conn.commit()
    conn.close()
    db.init_db()
    yield


# ---------------------------------------------------------------------------
# User creation & login
# ---------------------------------------------------------------------------

def test_create_user_success():
    success, result = db.create_user("alice@example.com", "Alice", "securepass1")
    assert success is True
    assert result["name"] == "Alice"


def test_create_user_duplicate_email():
    db.create_user("bob@example.com", "Bob", "securepass1")
    success, msg = db.create_user("bob@example.com", "Bob2", "anotherpass")
    assert success is False
    assert "already exists" in msg.lower()


def test_login_wrong_password():
    db.create_user("charlie@example.com", "Charlie", "correct_pass")
    result = db.verify_user("charlie@example.com", "wrong_pass")
    assert result is False


def test_login_correct_password():
    db.create_user("dave@example.com", "Dave", "correct_pass")
    result = db.verify_user("dave@example.com", "correct_pass")
    assert result is not False
    assert result["name"] == "Dave"


def test_login_nonexistent_user():
    result = db.verify_user("nobody@example.com", "anypass")
    assert result is False


# ---------------------------------------------------------------------------
# Password reset
# ---------------------------------------------------------------------------

def test_reset_password_nonexistent_user():
    success, msg = db.reset_user_password("nobody@example.com", "newpass123")
    assert success is False
    assert "no account" in msg.lower()


def test_reset_password_success():
    db.create_user("eve@example.com", "Eve", "oldpassword1")
    success, _ = db.reset_user_password("eve@example.com", "newpassword1")
    assert success is True
    assert db.verify_user("eve@example.com", "newpassword1") is not False
    assert db.verify_user("eve@example.com", "oldpassword1") is False


# ---------------------------------------------------------------------------
# OTP
# ---------------------------------------------------------------------------

def _future_expiry():
    return (datetime.datetime.now() + datetime.timedelta(minutes=10)).isoformat()

def _past_expiry():
    return (datetime.datetime.now() - datetime.timedelta(minutes=1)).isoformat()

def _now():
    return datetime.datetime.now().isoformat()


def test_otp_valid():
    db.store_otp("frank@example.com", "signup", "112233", _future_expiry())
    assert db.verify_otp("frank@example.com", "signup", "112233", _now()) is True


def test_otp_wrong_code():
    db.store_otp("grace@example.com", "signup", "445566", _future_expiry())
    assert db.verify_otp("grace@example.com", "signup", "000000", _now()) is False


def test_otp_expired():
    db.store_otp("hank@example.com", "signup", "778899", _past_expiry())
    assert db.verify_otp("hank@example.com", "signup", "778899", _now()) is False


def test_otp_consumed_after_use():
    """OTP should be single-use — second verification must fail."""
    db.store_otp("ida@example.com", "signup", "111111", _future_expiry())
    assert db.verify_otp("ida@example.com", "signup", "111111", _now()) is True
    assert db.verify_otp("ida@example.com", "signup", "111111", _now()) is False


def test_otp_brute_force_lockout():
    """After MAX_OTP_ATTEMPTS wrong guesses the correct code must also be rejected."""
    db.store_otp("ivan@example.com", "signup", "999888", _future_expiry())
    for _ in range(db.MAX_OTP_ATTEMPTS):
        db.verify_otp("ivan@example.com", "signup", "000000", _now())
    # Even the correct code should now be locked out
    assert db.verify_otp("ivan@example.com", "signup", "999888", _now()) is False


def test_otp_new_store_resets_attempts():
    """Calling store_otp again should clear the lockout counter."""
    db.store_otp("jane@example.com", "signup", "111222", _future_expiry())
    for _ in range(db.MAX_OTP_ATTEMPTS):
        db.verify_otp("jane@example.com", "signup", "000000", _now())
    # Re-issue a fresh OTP — lockout counter resets
    db.store_otp("jane@example.com", "signup", "333444", _future_expiry())
    assert db.verify_otp("jane@example.com", "signup", "333444", _now()) is True
