import os
import hashlib
import sqlite3

DATABASE_URL = os.environ.get("DATABASE_URL")
if DATABASE_URL and DATABASE_URL.startswith("postgres://"):
    DATABASE_URL = DATABASE_URL.replace("postgres://", "postgresql://", 1)

DB_PATH = os.path.join(os.path.dirname(os.path.dirname(__file__)), 'data.db')

# Global state to keep track of who is logged in
CURRENT_USER_EMAIL = None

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
    cursor = get_cursor(conn)
    
    # SQLite schema creation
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

    conn.commit()
    conn.close()

# --- AUTHENTICATION API ---

def hash_password(password, salt=None):
    if salt is None:
        salt = os.urandom(32)
    key = hashlib.pbkdf2_hmac('sha256', password.encode('utf-8'), salt, 100000)
    # Ensure salt and hash are bytes
    return bytes(key), bytes(salt)

def create_user(email, name, password):
    key, salt = hash_password(password)
    conn = get_connection()
    cursor = get_cursor(conn)
    
    # Determine placeholder marker
    marker = "%s" if DATABASE_URL else "?"
    
    try:
        if DATABASE_URL:
            # PostgreSQL requires memoryview wrapper for binary fields or raw bytes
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
        # Check integrity error for duplicate email
        err_msg = str(e)
        if "unique" in err_msg.lower() or "duplicate" in err_msg.lower():
            return False, "Email already exists."
        return False, f"Signup error: {err_msg}"
    finally:
        conn.close()

def verify_user(email, password):
    conn = get_connection()
    cursor = get_cursor(conn)
    
    marker = "%s" if DATABASE_URL else "?"
    cursor.execute(f"SELECT password_hash, salt FROM users WHERE email = {marker}", (email,))
    row = cursor.fetchone()
    
    if not row:
        conn.close()
        return False
        
    stored_hash = bytes(row["password_hash"])
    salt = bytes(row["salt"])
    
    key, _ = hash_password(password, salt)
    
    if key == stored_hash:
        global CURRENT_USER_EMAIL
        CURRENT_USER_EMAIL = email
        
        # Fetch the name to return it
        cursor.execute(f"SELECT name FROM users WHERE email = {marker}", (email,))
        name_row = cursor.fetchone()
        
        conn.close()
        return {"name": name_row["name"]}
        
    conn.close()
    return False

def update_user_name(email, new_name):
    conn = get_connection()
    cursor = get_cursor(conn)
    marker = "%s" if DATABASE_URL else "?"
    cursor.execute(f"UPDATE users SET name = {marker} WHERE email = {marker}", (new_name, email))
    conn.commit()
    conn.close()

def update_user_password(email, old_password, new_password):
    conn = get_connection()
    cursor = get_cursor(conn)
    marker = "%s" if DATABASE_URL else "?"
    
    cursor.execute(f"SELECT password_hash, salt FROM users WHERE email = {marker}", (email,))
    row = cursor.fetchone()
    if not row:
        conn.close()
        return False, "User not found"
        
    stored_hash = bytes(row["password_hash"])
    salt = bytes(row["salt"])
    
    key, _ = hash_password(old_password, salt)
    if key != stored_hash:
        conn.close()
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
    conn.close()
    return True, "Password updated successfully"

def logout():
    global CURRENT_USER_EMAIL
    CURRENT_USER_EMAIL = None

# --- TASKS API ---

def get_all_tasks():
    if not CURRENT_USER_EMAIL: return []
    conn = get_connection()
    cursor = get_cursor(conn)
    
    marker = "%s" if DATABASE_URL else "?"
    cursor.execute(f"SELECT * FROM tasks WHERE user_email = {marker}", (CURRENT_USER_EMAIL,))
    rows = cursor.fetchall()
    conn.close()
    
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

def save_task(task):
    if not CURRENT_USER_EMAIL: return
    conn = get_connection()
    cursor = get_cursor(conn)
    
    if DATABASE_URL:
        # PostgreSQL UPSERT using ON CONFLICT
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
            task["id"], CURRENT_USER_EMAIL, task.get("project_id", "global"), task["desc"], task["date"], task["has_time"], 
            task["time"], task["completed"], task["notified"], task["priority"]
        ))
    else:
        cursor.execute('''
            INSERT OR REPLACE INTO tasks (id, user_email, project_id, desc, date, has_time, time, completed, notified, priority)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ''', (
            task["id"], CURRENT_USER_EMAIL, task.get("project_id", "global"), task["desc"], task["date"], task["has_time"], 
            task["time"], task["completed"], task["notified"], task["priority"]
        ))
    conn.commit()
    conn.close()

def update_task_field(task_id, field, value):
    if not CURRENT_USER_EMAIL: return
    conn = get_connection()
    cursor = get_cursor(conn)
    
    marker = "%s" if DATABASE_URL else "?"
    if field in ["completed", "priority", "notified"]:
        # PostgreSQL doesn't allow column parameter naming, but we validate column name in list above
        cursor.execute(f"UPDATE tasks SET {field} = {marker} WHERE id = {marker} AND user_email = {marker}", (value, task_id, CURRENT_USER_EMAIL))
        conn.commit()
    conn.close()

def delete_task(task_id):
    if not CURRENT_USER_EMAIL: return
    conn = get_connection()
    cursor = get_cursor(conn)
    
    marker = "%s" if DATABASE_URL else "?"
    cursor.execute(f"DELETE FROM tasks WHERE id = {marker} AND user_email = {marker}", (task_id, CURRENT_USER_EMAIL))
    conn.commit()
    conn.close()

# --- CALENDAR API ---

def get_all_calendar_events():
    if not CURRENT_USER_EMAIL: return {}
    conn = get_connection()
    cursor = get_cursor(conn)
    
    marker = "%s" if DATABASE_URL else "?"
    cursor.execute(f"SELECT * FROM calendar_events WHERE user_email = {marker}", (CURRENT_USER_EMAIL,))
    rows = cursor.fetchall()
    conn.close()
    
    events = {}
    for r in list(rows):
        events[r["date_str"]] = {
            "important": bool(r["important"]),
            "note": r["note"]
        }
    return events

def get_calendar_event(date_str):
    if not CURRENT_USER_EMAIL: return {"important": False, "note": ""}
    conn = get_connection()
    cursor = get_cursor(conn)
    
    marker = "%s" if DATABASE_URL else "?"
    cursor.execute(f"SELECT * FROM calendar_events WHERE user_email = {marker} AND date_str = {marker}", (CURRENT_USER_EMAIL, date_str))
    row = cursor.fetchone()
    conn.close()
    
    if row:
        return {"important": bool(row["important"]), "note": row["note"]}
    return {"important": False, "note": ""}

def save_calendar_event(date_str, important, note):
    if not CURRENT_USER_EMAIL: return
    conn = get_connection()
    cursor = get_cursor(conn)
    
    marker = "%s" if DATABASE_URL else "?"
    cursor.execute(f"DELETE FROM calendar_events WHERE user_email = {marker} AND date_str = {marker}", (CURRENT_USER_EMAIL, date_str))
    
    cursor.execute(f'''
        INSERT INTO calendar_events (user_email, date_str, important, note)
        VALUES ({marker}, {marker}, {marker}, {marker})
    ''', (CURRENT_USER_EMAIL, date_str, important, note))
    conn.commit()
    conn.close()

def delete_calendar_event(date_str):
    if not CURRENT_USER_EMAIL: return
    conn = get_connection()
    cursor = get_cursor(conn)
    
    marker = "%s" if DATABASE_URL else "?"
    cursor.execute(f"DELETE FROM calendar_events WHERE user_email = {marker} AND date_str = {marker}", (CURRENT_USER_EMAIL, date_str))
    conn.commit()
    conn.close()

# --- PROJECTS API ---

def get_all_projects():
    if not CURRENT_USER_EMAIL: return []
    conn = get_connection()
    cursor = get_cursor(conn)
    
    marker = "%s" if DATABASE_URL else "?"
    cursor.execute(f"SELECT * FROM projects WHERE user_email = {marker}", (CURRENT_USER_EMAIL,))
    rows = cursor.fetchall()
    
    projects = []
    for r in list(rows):
        proj_id = r["id"]
        
        # Calculate material, labour, other costs from payments
        cursor.execute(f"SELECT amount, category FROM project_payments WHERE project_id = {marker}", (proj_id,))
        payments = cursor.fetchall()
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
                
        # Calculate worker payments and add to labour cost
        cursor.execute(f"SELECT ml.amount FROM member_logs ml JOIN project_members pm ON ml.member_id = pm.id WHERE pm.project_id = {marker} AND ml.type = 'payment'", (proj_id,))
        worker_payments = cursor.fetchall()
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
    conn.close()
    return projects

def save_project(proj):
    if not CURRENT_USER_EMAIL: return
    conn = get_connection()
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
            proj["id"], CURRENT_USER_EMAIL, proj["title"], proj.get("description", ""), proj.get("status", "Active"), 
            proj.get("location", ""), proj.get("start_date", ""), proj.get("deadline", ""), 
            proj.get("client_name", ""), proj.get("client_contact", ""), proj.get("budget", "0"), 
            proj.get("spent", "0"), proj.get("team", "")
        ))
    else:
        cursor.execute('''
            INSERT OR REPLACE INTO projects (id, user_email, title, description, status, location, start_date, deadline, client_name, client_contact, budget, spent, team)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ''', (
            proj["id"], CURRENT_USER_EMAIL, proj["title"], proj.get("description", ""), proj.get("status", "Active"), 
            proj.get("location", ""), proj.get("start_date", ""), proj.get("deadline", ""), 
            proj.get("client_name", ""), proj.get("client_contact", ""), proj.get("budget", "0"), 
            proj.get("spent", "0"), proj.get("team", "")
        ))
    conn.commit()
    conn.close()

def delete_project(proj_id):
    if not CURRENT_USER_EMAIL: return
    conn = get_connection()
    cursor = get_cursor(conn)
    
    marker = "%s" if DATABASE_URL else "?"
    cursor.execute(f"DELETE FROM projects WHERE id = {marker} AND user_email = {marker}", (proj_id, CURRENT_USER_EMAIL))
    conn.commit()
    conn.close()

# --- PROJECT MEMBERS API ---

def get_project_members(project_id):
    conn = get_connection()
    cursor = get_cursor(conn)
    
    marker = "%s" if DATABASE_URL else "?"
    cursor.execute(f"SELECT * FROM project_members WHERE project_id = {marker}", (project_id,))
    rows = cursor.fetchall()
    
    members = []
    for r in list(rows):
        member_id = r["id"]
        # Fetch logs to calculate shifts_done, holidays, money_paid
        cursor.execute(f"SELECT type, amount FROM member_logs WHERE member_id = {marker}", (member_id,))
        logs = cursor.fetchall()
        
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
    conn.close()
    return members

def save_project_member(member):
    conn = get_connection()
    cursor = get_cursor(conn)
    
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
            member.get("contact_info", ""), member.get("total_shifts", "0"), member.get("shift_rate", "0"),
            member.get("shifts_done", 0), member.get("holidays", 0), member.get("money_paid", 0)
        ))
    else:
        cursor.execute('''
            INSERT OR REPLACE INTO project_members (id, project_id, name, role, contact_info, total_shifts, shift_rate, shifts_done, holidays, money_paid)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ''', (
            member["id"], member["project_id"], member["name"], member.get("role", ""), 
            member.get("contact_info", ""), member.get("total_shifts", "0"), member.get("shift_rate", "0"),
            member.get("shifts_done", 0), member.get("holidays", 0), member.get("money_paid", 0)
        ))
    conn.commit()
    conn.close()

def update_member_stats(member_id, shifts_done, holidays, money_paid):
    conn = get_connection()
    cursor = get_cursor(conn)
    
    marker = "%s" if DATABASE_URL else "?"
    cursor.execute(f'''
        UPDATE project_members 
        SET shifts_done = {marker}, holidays = {marker}, money_paid = {marker} 
        WHERE id = {marker}
    ''', (shifts_done, holidays, money_paid, member_id))
    conn.commit()
    conn.close()

def delete_project_member(member_id):
    conn = get_connection()
    cursor = get_cursor(conn)
    
    marker = "%s" if DATABASE_URL else "?"
    cursor.execute(f"DELETE FROM project_members WHERE id = {marker}", (member_id,))
    conn.commit()
    conn.close()

# --- PROJECT PAYMENTS HELPERS ---

def get_project_payments(project_id):
    conn = get_connection()
    cursor = get_cursor(conn)
    marker = "%s" if DATABASE_URL else "?"
    cursor.execute(f"SELECT * FROM project_payments WHERE project_id = {marker} ORDER BY date DESC", (project_id,))
    rows = cursor.fetchall()
    conn.close()
    
    payments = []
    for r in list(rows):
        payments.append({
            "id": r["id"],
            "project_id": r["project_id"],
            "amount": r["amount"],
            "category": r["category"],
            "description": r["description"],
            "date": r["date"]
        })
    return payments

def save_project_payment(payment):
    conn = get_connection()
    cursor = get_cursor(conn)
    if DATABASE_URL:
        cursor.execute('''
            INSERT INTO project_payments (id, project_id, amount, category, description, date)
            VALUES (%s, %s, %s, %s, %s, %s)
            ON CONFLICT (id) DO UPDATE SET
                amount = EXCLUDED.amount,
                category = EXCLUDED.category,
                description = EXCLUDED.description,
                date = EXCLUDED.date
        ''', (payment["id"], payment["project_id"], payment["amount"], payment["category"], payment.get("description", ""), payment["date"]))
    else:
        cursor.execute('''
            INSERT OR REPLACE INTO project_payments (id, project_id, amount, category, description, date)
            VALUES (?, ?, ?, ?, ?, ?)
        ''', (payment["id"], payment["project_id"], payment["amount"], payment["category"], payment.get("description", ""), payment["date"]))
    conn.commit()
    conn.close()

def delete_project_payment(payment_id):
    conn = get_connection()
    cursor = get_cursor(conn)
    marker = "%s" if DATABASE_URL else "?"
    cursor.execute(f"DELETE FROM project_payments WHERE id = {marker}", (payment_id,))
    conn.commit()
    conn.close()

# --- MEMBER LOGS HELPERS ---

def get_member_logs(member_id):
    conn = get_connection()
    cursor = get_cursor(conn)
    marker = "%s" if DATABASE_URL else "?"
    cursor.execute(f"SELECT * FROM member_logs WHERE member_id = {marker} ORDER BY date DESC", (member_id,))
    rows = cursor.fetchall()
    conn.close()
    
    logs = []
    for r in list(rows):
        logs.append({
            "id": r["id"],
            "member_id": r["member_id"],
            "type": r["type"],
            "amount": r["amount"],
            "date": r["date"],
            "description": r["description"]
        })
    return logs

def save_member_log(log):
    conn = get_connection()
    cursor = get_cursor(conn)
    if DATABASE_URL:
        cursor.execute('''
            INSERT INTO member_logs (id, member_id, type, amount, date, description)
            VALUES (%s, %s, %s, %s, %s, %s)
            ON CONFLICT (id) DO UPDATE SET
                type = EXCLUDED.type,
                amount = EXCLUDED.amount,
                date = EXCLUDED.date,
                description = EXCLUDED.description
        ''', (log["id"], log["member_id"], log["type"], log.get("amount", "0"), log["date"], log.get("description", "")))
    else:
        cursor.execute('''
            INSERT OR REPLACE INTO member_logs (id, member_id, type, amount, date, description)
            VALUES (?, ?, ?, ?, ?, ?)
        ''', (log["id"], log["member_id"], log["type"], log.get("amount", "0"), log["date"], log.get("description", "")))
    conn.commit()
    conn.close()

def delete_member_log(log_id):
    conn = get_connection()
    cursor = get_cursor(conn)
    marker = "%s" if DATABASE_URL else "?"
    cursor.execute(f"DELETE FROM member_logs WHERE id = {marker}", (log_id,))
    conn.commit()
    conn.close()

# --- SITE PHOTOS HELPERS ---

def get_project_photos(project_id):
    conn = get_connection()
    cursor = get_cursor(conn)
    marker = "%s" if DATABASE_URL else "?"
    cursor.execute(f"SELECT * FROM project_photos WHERE project_id = {marker} ORDER BY date_added DESC", (project_id,))
    rows = cursor.fetchall()
    conn.close()
    
    photos = []
    for r in list(rows):
        photos.append({
            "id": r["id"],
            "project_id": r["project_id"],
            "photo_uri": r["photo_uri"],
            "description": r["description"],
            "date_added": r["date_added"]
        })
    return photos

def save_project_photo(photo):
    conn = get_connection()
    cursor = get_cursor(conn)
    if DATABASE_URL:
        cursor.execute('''
            INSERT INTO project_photos (id, project_id, photo_uri, description, date_added)
            VALUES (%s, %s, %s, %s, %s)
            ON CONFLICT (id) DO UPDATE SET
                photo_uri = EXCLUDED.photo_uri,
                description = EXCLUDED.description,
                date_added = EXCLUDED.date_added
        ''', (photo["id"], photo["project_id"], photo["photo_uri"], photo.get("description", ""), photo["date_added"]))
    else:
        cursor.execute('''
            INSERT OR REPLACE INTO project_photos (id, project_id, photo_uri, description, date_added)
            VALUES (?, ?, ?, ?, ?)
        ''', (photo["id"], photo["project_id"], photo["photo_uri"], photo.get("description", ""), photo["date_added"]))
    conn.commit()
    conn.close()

def delete_project_photo(photo_id):
    conn = get_connection()
    cursor = get_cursor(conn)
    marker = "%s" if DATABASE_URL else "?"
    cursor.execute(f"DELETE FROM project_photos WHERE id = {marker}", (photo_id,))
    conn.commit()
    conn.close()

# Initialize DB on import
init_db()
