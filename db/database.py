import os
import hmac
import hashlib
import sqlite3
import logging
from datetime import datetime

logger = logging.getLogger(__name__)

DATABASE_URL = os.environ.get("DATABASE_URL")
if DATABASE_URL and DATABASE_URL.startswith("postgres://"):
    DATABASE_URL = DATABASE_URL.replace("postgres://", "postgresql://", 1)

DB_PATH = os.path.join(os.path.dirname(os.path.dirname(__file__)), 'data.db')

MAX_OTP_ATTEMPTS = 5


def get_connection():
    if DATABASE_URL:
        import psycopg2
        from psycopg2.extras import DictCursor
        conn = psycopg2.connect(DATABASE_URL)
        return conn
    else:
        conn = sqlite3.connect(DB_PATH)
        conn.row_factory = sqlite3.Row
        return conn


def get_cursor(conn):
    if DATABASE_URL:
        from psycopg2.extras import DictCursor
        return conn.cursor(cursor_factory=DictCursor)
    else:
        return conn.cursor()


def init_db():
    conn = get_connection()
    try:
        cursor = get_cursor(conn)

        if not DATABASE_URL:
            cursor.execute('''
                CREATE TABLE IF NOT EXISTS users (
                    email TEXT PRIMARY KEY,
                    name TEXT NOT NULL,
                    password_hash BLOB NOT NULL,
                    salt BLOB NOT NULL
                )
            ''')

            cursor.execute('''
                CREATE TABLE IF NOT EXISTS tasks (
                    id TEXT PRIMARY KEY,
                    user_email TEXT NOT NULL,
                    project_id TEXT DEFAULT 'global',
                    desc TEXT NOT NULL,
                    date TEXT NOT NULL,
                    has_time BOOLEAN NOT NULL,
                    time TEXT,
                    completed BOOLEAN NOT NULL,
                    notified BOOLEAN NOT NULL,
                    priority BOOLEAN NOT NULL,
                    FOREIGN KEY(user_email) REFERENCES users(email)
                )
            ''')

            try:
                cursor.execute("ALTER TABLE tasks ADD COLUMN project_id TEXT DEFAULT 'global'")
            except sqlite3.OperationalError:
                pass

            cursor.execute('''
                CREATE TABLE IF NOT EXISTS calendar_events (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    user_email TEXT NOT NULL,
                    date_str TEXT NOT NULL,
                    important BOOLEAN NOT NULL,
                    note TEXT,
                    UNIQUE(user_email, date_str),
                    FOREIGN KEY(user_email) REFERENCES users(email)
                )
            ''')

            cursor.execute('''
                CREATE TABLE IF NOT EXISTS projects (
                    id TEXT PRIMARY KEY,
                    user_email TEXT NOT NULL,
                    title TEXT NOT NULL,
                    description TEXT,
                    status TEXT,
                    location TEXT,
                    start_date TEXT,
                    deadline TEXT,
                    client_name TEXT,
                    client_contact TEXT,
                    budget TEXT,
                    spent TEXT,
                    team TEXT,
                    FOREIGN KEY(user_email) REFERENCES users(email)
                )
            ''')

            cursor.execute('''
                CREATE TABLE IF NOT EXISTS project_members (
                    id TEXT PRIMARY KEY,
                    project_id TEXT NOT NULL,
                    name TEXT NOT NULL,
                    role TEXT,
                    contact_info TEXT,
                    total_shifts TEXT,
                    shift_rate TEXT,
                    shifts_done INTEGER DEFAULT 0,
                    holidays INTEGER DEFAULT 0,
                    money_paid INTEGER DEFAULT 0,
                    FOREIGN KEY(project_id) REFERENCES projects(id) ON DELETE CASCADE
                )
            ''')

            cursor.execute('''
                CREATE TABLE IF NOT EXISTS project_payments (
                    id TEXT PRIMARY KEY,
                    project_id TEXT NOT NULL,
                    amount TEXT NOT NULL,
                    category TEXT NOT NULL,
                    description TEXT,
                    date TEXT NOT NULL,
                    FOREIGN KEY(project_id) REFERENCES projects(id) ON DELETE CASCADE
                )
            ''')

            cursor.execute('''
                CREATE TABLE IF NOT EXISTS member_logs (
                    id TEXT PRIMARY KEY,
                    member_id TEXT NOT NULL,
                    type TEXT NOT NULL,
                    amount TEXT DEFAULT '0',
                    date TEXT NOT NULL,
                    description TEXT,
                    FOREIGN KEY(member_id) REFERENCES project_members(id) ON DELETE CASCADE
                )
            ''')

            cursor.execute('''
                CREATE TABLE IF NOT EXISTS project_photos (
                    id TEXT PRIMARY KEY,
                    project_id TEXT NOT NULL,
                    photo_uri TEXT NOT NULL,
                    description TEXT,
                    date_added TEXT NOT NULL,
                    FOREIGN KEY(project_id) REFERENCES projects(id) ON DELETE CASCADE
                )
            ''')

            cursor.execute('''
                CREATE TABLE IF NOT EXISTS otps (
                    email TEXT NOT NULL,
                    action TEXT NOT NULL,
                    otp_code TEXT NOT NULL,
                    expires_at TEXT NOT NULL,
                    attempts INTEGER DEFAULT 0
                )
            ''')

            # Migrate existing otps table: add attempts column if missing
            try:
                cursor.execute("ALTER TABLE otps ADD COLUMN attempts INTEGER DEFAULT 0")
            except sqlite3.OperationalError:
                pass

            cursor.execute('''
                CREATE TABLE IF NOT EXISTS project_estimations (
                    id TEXT PRIMARY KEY,
                    user_email TEXT NOT NULL,
                    project_type TEXT NOT NULL,
                    plot_size TEXT NOT NULL,
                    built_up_area TEXT NOT NULL,
                    number_of_floors TEXT NOT NULL,
                    location TEXT NOT NULL,
                    material_preference TEXT NOT NULL,
                    additional_notes TEXT,
                    estimation_json TEXT NOT NULL,
                    created_at TEXT NOT NULL,
                    FOREIGN KEY(user_email) REFERENCES users(email)
                )
            ''')


        else:
            # PostgreSQL schema creation
            cursor.execute('''
                CREATE TABLE IF NOT EXISTS users (
                    email TEXT PRIMARY KEY,
                    name TEXT NOT NULL,
                    password_hash BYTEA NOT NULL,
                    salt BYTEA NOT NULL
                )
            ''')

            cursor.execute('''
                CREATE TABLE IF NOT EXISTS projects (
                    id TEXT PRIMARY KEY,
                    user_email TEXT NOT NULL,
                    title TEXT NOT NULL,
                    description TEXT,
                    status TEXT,
                    location TEXT,
                    start_date TEXT,
                    deadline TEXT,
                    client_name TEXT,
                    client_contact TEXT,
                    budget TEXT,
                    spent TEXT,
                    team TEXT,
                    FOREIGN KEY(user_email) REFERENCES users(email) ON DELETE CASCADE
                )
            ''')

            cursor.execute('''
                CREATE TABLE IF NOT EXISTS tasks (
                    id TEXT PRIMARY KEY,
                    user_email TEXT NOT NULL,
                    project_id TEXT DEFAULT 'global',
                    "desc" TEXT NOT NULL,
                    date TEXT NOT NULL,
                    has_time BOOLEAN NOT NULL,
                    time TEXT,
                    completed BOOLEAN NOT NULL,
                    notified BOOLEAN NOT NULL,
                    priority BOOLEAN NOT NULL,
                    FOREIGN KEY(user_email) REFERENCES users(email) ON DELETE CASCADE
                )
            ''')

            cursor.execute('''
                CREATE TABLE IF NOT EXISTS calendar_events (
                    id SERIAL PRIMARY KEY,
                    user_email TEXT NOT NULL,
                    date_str TEXT NOT NULL,
                    important BOOLEAN NOT NULL,
                    note TEXT,
                    UNIQUE(user_email, date_str),
                    FOREIGN KEY(user_email) REFERENCES users(email) ON DELETE CASCADE
                )
            ''')

            cursor.execute('''
                CREATE TABLE IF NOT EXISTS project_members (
                    id TEXT PRIMARY KEY,
                    project_id TEXT NOT NULL,
                    name TEXT NOT NULL,
                    role TEXT,
                    contact_info TEXT,
                    total_shifts TEXT,
                    shift_rate TEXT,
                    shifts_done INTEGER DEFAULT 0,
                    holidays INTEGER DEFAULT 0,
                    money_paid INTEGER DEFAULT 0,
                    FOREIGN KEY(project_id) REFERENCES projects(id) ON DELETE CASCADE
                )
            ''')

            cursor.execute('''
                CREATE TABLE IF NOT EXISTS project_payments (
                    id TEXT PRIMARY KEY,
                    project_id TEXT NOT NULL,
                    amount TEXT NOT NULL,
                    category TEXT NOT NULL,
                    description TEXT,
                    date TEXT NOT NULL,
                    FOREIGN KEY(project_id) REFERENCES projects(id) ON DELETE CASCADE
                )
            ''')

            cursor.execute('''
                CREATE TABLE IF NOT EXISTS member_logs (
                    id TEXT PRIMARY KEY,
                    member_id TEXT NOT NULL,
                    type TEXT NOT NULL,
                    amount TEXT DEFAULT '0',
                    date TEXT NOT NULL,
                    description TEXT,
                    FOREIGN KEY(member_id) REFERENCES project_members(id) ON DELETE CASCADE
                )
            ''')

            cursor.execute('''
                CREATE TABLE IF NOT EXISTS project_photos (
                    id TEXT PRIMARY KEY,
                    project_id TEXT NOT NULL,
                    photo_uri TEXT NOT NULL,
                    description TEXT,
                    date_added TEXT NOT NULL,
                    FOREIGN KEY(project_id) REFERENCES projects(id) ON DELETE CASCADE
                )
            ''')

            cursor.execute('''
                CREATE TABLE IF NOT EXISTS otps (
                    email TEXT NOT NULL,
                    action TEXT NOT NULL,
                    otp_code TEXT NOT NULL,
                    expires_at TEXT NOT NULL,
                    attempts INTEGER DEFAULT 0
                )
            ''')

            # Migrate existing otps table: add attempts column if missing (PostgreSQL)
            try:
                cursor.execute("ALTER TABLE otps ADD COLUMN attempts INTEGER DEFAULT 0")
                conn.commit()
            except Exception:
                conn.rollback()

            cursor.execute('''
                CREATE TABLE IF NOT EXISTS project_estimations (
                    id TEXT PRIMARY KEY,
                    user_email TEXT NOT NULL,
                    project_type TEXT NOT NULL,
                    plot_size TEXT NOT NULL,
                    built_up_area TEXT NOT NULL,
                    number_of_floors TEXT NOT NULL,
                    location TEXT NOT NULL,
                    material_preference TEXT NOT NULL,
                    additional_notes TEXT,
                    estimation_json TEXT NOT NULL,
                    created_at TEXT NOT NULL,
                    FOREIGN KEY(user_email) REFERENCES users(email) ON DELETE CASCADE
                )
            ''')


        conn.commit()
    finally:
        conn.close()


# Authentication methods

def hash_password(password, salt=None):
    if salt is None:
        salt = os.urandom(32)
    key = hashlib.pbkdf2_hmac('sha256', password.encode('utf-8'), salt, 100000)
    return bytes(key), bytes(salt)


def create_user(email, name, password):
    key, salt = hash_password(password)
    conn = get_connection()
    try:
        cursor = get_cursor(conn)
        try:
            if DATABASE_URL:
                cursor.execute(
                    "INSERT INTO users (email, name, password_hash, salt) VALUES (%s, %s, %s, %s)",
                    (email, name, memoryview(key), memoryview(salt))
                )
            else:
                cursor.execute(
                    "INSERT INTO users (email, name, password_hash, salt) VALUES (?, ?, ?, ?)",
                    (email, name, sqlite3.Binary(key), sqlite3.Binary(salt))
                )
            conn.commit()
            return True, {"name": name}
        except Exception as e:
            err_msg = str(e)
            if "unique" in err_msg.lower() or "duplicate" in err_msg.lower():
                return False, "Email already exists."
            logger.error("Signup error: %s", err_msg)
            return False, "Signup failed. Please try again."
    finally:
        conn.close()


def verify_user(email, password):
    """Verify credentials. Returns {"name": ...} on success, False on failure.
    Uses hmac.compare_digest for timing-safe comparison."""
    conn = get_connection()
    try:
        cursor = get_cursor(conn)
        marker = "%s" if DATABASE_URL else "?"
        cursor.execute(
            f"SELECT password_hash, salt, name FROM users WHERE email = {marker}", (email,)
        )
        row = cursor.fetchone()

        if not row:
            return False

        stored_hash = bytes(row["password_hash"])
        salt = bytes(row["salt"])
        key, _ = hash_password(password, salt)

        # Timing-safe comparison (fixes issue #4)
        if hmac.compare_digest(key, stored_hash):
            return {"name": row["name"]}
        return False
    finally:
        conn.close()


def update_user_name(email, new_name):
    conn = get_connection()
    try:
        cursor = get_cursor(conn)
        marker = "%s" if DATABASE_URL else "?"
        cursor.execute(
            f"UPDATE users SET name = {marker} WHERE email = {marker}", (new_name, email)
        )
        conn.commit()
    finally:
        conn.close()


def update_user_password(email, old_password, new_password):
    conn = get_connection()
    try:
        cursor = get_cursor(conn)
        marker = "%s" if DATABASE_URL else "?"

        cursor.execute(
            f"SELECT password_hash, salt FROM users WHERE email = {marker}", (email,)
        )
        row = cursor.fetchone()
        if not row:
            return False, "User not found"

        stored_hash = bytes(row["password_hash"])
        salt = bytes(row["salt"])
        key, _ = hash_password(old_password, salt)

        # Timing-safe comparison (fixes issue #4)
        if not hmac.compare_digest(key, stored_hash):
            return False, "Incorrect current password"

        new_key, new_salt = hash_password(new_password)
        if DATABASE_URL:
            cursor.execute(
                f"UPDATE users SET password_hash = {marker}, salt = {marker} WHERE email = {marker}",
                (memoryview(new_key), memoryview(new_salt), email)
            )
        else:
            cursor.execute(
                f"UPDATE users SET password_hash = {marker}, salt = {marker} WHERE email = {marker}",
                (sqlite3.Binary(new_key), sqlite3.Binary(new_salt), email)
            )

        conn.commit()
        return True, "Password updated successfully"
    finally:
        conn.close()


def store_otp(email, action, otp_code, expires_at):
    """Store a new OTP, deleting any previous one for this email+action.
    Resets the attempt counter."""
    conn = get_connection()
    try:
        cursor = get_cursor(conn)
        marker = "%s" if DATABASE_URL else "?"

        cursor.execute(
            f"DELETE FROM otps WHERE email = {marker} AND action = {marker}", (email, action)
        )
        cursor.execute(f'''
            INSERT INTO otps (email, action, otp_code, expires_at, attempts)
            VALUES ({marker}, {marker}, {marker}, {marker}, 0)
        ''', (email, action, otp_code, expires_at))

        conn.commit()
    finally:
        conn.close()


def verify_otp(email, action, otp_code, current_time):
    """Verify an OTP. Returns True only if code matches, is not expired, and
    has not exceeded MAX_OTP_ATTEMPTS failed attempts. Consumes the OTP on success."""
    conn = get_connection()
    try:
        cursor = get_cursor(conn)
        marker = "%s" if DATABASE_URL else "?"

        cursor.execute(f'''
            SELECT otp_code, expires_at, attempts FROM otps
            WHERE email = {marker} AND action = {marker}
        ''', (email, action))
        row = cursor.fetchone()

        if not row:
            return False

        # Brute-force lockout: reject before checking code (fixes issue #5)
        attempts = row["attempts"] if row["attempts"] is not None else 0
        if attempts >= MAX_OTP_ATTEMPTS:
            return False

        # Real datetime comparison for expiry (fixes issue #6)
        try:
            expires = datetime.fromisoformat(row["expires_at"])
            now = datetime.fromisoformat(current_time)
        except ValueError:
            return False

        if expires < now:
            cursor.execute(
                f"DELETE FROM otps WHERE email = {marker} AND action = {marker}", (email, action)
            )
            conn.commit()
            return False

        # Timing-safe code comparison
        if not hmac.compare_digest(str(row["otp_code"]), str(otp_code)):
            cursor.execute(
                f"UPDATE otps SET attempts = attempts + 1 WHERE email = {marker} AND action = {marker}",
                (email, action)
            )
            conn.commit()
            return False

        # Valid — consume the OTP
        cursor.execute(
            f"DELETE FROM otps WHERE email = {marker} AND action = {marker}", (email, action)
        )
        conn.commit()
        return True
    finally:
        conn.close()


def reset_user_password(email, new_password):
    """Reset password. Returns (False, msg) if the email doesn't exist (fixes issue #7)."""
    conn = get_connection()
    try:
        cursor = get_cursor(conn)
        marker = "%s" if DATABASE_URL else "?"

        new_key, new_salt = hash_password(new_password)

        if DATABASE_URL:
            cursor.execute(
                f"UPDATE users SET password_hash = {marker}, salt = {marker} WHERE email = {marker}",
                (memoryview(new_key), memoryview(new_salt), email)
            )
        else:
            cursor.execute(
                f"UPDATE users SET password_hash = {marker}, salt = {marker} WHERE email = {marker}",
                (sqlite3.Binary(new_key), sqlite3.Binary(new_salt), email)
            )

        # Check that the UPDATE actually affected a row (fixes issue #7)
        if cursor.rowcount == 0:
            return False, "No account found with that email address."

        conn.commit()
        return True, "Password reset successfully"
    finally:
        conn.close()


# Ownership verification helpers

def _verify_project_owner(cursor, project_id, user_email):
    """Returns True if project_id belongs to user_email (fixes issue #8)."""
    marker = "%s" if DATABASE_URL else "?"
    cursor.execute(
        f"SELECT id FROM projects WHERE id = {marker} AND user_email = {marker}",
        (project_id, user_email)
    )
    return cursor.fetchone() is not None


def _get_member_project_id(cursor, member_id):
    """Returns the project_id for a member, or None if not found."""
    marker = "%s" if DATABASE_URL else "?"
    cursor.execute(
        f"SELECT project_id FROM project_members WHERE id = {marker}", (member_id,)
    )
    row = cursor.fetchone()
    return row["project_id"] if row else None


# Task queries

def get_all_tasks(user_email):
    conn = get_connection()
    try:
        cursor = get_cursor(conn)
        marker = "%s" if DATABASE_URL else "?"
        cursor.execute(f"SELECT * FROM tasks WHERE user_email = {marker}", (user_email,))
        rows = cursor.fetchall()

        tasks = []
        for r in list(rows):
            tasks.append({
                "id": r["id"],
                "project_id": r["project_id"] if "project_id" in r.keys() else "global",
                "desc": r["desc"],
                "date": r["date"],
                "has_time": bool(r["has_time"]),
                "time": r["time"],
                "completed": bool(r["completed"]),
                "notified": bool(r["notified"]),
                "priority": bool(r["priority"])
            })
        return tasks
    finally:
        conn.close()


def save_task(task, user_email):
    conn = get_connection()
    try:
        cursor = get_cursor(conn)
        if DATABASE_URL:
            cursor.execute('''
                INSERT INTO tasks (id, user_email, project_id, "desc", date, has_time, time, completed, notified, priority)
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                ON CONFLICT (id) DO UPDATE SET
                    project_id = EXCLUDED.project_id,
                    "desc" = EXCLUDED."desc",
                    date = EXCLUDED.date,
                    has_time = EXCLUDED.has_time,
                    time = EXCLUDED.time,
                    completed = EXCLUDED.completed,
                    notified = EXCLUDED.notified,
                    priority = EXCLUDED.priority
            ''', (
                task["id"], user_email, task.get("project_id", "global"), task["desc"],
                task["date"], task["has_time"], task["time"], task["completed"],
                task["notified"], task["priority"]
            ))
        else:
            cursor.execute('''
                INSERT OR REPLACE INTO tasks (id, user_email, project_id, desc, date, has_time, time, completed, notified, priority)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ''', (
                task["id"], user_email, task.get("project_id", "global"), task["desc"],
                task["date"], task["has_time"], task["time"], task["completed"],
                task["notified"], task["priority"]
            ))
        conn.commit()
    finally:
        conn.close()


def delete_task(task_id, user_email):
    conn = get_connection()
    try:
        cursor = get_cursor(conn)
        marker = "%s" if DATABASE_URL else "?"
        cursor.execute(
            f"DELETE FROM tasks WHERE id = {marker} AND user_email = {marker}",
            (task_id, user_email)
        )
        conn.commit()
    finally:
        conn.close()


# Calendar queries

def get_all_calendar_events(user_email):
    conn = get_connection()
    try:
        cursor = get_cursor(conn)
        marker = "%s" if DATABASE_URL else "?"
        cursor.execute(
            f"SELECT * FROM calendar_events WHERE user_email = {marker}", (user_email,)
        )
        rows = cursor.fetchall()

        events = {}
        for r in list(rows):
            events[r["date_str"]] = {
                "important": bool(r["important"]),
                "note": r["note"]
            }
        return events
    finally:
        conn.close()


def get_calendar_event(date_str, user_email):
    conn = get_connection()
    try:
        cursor = get_cursor(conn)
        marker = "%s" if DATABASE_URL else "?"
        cursor.execute(
            f"SELECT * FROM calendar_events WHERE user_email = {marker} AND date_str = {marker}",
            (user_email, date_str)
        )
        row = cursor.fetchone()

        if row:
            return {"important": bool(row["important"]), "note": row["note"]}
        return {"important": False, "note": ""}
    finally:
        conn.close()


def save_calendar_event(date_str, important, note, user_email):
    conn = get_connection()
    try:
        cursor = get_cursor(conn)
        marker = "%s" if DATABASE_URL else "?"
        cursor.execute(
            f"DELETE FROM calendar_events WHERE user_email = {marker} AND date_str = {marker}",
            (user_email, date_str)
        )
        cursor.execute(f'''
            INSERT INTO calendar_events (user_email, date_str, important, note)
            VALUES ({marker}, {marker}, {marker}, {marker})
        ''', (user_email, date_str, important, note))
        conn.commit()
    finally:
        conn.close()


def delete_calendar_event(date_str, user_email):
    conn = get_connection()
    try:
        cursor = get_cursor(conn)
        marker = "%s" if DATABASE_URL else "?"
        cursor.execute(
            f"DELETE FROM calendar_events WHERE user_email = {marker} AND date_str = {marker}",
            (user_email, date_str)
        )
        conn.commit()
    finally:
        conn.close()


# Project queries

def get_all_projects(user_email):
    conn = get_connection()
    try:
        cursor = get_cursor(conn)
        marker = "%s" if DATABASE_URL else "?"
        cursor.execute(f"SELECT * FROM projects WHERE user_email = {marker}", (user_email,))
        rows = cursor.fetchall()

        # Fetch all project payments in a single query
        cursor.execute(f"""
            SELECT pp.project_id, pp.amount, pp.category
            FROM project_payments pp
            JOIN projects p ON pp.project_id = p.id
            WHERE p.user_email = {marker}
        """, (user_email,))
        all_payments = cursor.fetchall()

        payments_by_project = {}
        for p in all_payments:
            p_id = p["project_id"]
            if p_id not in payments_by_project:
                payments_by_project[p_id] = []
            payments_by_project[p_id].append(p)

        # Fetch all worker payments in a single query
        cursor.execute(f"""
            SELECT ml.amount, pm.project_id
            FROM member_logs ml
            JOIN project_members pm ON ml.member_id = pm.id
            JOIN projects p ON pm.project_id = p.id
            WHERE p.user_email = {marker} AND ml.type = 'payment'
        """, (user_email,))
        all_worker_payments = cursor.fetchall()

        worker_payments_by_project = {}
        for wp in all_worker_payments:
            p_id = wp["project_id"]
            if p_id not in worker_payments_by_project:
                worker_payments_by_project[p_id] = []
            worker_payments_by_project[p_id].append(wp)

        projects = []
        for r in list(rows):
            proj_id = r["id"]

            payments = payments_by_project.get(proj_id, [])
            material_cost = 0.0
            labour_cost = 0.0
            other_expenses = 0.0
            for p in payments:
                try:
                    amt = float(p["amount"])
                except (ValueError, TypeError):
                    amt = 0.0
                cat = (p["category"] or "").strip().lower()
                if cat == "material":
                    material_cost += amt
                elif cat == "labour":
                    labour_cost += amt
                else:
                    other_expenses += amt

            worker_payments = worker_payments_by_project.get(proj_id, [])
            for wp in worker_payments:
                try:
                    amt = float(wp["amount"])
                except (ValueError, TypeError):
                    amt = 0.0
                labour_cost += amt

            spent = material_cost + labour_cost + other_expenses

            projects.append({
                "id": r["id"],
                "title": r["title"],
                "description": r["description"],
                "status": r["status"],
                "location": r["location"],
                "start_date": r["start_date"],
                "deadline": r["deadline"],
                "client_name": r["client_name"],
                "client_contact": r["client_contact"],
                "budget": r["budget"],
                "spent": str(int(spent) if spent.is_integer() else spent),
                "material_cost": str(int(material_cost) if material_cost.is_integer() else material_cost),
                "labour_cost": str(int(labour_cost) if labour_cost.is_integer() else labour_cost),
                "other_expenses": str(int(other_expenses) if other_expenses.is_integer() else other_expenses),
                "team": r["team"]
            })
        return projects
    finally:
        conn.close()


def save_project(proj, user_email):
    conn = get_connection()
    try:
        cursor = get_cursor(conn)
        if DATABASE_URL:
            cursor.execute('''
                INSERT INTO projects (id, user_email, title, description, status, location, start_date, deadline, client_name, client_contact, budget, spent, team)
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                ON CONFLICT (id) DO UPDATE SET
                    title = EXCLUDED.title,
                    description = EXCLUDED.description,
                    status = EXCLUDED.status,
                    location = EXCLUDED.location,
                    start_date = EXCLUDED.start_date,
                    deadline = EXCLUDED.deadline,
                    client_name = EXCLUDED.client_name,
                    client_contact = EXCLUDED.client_contact,
                    budget = EXCLUDED.budget,
                    spent = EXCLUDED.spent,
                    team = EXCLUDED.team
            ''', (
                proj["id"], user_email, proj["title"], proj.get("description", ""),
                proj.get("status", "Active"), proj.get("location", ""),
                proj.get("start_date", ""), proj.get("deadline", ""),
                proj.get("client_name", ""), proj.get("client_contact", ""),
                proj.get("budget", "0"), proj.get("spent", "0"), proj.get("team", "")
            ))
        else:
            cursor.execute('''
                INSERT OR REPLACE INTO projects (id, user_email, title, description, status, location, start_date, deadline, client_name, client_contact, budget, spent, team)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ''', (
                proj["id"], user_email, proj["title"], proj.get("description", ""),
                proj.get("status", "Active"), proj.get("location", ""),
                proj.get("start_date", ""), proj.get("deadline", ""),
                proj.get("client_name", ""), proj.get("client_contact", ""),
                proj.get("budget", "0"), proj.get("spent", "0"), proj.get("team", "")
            ))
        conn.commit()
    finally:
        conn.close()


def delete_project(proj_id, user_email):
    conn = get_connection()
    try:
        cursor = get_cursor(conn)
        marker = "%s" if DATABASE_URL else "?"
        cursor.execute(
            f"DELETE FROM projects WHERE id = {marker} AND user_email = {marker}",
            (proj_id, user_email)
        )
        conn.commit()
    finally:
        conn.close()


# Project member queries

def get_project_members(project_id, user_email):
    """Ownership-verified member fetch (fixes issue #8)."""
    conn = get_connection()
    try:
        cursor = get_cursor(conn)
        marker = "%s" if DATABASE_URL else "?"

        if not _verify_project_owner(cursor, project_id, user_email):
            return []

        cursor.execute(
            f"SELECT * FROM project_members WHERE project_id = {marker}", (project_id,)
        )
        rows = cursor.fetchall()

        cursor.execute(f"""
            SELECT ml.member_id, ml.type, ml.amount
            FROM member_logs ml
            JOIN project_members pm ON ml.member_id = pm.id
            WHERE pm.project_id = {marker}
        """, (project_id,))
        all_logs = cursor.fetchall()

        logs_by_member = {}
        for l in all_logs:
            m_id = l["member_id"]
            if m_id not in logs_by_member:
                logs_by_member[m_id] = []
            logs_by_member[m_id].append(l)

        members = []
        for r in list(rows):
            member_id = r["id"]
            logs = logs_by_member.get(member_id, [])

            if len(logs) > 0:
                shifts_done = sum(1 for l in logs if l["type"] == "shift")
                holidays = sum(1 for l in logs if l["type"] == "holiday")
                money_paid = 0
                for l in logs:
                    if l["type"] == "payment":
                        try:
                            money_paid += int(float(l["amount"]))
                        except (ValueError, TypeError):
                            pass
            else:
                shifts_done = r["shifts_done"] if r["shifts_done"] is not None else 0
                holidays = r["holidays"] if r["holidays"] is not None else 0
                money_paid = r["money_paid"] if r["money_paid"] is not None else 0

            members.append({
                "id": r["id"],
                "project_id": r["project_id"],
                "name": r["name"],
                "role": r["role"],
                "contact_info": r["contact_info"],
                "total_shifts": r["total_shifts"],
                "shift_rate": r["shift_rate"],
                "shifts_done": shifts_done,
                "holidays": holidays,
                "money_paid": money_paid
            })
        return members
    finally:
        conn.close()

def get_all_project_members(user_email):
    """Fetch all members across all projects owned by the user."""
    conn = get_connection()
    try:
        cursor = get_cursor(conn)
        marker = "%s" if DATABASE_URL else "?"

        cursor.execute(f"""
            SELECT pm.*, p.title as project_title 
            FROM project_members pm
            JOIN projects p ON pm.project_id = p.id
            WHERE p.user_email = {marker}
        """, (user_email,))
        rows = cursor.fetchall()

        cursor.execute(f"""
            SELECT ml.member_id, ml.type, ml.amount
            FROM member_logs ml
            JOIN project_members pm ON ml.member_id = pm.id
            JOIN projects p ON pm.project_id = p.id
            WHERE p.user_email = {marker}
        """, (user_email,))
        all_logs = cursor.fetchall()

        logs_by_member = {}
        for l in all_logs:
            m_id = l["member_id"]
            if m_id not in logs_by_member:
                logs_by_member[m_id] = []
            logs_by_member[m_id].append(l)

        members = []
        for r in list(rows):
            member_id = r["id"]
            logs = logs_by_member.get(member_id, [])

            if len(logs) > 0:
                shifts_done = sum(1 for l in logs if l["type"] == "shift")
                holidays = sum(1 for l in logs if l["type"] == "holiday")
                money_paid = 0
                for l in logs:
                    if l["type"] == "payment":
                        try:
                            money_paid += int(float(l["amount"]))
                        except (ValueError, TypeError):
                            pass
            else:
                shifts_done = r["shifts_done"] if r["shifts_done"] is not None else 0
                holidays = r["holidays"] if r["holidays"] is not None else 0
                money_paid = r["money_paid"] if r["money_paid"] is not None else 0

            members.append({
                "id": r["id"],
                "project_id": r["project_id"],
                "project_title": r["project_title"],
                "name": r["name"],
                "role": r["role"],
                "contact_info": r["contact_info"],
                "total_shifts": r["total_shifts"],
                "shift_rate": r["shift_rate"],
                "shifts_done": shifts_done,
                "holidays": holidays,
                "money_paid": money_paid
            })
        return members
    finally:
        conn.close()



def save_project_member(member, user_email):
    """Ownership-verified member save (fixes issue #8)."""
    conn = get_connection()
    try:
        cursor = get_cursor(conn)

        if not _verify_project_owner(cursor, member["project_id"], user_email):
            return

        if DATABASE_URL:
            cursor.execute('''
                INSERT INTO project_members (id, project_id, name, role, contact_info, total_shifts, shift_rate, shifts_done, holidays, money_paid)
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                ON CONFLICT (id) DO UPDATE SET
                    name = EXCLUDED.name,
                    role = EXCLUDED.role,
                    contact_info = EXCLUDED.contact_info,
                    total_shifts = EXCLUDED.total_shifts,
                    shift_rate = EXCLUDED.shift_rate,
                    shifts_done = EXCLUDED.shifts_done,
                    holidays = EXCLUDED.holidays,
                    money_paid = EXCLUDED.money_paid
            ''', (
                member["id"], member["project_id"], member["name"], member.get("role", ""),
                member.get("contact_info", ""), member.get("total_shifts", "0"),
                member.get("shift_rate", "0"), member.get("shifts_done", 0),
                member.get("holidays", 0), member.get("money_paid", 0)
            ))
        else:
            cursor.execute('''
                INSERT OR REPLACE INTO project_members (id, project_id, name, role, contact_info, total_shifts, shift_rate, shifts_done, holidays, money_paid)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ''', (
                member["id"], member["project_id"], member["name"], member.get("role", ""),
                member.get("contact_info", ""), member.get("total_shifts", "0"),
                member.get("shift_rate", "0"), member.get("shifts_done", 0),
                member.get("holidays", 0), member.get("money_paid", 0)
            ))
        conn.commit()
    finally:
        conn.close()


def update_member_stats(member_id, shifts_done, holidays, money_paid, user_email):
    """Ownership-verified stats update (fixes issue #8)."""
    conn = get_connection()
    try:
        cursor = get_cursor(conn)
        marker = "%s" if DATABASE_URL else "?"

        project_id = _get_member_project_id(cursor, member_id)
        if not project_id or not _verify_project_owner(cursor, project_id, user_email):
            return

        cursor.execute(f'''
            UPDATE project_members
            SET shifts_done = {marker}, holidays = {marker}, money_paid = {marker}
            WHERE id = {marker}
        ''', (shifts_done, holidays, money_paid, member_id))
        conn.commit()
    finally:
        conn.close()


def delete_project_member(member_id, user_email):
    """Ownership-verified member delete (fixes issue #8)."""
    conn = get_connection()
    try:
        cursor = get_cursor(conn)
        marker = "%s" if DATABASE_URL else "?"

        project_id = _get_member_project_id(cursor, member_id)
        if not project_id or not _verify_project_owner(cursor, project_id, user_email):
            return

        cursor.execute(f"DELETE FROM project_members WHERE id = {marker}", (member_id,))
        conn.commit()
    finally:
        conn.close()


# Payment queries

def get_project_payments(project_id, user_email):
    """Ownership-verified payment fetch (fixes issue #8)."""
    conn = get_connection()
    try:
        cursor = get_cursor(conn)
        marker = "%s" if DATABASE_URL else "?"

        if not _verify_project_owner(cursor, project_id, user_email):
            return []

        cursor.execute(
            f"SELECT * FROM project_payments WHERE project_id = {marker} ORDER BY date DESC",
            (project_id,)
        )
        rows = cursor.fetchall()
        return [{
            "id": r["id"],
            "project_id": r["project_id"],
            "amount": r["amount"],
            "category": r["category"],
            "description": r["description"],
            "date": r["date"]
        } for r in rows]
    finally:
        conn.close()


def save_project_payment(payment, user_email):
    """Ownership-verified payment save (fixes issue #8)."""
    conn = get_connection()
    try:
        cursor = get_cursor(conn)

        if not _verify_project_owner(cursor, payment["project_id"], user_email):
            return

        if DATABASE_URL:
            cursor.execute('''
                INSERT INTO project_payments (id, project_id, amount, category, description, date)
                VALUES (%s, %s, %s, %s, %s, %s)
                ON CONFLICT (id) DO UPDATE SET
                    amount = EXCLUDED.amount,
                    category = EXCLUDED.category,
                    description = EXCLUDED.description,
                    date = EXCLUDED.date
            ''', (payment["id"], payment["project_id"], payment["amount"],
                  payment["category"], payment.get("description", ""), payment["date"]))
        else:
            cursor.execute('''
                INSERT OR REPLACE INTO project_payments (id, project_id, amount, category, description, date)
                VALUES (?, ?, ?, ?, ?, ?)
            ''', (payment["id"], payment["project_id"], payment["amount"],
                  payment["category"], payment.get("description", ""), payment["date"]))
        conn.commit()
    finally:
        conn.close()


def delete_project_payment(payment_id, user_email):
    """Ownership-verified payment delete (fixes issue #8)."""
    conn = get_connection()
    try:
        cursor = get_cursor(conn)
        marker = "%s" if DATABASE_URL else "?"

        cursor.execute(f"""
            SELECT pp.id FROM project_payments pp
            JOIN projects p ON pp.project_id = p.id
            WHERE pp.id = {marker} AND p.user_email = {marker}
        """, (payment_id, user_email))
        if not cursor.fetchone():
            return

        cursor.execute(f"DELETE FROM project_payments WHERE id = {marker}", (payment_id,))
        conn.commit()
    finally:
        conn.close()


# Member log queries

def get_member_logs(member_id, user_email):
    """Ownership-verified log fetch (fixes issue #8)."""
    conn = get_connection()
    try:
        cursor = get_cursor(conn)
        marker = "%s" if DATABASE_URL else "?"

        project_id = _get_member_project_id(cursor, member_id)
        if not project_id or not _verify_project_owner(cursor, project_id, user_email):
            return []

        cursor.execute(
            f"SELECT * FROM member_logs WHERE member_id = {marker} ORDER BY date DESC",
            (member_id,)
        )
        rows = cursor.fetchall()
        return [{
            "id": r["id"],
            "member_id": r["member_id"],
            "type": r["type"],
            "amount": r["amount"],
            "date": r["date"],
            "description": r["description"]
        } for r in rows]
    finally:
        conn.close()


def save_member_log(log, user_email):
    """Ownership-verified log save (fixes issue #8)."""
    conn = get_connection()
    try:
        cursor = get_cursor(conn)

        project_id = _get_member_project_id(cursor, log["member_id"])
        if not project_id or not _verify_project_owner(cursor, project_id, user_email):
            return

        if DATABASE_URL:
            cursor.execute('''
                INSERT INTO member_logs (id, member_id, type, amount, date, description)
                VALUES (%s, %s, %s, %s, %s, %s)
                ON CONFLICT (id) DO UPDATE SET
                    type = EXCLUDED.type,
                    amount = EXCLUDED.amount,
                    date = EXCLUDED.date,
                    description = EXCLUDED.description
            ''', (log["id"], log["member_id"], log["type"],
                  log.get("amount", "0"), log["date"], log.get("description", "")))
        else:
            cursor.execute('''
                INSERT OR REPLACE INTO member_logs (id, member_id, type, amount, date, description)
                VALUES (?, ?, ?, ?, ?, ?)
            ''', (log["id"], log["member_id"], log["type"],
                  log.get("amount", "0"), log["date"], log.get("description", "")))
        conn.commit()
    finally:
        conn.close()


def delete_member_log(log_id, user_email):
    """Ownership-verified log delete (fixes issue #8)."""
    conn = get_connection()
    try:
        cursor = get_cursor(conn)
        marker = "%s" if DATABASE_URL else "?"

        cursor.execute(f"""
            SELECT ml.id FROM member_logs ml
            JOIN project_members pm ON ml.member_id = pm.id
            JOIN projects p ON pm.project_id = p.id
            WHERE ml.id = {marker} AND p.user_email = {marker}
        """, (log_id, user_email))
        if not cursor.fetchone():
            return

        cursor.execute(f"DELETE FROM member_logs WHERE id = {marker}", (log_id,))
        conn.commit()
    finally:
        conn.close()


# Site photo queries

def get_project_photos(project_id, user_email):
    """Ownership-verified photo fetch (fixes issue #8)."""
    conn = get_connection()
    try:
        cursor = get_cursor(conn)
        marker = "%s" if DATABASE_URL else "?"

        if not _verify_project_owner(cursor, project_id, user_email):
            return []

        cursor.execute(
            f"SELECT * FROM project_photos WHERE project_id = {marker} ORDER BY date_added DESC",
            (project_id,)
        )
        rows = cursor.fetchall()
        return [{
            "id": r["id"],
            "project_id": r["project_id"],
            "photo_uri": r["photo_uri"],
            "description": r["description"],
            "date_added": r["date_added"]
        } for r in rows]
    finally:
        conn.close()


def save_project_photo(photo, user_email):
    """Ownership-verified photo save (fixes issue #8)."""
    conn = get_connection()
    try:
        cursor = get_cursor(conn)

        if not _verify_project_owner(cursor, photo["project_id"], user_email):
            return

        if DATABASE_URL:
            cursor.execute('''
                INSERT INTO project_photos (id, project_id, photo_uri, description, date_added)
                VALUES (%s, %s, %s, %s, %s)
                ON CONFLICT (id) DO UPDATE SET
                    photo_uri = EXCLUDED.photo_uri,
                    description = EXCLUDED.description,
                    date_added = EXCLUDED.date_added
            ''', (photo["id"], photo["project_id"], photo["photo_uri"],
                  photo.get("description", ""), photo["date_added"]))
        else:
            cursor.execute('''
                INSERT OR REPLACE INTO project_photos (id, project_id, photo_uri, description, date_added)
                VALUES (?, ?, ?, ?, ?)
            ''', (photo["id"], photo["project_id"], photo["photo_uri"],
                  photo.get("description", ""), photo["date_added"]))
        conn.commit()
    finally:
        conn.close()


def delete_project_photo(photo_id, user_email):
    """Ownership-verified photo delete (fixes issue #8)."""
    conn = get_connection()
    try:
        cursor = get_cursor(conn)
        marker = "%s" if DATABASE_URL else "?"

        cursor.execute(f"""
            SELECT pp.id FROM project_photos pp
            JOIN projects p ON pp.project_id = p.id
            WHERE pp.id = {marker} AND p.user_email = {marker}
        """, (photo_id, user_email))
        if not cursor.fetchone():
            return

        cursor.execute(f"DELETE FROM project_photos WHERE id = {marker}", (photo_id,))
        conn.commit()
    finally:
        conn.close()


# AI estimation queries

def get_all_estimations(user_email):
    conn = get_connection()
    try:
        cursor = get_cursor(conn)
        marker = "%s" if DATABASE_URL else "?"
        cursor.execute(f"SELECT * FROM project_estimations WHERE user_email = {marker} ORDER BY created_at DESC", (user_email,))
        rows = cursor.fetchall()
        return [dict(r) for r in rows]
    finally:
        conn.close()


def save_estimation(est, user_email):
    conn = get_connection()
    try:
        cursor = get_cursor(conn)
        if DATABASE_URL:
            cursor.execute('''
                INSERT INTO project_estimations (id, user_email, project_type, plot_size, built_up_area, number_of_floors, location, material_preference, additional_notes, estimation_json, created_at)
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                ON CONFLICT (id) DO UPDATE SET
                    project_type = EXCLUDED.project_type,
                    plot_size = EXCLUDED.plot_size,
                    built_up_area = EXCLUDED.built_up_area,
                    number_of_floors = EXCLUDED.number_of_floors,
                    location = EXCLUDED.location,
                    material_preference = EXCLUDED.material_preference,
                    additional_notes = EXCLUDED.additional_notes,
                    estimation_json = EXCLUDED.estimation_json,
                    created_at = EXCLUDED.created_at
            ''', (
                est["id"], user_email, est["project_type"], str(est["plot_size"]), str(est["built_up_area"]),
                str(est["number_of_floors"]), est["location"], est["material_preference"],
                est.get("additional_notes", ""), est["estimation_json"], est["created_at"]
            ))
        else:
            cursor.execute('''
                INSERT OR REPLACE INTO project_estimations (id, user_email, project_type, plot_size, built_up_area, number_of_floors, location, material_preference, additional_notes, estimation_json, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ''', (
                est["id"], user_email, est["project_type"], str(est["plot_size"]), str(est["built_up_area"]),
                str(est["number_of_floors"]), est["location"], est["material_preference"],
                est.get("additional_notes", ""), est["estimation_json"], est["created_at"]
            ))
        conn.commit()
    finally:
        conn.close()


def delete_estimation(est_id, user_email):
    conn = get_connection()
    try:
        cursor = get_cursor(conn)
        marker = "%s" if DATABASE_URL else "?"
        cursor.execute(
            f"DELETE FROM project_estimations WHERE id = {marker} AND user_email = {marker}",
            (est_id, user_email)
        )
        conn.commit()
    finally:
        conn.close()


# Initialize DB on import
init_db()

