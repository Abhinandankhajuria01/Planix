import logging
import os
import random
import datetime
import secrets

from dotenv import load_dotenv
load_dotenv()  # loads .env in development; no-op when env vars are already set (e.g. Docker / production)

from fastapi import FastAPI, Header, HTTPException, Request, Depends
from fastapi.responses import JSONResponse, RedirectResponse
from pydantic import BaseModel
from typing import Optional

from jose import JWTError, jwt
import db.database as db

logger = logging.getLogger(__name__)

app = FastAPI()

# --- HTTPS ENFORCEMENT (production only) ---
# Set APP_ENV=production in your deployment environment.
# In production, any plain HTTP request is redirected to HTTPS and
# an HSTS header is added so browsers only connect over TLS in future.

APP_ENV = os.environ.get("APP_ENV", "development")

@app.middleware("http")
async def https_redirect(request: Request, call_next):
    if APP_ENV == "production":
        if request.url.scheme == "http":
            https_url = request.url.replace(scheme="https")
            return RedirectResponse(url=str(https_url), status_code=301)
        response = await call_next(request)
        response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"
        return response
    return await call_next(request)

# --- JWT CONFIGURATION ---
# Set JWT_SECRET_KEY in the environment for production stability.
# A random key is used as fallback (tokens are invalidated on every restart).
SECRET_KEY = os.environ.get("JWT_SECRET_KEY", secrets.token_hex(32))
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_DAYS = 7

MIN_PASSWORD_LEN = 8
MAX_PASSWORD_LEN = 128


def create_access_token(email: str) -> str:
    expire = datetime.datetime.utcnow() + datetime.timedelta(days=ACCESS_TOKEN_EXPIRE_DAYS)
    return jwt.encode({"sub": email, "exp": expire}, SECRET_KEY, algorithm=ALGORITHM)


def get_current_user(authorization: str = Header(...)) -> str:
    """FastAPI dependency that validates the Bearer JWT and returns the user's email.
    Replaces the insecure 'user-email' header approach (fixes issues #1, #2, #3)."""
    credentials_exception = HTTPException(
        status_code=401,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    if not authorization or not authorization.startswith("Bearer "):
        raise credentials_exception
    token = authorization[7:]
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        email: str = payload.get("sub")
        if not email:
            raise credentials_exception
        return email
    except JWTError:
        raise credentials_exception


def validate_password(password: str):
    """Enforce password length limits on both ends (fixes issue #15)."""
    if len(password) < MIN_PASSWORD_LEN:
        raise HTTPException(
            status_code=400,
            detail=f"Password must be at least {MIN_PASSWORD_LEN} characters."
        )
    if len(password) > MAX_PASSWORD_LEN:
        raise HTTPException(
            status_code=400,
            detail=f"Password must be at most {MAX_PASSWORD_LEN} characters."
        )


# --- GLOBAL EXCEPTION HANDLER ---

@app.exception_handler(Exception)
def global_exception_handler(request: Request, exc: Exception):
    """Log full details server-side; return only a generic message to clients
    to avoid leaking internals (fixes issue #13)."""
    exc_str = str(exc)
    logger.error(
        "Unhandled exception on %s %s: %s",
        request.method, request.url, exc_str, exc_info=True
    )
    if "foreign key" in exc_str.lower() or "violates foreign key" in exc_str.lower() or "integrity" in exc_str.lower():
        return JSONResponse(
            status_code=400,
            content={"detail": "Database integrity error. Check that all referenced records exist."}
        )
    return JSONResponse(
        status_code=500,
        content={"detail": "An unexpected error occurred. Please try again."}
    )


# --- REQUEST MODELS ---

class LoginRequest(BaseModel):
    email: str
    password: str

class SignupRequest(BaseModel):
    name: str
    email: str
    password: str
    otp: str

class SendOtpRequest(BaseModel):
    email: str
    action: str

class ResetPasswordRequest(BaseModel):
    email: str
    otp: str
    new_password: str

class TaskRequest(BaseModel):
    id: str
    project_id: str = "global"
    desc: str
    date: str
    has_time: bool
    time: str = ""
    completed: bool
    notified: bool
    priority: bool

class ProjectRequest(BaseModel):
    id: str
    title: str
    description: str = ""
    status: str = "Active"
    location: str = ""
    start_date: str = ""
    deadline: str = ""
    client_name: str = ""
    client_contact: str = ""
    budget: str = "0"
    spent: str = "0"
    team: str = ""

class ProjectMemberRequest(BaseModel):
    id: str
    project_id: str
    name: str
    role: str = ""
    contact_info: str = ""
    total_shifts: str = "0"
    shift_rate: str = "0"

class MemberStatsRequest(BaseModel):
    member_id: str
    shifts_done: int
    holidays: int
    money_paid: int

class UpdateNameRequest(BaseModel):
    name: str

class UpdatePasswordRequest(BaseModel):
    old_password: str
    new_password: str

class ProjectPaymentRequest(BaseModel):
    id: str
    project_id: str
    amount: str
    category: str
    description: Optional[str] = ""
    date: str

class MemberLogRequest(BaseModel):
    id: str
    member_id: str
    type: str  # 'shift', 'holiday', 'payment'
    amount: Optional[str] = "0"
    date: str
    description: Optional[str] = ""

class ProjectPhotoRequest(BaseModel):
    id: str
    project_id: str
    photo_uri: str
    description: Optional[str] = ""
    date_added: str


# --- AUTH ENDPOINTS ---

@app.post("/login")
def login(req: LoginRequest):
    user_info = db.verify_user(req.email.strip().lower(), req.password.strip())
    if user_info:
        token = create_access_token(req.email.strip().lower())
        return {"success": True, "token": token, "name": user_info["name"]}
    raise HTTPException(status_code=401, detail="Invalid credentials")

@app.post("/auth/send-otp")
def send_otp(req: SendOtpRequest):
    clean_email = req.email.strip().lower()
    otp_code = f"{random.randint(100000, 999999)}"
    expires_at = (datetime.datetime.now() + datetime.timedelta(minutes=10)).isoformat()
    db.store_otp(clean_email, req.action, otp_code, expires_at)
    # TODO: Replace print with a real email delivery service (e.g. SendGrid, SES)
    logger.info("[%s OTP] Sending to %s", req.action.upper(), clean_email)
    print(f"\n[{req.action.upper()} OTP] Email sent to {clean_email} -> Code: {otp_code}\n")
    return {"success": True, "message": "OTP sent to email"}

@app.post("/signup")
def signup(req: SignupRequest):
    clean_email = req.email.strip().lower()
    validate_password(req.password.strip())
    if not db.verify_otp(clean_email, "signup", req.otp, datetime.datetime.now().isoformat()):
        raise HTTPException(status_code=400, detail="Invalid or expired OTP")
    success, result = db.create_user(clean_email, req.name.strip(), req.password.strip())
    if success:
        token = create_access_token(clean_email)
        return {"success": True, "token": token, "name": result["name"]}
    raise HTTPException(status_code=400, detail=result)

@app.post("/auth/reset-password")
def reset_password(req: ResetPasswordRequest):
    clean_email = req.email.strip().lower()
    validate_password(req.new_password.strip())
    if not db.verify_otp(clean_email, "reset", req.otp, datetime.datetime.now().isoformat()):
        raise HTTPException(status_code=400, detail="Invalid or expired OTP")
    success, msg = db.reset_user_password(clean_email, req.new_password.strip())
    if success:
        return {"success": True, "message": msg}
    raise HTTPException(status_code=400, detail=msg)


# --- USER PROFILE ENDPOINTS ---

@app.put("/user/profile")
def update_profile(req: UpdateNameRequest, user_email: str = Depends(get_current_user)):
    db.update_user_name(user_email, req.name.strip())
    return {"success": True}

@app.put("/user/password")
def update_password(req: UpdatePasswordRequest, user_email: str = Depends(get_current_user)):
    validate_password(req.new_password)
    success, msg = db.update_user_password(user_email, req.old_password, req.new_password)
    if success:
        return {"success": True}
    raise HTTPException(status_code=400, detail=msg)


# --- TASKS ENDPOINTS ---

@app.get("/tasks")
def get_tasks(user_email: str = Depends(get_current_user)):
    return db.get_all_tasks(user_email)

@app.post("/tasks")
def save_task(task: TaskRequest, user_email: str = Depends(get_current_user)):
    db.save_task(task.dict(), user_email)
    return {"success": True}

@app.delete("/tasks/{task_id}")
def delete_task(task_id: str, user_email: str = Depends(get_current_user)):
    db.delete_task(task_id, user_email)
    return {"success": True}


# --- PROJECTS ENDPOINTS ---

@app.get("/projects")
def get_projects(user_email: str = Depends(get_current_user)):
    return db.get_all_projects(user_email)

@app.post("/projects")
def save_project(proj: ProjectRequest, user_email: str = Depends(get_current_user)):
    db.save_project(proj.dict(), user_email)
    return {"success": True}

@app.put("/projects/{proj_id}")
def update_project(proj_id: str, proj: ProjectRequest, user_email: str = Depends(get_current_user)):
    """Dedicated PUT endpoint for updates — mobile client now uses this (fixes issue #9)."""
    data = proj.dict()
    data["id"] = proj_id  # URL id is authoritative
    db.save_project(data, user_email)
    return {"success": True}

@app.delete("/projects/{proj_id}")
def delete_project(proj_id: str, user_email: str = Depends(get_current_user)):
    db.delete_project(proj_id, user_email)
    return {"success": True}


# --- PROJECT MEMBERS ENDPOINTS ---

@app.get("/project_members/{project_id}")
def get_project_members(project_id: str, user_email: str = Depends(get_current_user)):
    return db.get_project_members(project_id, user_email)

@app.post("/project_members")
def save_project_member(member: ProjectMemberRequest, user_email: str = Depends(get_current_user)):
    db.save_project_member(member.dict(), user_email)
    return {"success": True}

@app.post("/project_members/stats")
def update_member_stats(stats: MemberStatsRequest, user_email: str = Depends(get_current_user)):
    db.update_member_stats(stats.member_id, stats.shifts_done, stats.holidays, stats.money_paid, user_email)
    return {"success": True}

@app.delete("/project_members/{member_id}")
def delete_project_member(member_id: str, user_email: str = Depends(get_current_user)):
    db.delete_project_member(member_id, user_email)
    return {"success": True}


# --- PROJECT PAYMENTS ENDPOINTS ---

@app.get("/projects/{project_id}/payments")
def get_project_payments(project_id: str, user_email: str = Depends(get_current_user)):
    return db.get_project_payments(project_id, user_email)

@app.post("/projects/{project_id}/payments")
def save_project_payment(project_id: str, payment: ProjectPaymentRequest, user_email: str = Depends(get_current_user)):
    db.save_project_payment(payment.dict(), user_email)
    return {"success": True}

@app.delete("/projects/payments/{payment_id}")
def delete_project_payment(payment_id: str, user_email: str = Depends(get_current_user)):
    db.delete_project_payment(payment_id, user_email)
    return {"success": True}


# --- MEMBER LOGS ENDPOINTS ---

@app.get("/members/{member_id}/logs")
def get_member_logs(member_id: str, user_email: str = Depends(get_current_user)):
    return db.get_member_logs(member_id, user_email)

@app.post("/members/{member_id}/logs")
def save_member_log(member_id: str, log: MemberLogRequest, user_email: str = Depends(get_current_user)):
    db.save_member_log(log.dict(), user_email)
    return {"success": True}

@app.delete("/members/logs/{log_id}")
def delete_member_log(log_id: str, user_email: str = Depends(get_current_user)):
    db.delete_member_log(log_id, user_email)
    return {"success": True}


# --- SITE PHOTOS ENDPOINTS ---

@app.get("/projects/{project_id}/photos")
def get_project_photos(project_id: str, user_email: str = Depends(get_current_user)):
    return db.get_project_photos(project_id, user_email)

@app.post("/projects/{project_id}/photos")
def save_project_photo(project_id: str, photo: ProjectPhotoRequest, user_email: str = Depends(get_current_user)):
    db.save_project_photo(photo.dict(), user_email)
    return {"success": True}

@app.delete("/projects/photos/{photo_id}")
def delete_project_photo(photo_id: str, user_email: str = Depends(get_current_user)):
    db.delete_project_photo(photo_id, user_email)
    return {"success": True}
