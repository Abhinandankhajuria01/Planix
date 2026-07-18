import logging
import os
import random
import datetime
import secrets
import time
import re
import json
import urllib.request
import urllib.error
from collections import defaultdict

from dotenv import load_dotenv
load_dotenv()  # loads .env in development; no-op when env vars are already set (e.g. Docker / production)

from fastapi import FastAPI, Header, HTTPException, Request, Depends
from fastapi.responses import JSONResponse, RedirectResponse
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, field_validator
from typing import Optional

from jose import JWTError, jwt
import db.database as db

logger = logging.getLogger(__name__)

app = FastAPI(
    docs_url=None if os.environ.get("APP_ENV") == "production" else "/docs",
    redoc_url=None if os.environ.get("APP_ENV") == "production" else "/redoc",
    openapi_url=None if os.environ.get("APP_ENV") == "production" else "/openapi.json",
)

# CORS configuration
# Restrict origins in production; allow all in development for mobile testing.
ALLOWED_ORIGINS = os.environ.get(
    "ALLOWED_ORIGINS",
    "*" if os.environ.get("APP_ENV") != "production" else ""
).split(",")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in ALLOWED_ORIGINS if o.strip()],
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE"],
    allow_headers=["Authorization", "Content-Type"],
)

# Sliding-window rate limiter (in-memory)
# Keyed by IP+endpoint. Limits auth endpoints to prevent brute-force.
_rate_limit_store: dict[str, list[float]] = defaultdict(list)
RATE_LIMIT_WINDOW = 60  # seconds
AUTH_RATE_LIMIT = 10     # max requests per window on auth endpoints
GLOBAL_RATE_LIMIT = 120  # max requests per window on all other endpoints


def _check_rate_limit(key: str, max_requests: int):
    """Sliding-window rate limiter. Raises 429 if exceeded."""
    now = time.monotonic()
    window_start = now - RATE_LIMIT_WINDOW
    # Prune old entries
    _rate_limit_store[key] = [t for t in _rate_limit_store[key] if t > window_start]
    if len(_rate_limit_store[key]) >= max_requests:
        raise HTTPException(status_code=429, detail="Too many requests. Please try again later.")
    _rate_limit_store[key].append(now)


AUTH_PATHS = {"/login", "/signup", "/auth/send-otp", "/auth/reset-password"}

# Security and HTTPS enforcement

APP_ENV = os.environ.get("APP_ENV", "development")

@app.middleware("http")
async def security_middleware(request: Request, call_next):
    # Rate check
    client_ip = request.client.host if request.client else "unknown"
    path = request.url.path
    if path in AUTH_PATHS:
        _check_rate_limit(f"auth:{client_ip}:{path}", AUTH_RATE_LIMIT)
    else:
        _check_rate_limit(f"global:{client_ip}", GLOBAL_RATE_LIMIT)

    # HTTPS redirect
    if APP_ENV == "production":
        if request.url.scheme == "http":
            https_url = request.url.replace(scheme="https")
            return RedirectResponse(url=str(https_url), status_code=301)

    response = await call_next(request)

    # Security headers
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()"
    response.headers["X-XSS-Protection"] = "1; mode=block"
    response.headers["Cache-Control"] = "no-store"

    if APP_ENV == "production":
        response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"

    return response

# JWT configuration
# Set JWT_SECRET_KEY in the environment for production stability.
# A random key is used as fallback (tokens are invalidated on every restart).
SECRET_KEY = os.environ.get("JWT_SECRET_KEY", secrets.token_hex(32))
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_DAYS = 7

MIN_PASSWORD_LEN = 8
MAX_PASSWORD_LEN = 128


def create_access_token(email: str) -> str:
    expire = datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(days=ACCESS_TOKEN_EXPIRE_DAYS)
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


# Global exception handler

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


# Validation helpers

MAX_STRING_LEN = 1000  # general field limit
MAX_ID_LEN = 100
MAX_EMAIL_LEN = 254
EMAIL_REGEX = re.compile(r"^[^\s@]+@[^\s@]+\.[^\s@]+$")
ALLOWED_OTP_ACTIONS = {"signup", "reset"}
ALLOWED_STATUSES = {"Active", "Planned", "Completed", "Terminated"}
ALLOWED_LOG_TYPES = {"shift", "holiday", "payment"}
ALLOWED_CATEGORIES = {"Material", "Labour", "Other"}


def _validate_str(value: str, field_name: str, max_len: int = MAX_STRING_LEN) -> str:
    """Strip and validate string length."""
    v = value.strip()
    if len(v) > max_len:
        raise HTTPException(status_code=400, detail=f"{field_name} exceeds max length of {max_len} characters.")
    return v


def _validate_email(value: str) -> str:
    v = value.strip().lower()
    if len(v) > MAX_EMAIL_LEN or not EMAIL_REGEX.match(v):
        raise HTTPException(status_code=400, detail="Invalid email address.")
    return v


def _validate_id(value: str) -> str:
    v = value.strip()
    if len(v) > MAX_ID_LEN or not v:
        raise HTTPException(status_code=400, detail="Invalid ID.")
    return v


# Request and response schemas

class LoginRequest(BaseModel):
    email: str
    password: str

    @field_validator('email')
    @classmethod
    def validate_email(cls, v):
        v = v.strip().lower()
        if len(v) > MAX_EMAIL_LEN or not EMAIL_REGEX.match(v):
            raise ValueError('Invalid email address')
        return v

class SignupRequest(BaseModel):
    name: str
    email: str
    password: str
    otp: str

    @field_validator('email')
    @classmethod
    def validate_email(cls, v):
        v = v.strip().lower()
        if len(v) > MAX_EMAIL_LEN or not EMAIL_REGEX.match(v):
            raise ValueError('Invalid email address')
        return v

    @field_validator('name')
    @classmethod
    def validate_name(cls, v):
        if len(v.strip()) > MAX_STRING_LEN or not v.strip():
            raise ValueError('Name is required and must be under 1000 characters')
        return v.strip()

    @field_validator('otp')
    @classmethod
    def validate_otp(cls, v):
        if not v.strip().isdigit() or len(v.strip()) != 6:
            raise ValueError('OTP must be a 6-digit number')
        return v.strip()

class SendOtpRequest(BaseModel):
    email: str
    action: str

    @field_validator('email')
    @classmethod
    def validate_email(cls, v):
        v = v.strip().lower()
        if len(v) > MAX_EMAIL_LEN or not EMAIL_REGEX.match(v):
            raise ValueError('Invalid email address')
        return v

    @field_validator('action')
    @classmethod
    def validate_action(cls, v):
        if v.strip().lower() not in ALLOWED_OTP_ACTIONS:
            raise ValueError(f"Action must be one of: {', '.join(ALLOWED_OTP_ACTIONS)}")
        return v.strip().lower()

class ResetPasswordRequest(BaseModel):
    email: str
    otp: str
    new_password: str

    @field_validator('email')
    @classmethod
    def validate_email(cls, v):
        v = v.strip().lower()
        if len(v) > MAX_EMAIL_LEN or not EMAIL_REGEX.match(v):
            raise ValueError('Invalid email address')
        return v

    @field_validator('otp')
    @classmethod
    def validate_otp(cls, v):
        if not v.strip().isdigit() or len(v.strip()) != 6:
            raise ValueError('OTP must be a 6-digit number')
        return v.strip()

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

    @field_validator('id', 'project_id')
    @classmethod
    def validate_ids(cls, v):
        if len(v.strip()) > MAX_ID_LEN:
            raise ValueError('ID too long')
        return v.strip()

    @field_validator('desc', 'date', 'time')
    @classmethod
    def validate_strings(cls, v):
        if len(v) > MAX_STRING_LEN:
            raise ValueError('Field too long')
        return v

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

    @field_validator('id')
    @classmethod
    def validate_id(cls, v):
        if len(v.strip()) > MAX_ID_LEN:
            raise ValueError('ID too long')
        return v.strip()

    @field_validator('title')
    @classmethod
    def validate_title(cls, v):
        if not v.strip() or len(v.strip()) > MAX_STRING_LEN:
            raise ValueError('Title is required and must be under 1000 characters')
        return v.strip()

    @field_validator('status')
    @classmethod
    def validate_status(cls, v):
        if v.strip() and v.strip() not in ALLOWED_STATUSES:
            raise ValueError(f"Status must be one of: {', '.join(ALLOWED_STATUSES)}")
        return v.strip()

    @field_validator('description', 'location', 'start_date', 'deadline',
                     'client_name', 'client_contact', 'budget', 'spent', 'team')
    @classmethod
    def validate_strings(cls, v):
        if len(v) > MAX_STRING_LEN:
            raise ValueError('Field too long')
        return v

class ProjectMemberRequest(BaseModel):
    id: str
    project_id: str
    name: str
    role: str = ""
    contact_info: str = ""
    total_shifts: str = "0"
    shift_rate: str = "0"

    @field_validator('id', 'project_id')
    @classmethod
    def validate_ids(cls, v):
        if len(v.strip()) > MAX_ID_LEN:
            raise ValueError('ID too long')
        return v.strip()

    @field_validator('name', 'role', 'contact_info', 'total_shifts', 'shift_rate')
    @classmethod
    def validate_strings(cls, v):
        if len(v) > MAX_STRING_LEN:
            raise ValueError('Field too long')
        return v

class MemberStatsRequest(BaseModel):
    member_id: str
    shifts_done: int
    holidays: int
    money_paid: int

    @field_validator('member_id')
    @classmethod
    def validate_id(cls, v):
        if len(v.strip()) > MAX_ID_LEN:
            raise ValueError('ID too long')
        return v.strip()

    @field_validator('shifts_done', 'holidays', 'money_paid')
    @classmethod
    def validate_numbers(cls, v):
        if v < 0 or v > 10_000_000:
            raise ValueError('Value out of acceptable range')
        return v

class UpdateNameRequest(BaseModel):
    name: str

    @field_validator('name')
    @classmethod
    def validate_name(cls, v):
        if not v.strip() or len(v.strip()) > MAX_STRING_LEN:
            raise ValueError('Name is required and must be under 1000 characters')
        return v.strip()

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

    @field_validator('id', 'project_id')
    @classmethod
    def validate_ids(cls, v):
        if len(v.strip()) > MAX_ID_LEN:
            raise ValueError('ID too long')
        return v.strip()

    @field_validator('category')
    @classmethod
    def validate_category(cls, v):
        if v.strip() not in ALLOWED_CATEGORIES:
            raise ValueError(f"Category must be one of: {', '.join(ALLOWED_CATEGORIES)}")
        return v.strip()

    @field_validator('amount', 'date')
    @classmethod
    def validate_strings(cls, v):
        if len(v) > MAX_STRING_LEN:
            raise ValueError('Field too long')
        return v

    @field_validator('description')
    @classmethod
    def validate_description(cls, v):
        if v and len(v) > MAX_STRING_LEN:
            raise ValueError('Description too long')
        return v or ""

class MemberLogRequest(BaseModel):
    id: str
    member_id: str
    type: str  # 'shift', 'holiday', 'payment'
    amount: Optional[str] = "0"
    date: str
    description: Optional[str] = ""

    @field_validator('id', 'member_id')
    @classmethod
    def validate_ids(cls, v):
        if len(v.strip()) > MAX_ID_LEN:
            raise ValueError('ID too long')
        return v.strip()

    @field_validator('type')
    @classmethod
    def validate_type(cls, v):
        if v.strip() not in ALLOWED_LOG_TYPES:
            raise ValueError(f"Log type must be one of: {', '.join(ALLOWED_LOG_TYPES)}")
        return v.strip()

    @field_validator('date')
    @classmethod
    def validate_date(cls, v):
        if len(v) > MAX_STRING_LEN:
            raise ValueError('Date too long')
        return v

    @field_validator('amount', 'description')
    @classmethod
    def validate_optional_strings(cls, v):
        if v and len(v) > MAX_STRING_LEN:
            raise ValueError('Field too long')
        return v or ""

class ProjectPhotoRequest(BaseModel):
    id: str
    project_id: str
    photo_uri: str
    description: Optional[str] = ""
    date_added: str

    @field_validator('id', 'project_id')
    @classmethod
    def validate_ids(cls, v):
        if len(v.strip()) > MAX_ID_LEN:
            raise ValueError('ID too long')
        return v.strip()

    @field_validator('photo_uri')
    @classmethod
    def validate_uri(cls, v):
        if len(v) > 2048:
            raise ValueError('URI too long')
        return v

    @field_validator('description')
    @classmethod
    def validate_description(cls, v):
        if v and len(v) > MAX_STRING_LEN:
            raise ValueError('Description too long')
        return v or ""

    @field_validator('date_added')
    @classmethod
    def validate_date(cls, v):
        if len(v) > MAX_STRING_LEN:
            raise ValueError('Date too long')
        return v


class EstimationGenerateRequest(BaseModel):
    project_type: str
    plot_size: float
    built_up_area: float
    number_of_floors: int
    location: str
    material_preference: str
    additional_notes: Optional[str] = ""

    @field_validator('plot_size', 'built_up_area')
    @classmethod
    def validate_pos_float(cls, v):
        if v <= 0:
            raise ValueError('Area must be greater than zero')
        return v

    @field_validator('number_of_floors')
    @classmethod
    def validate_floors(cls, v):
        if v < 1:
            raise ValueError('Number of floors must be at least 1')
        return v

    @field_validator('project_type', 'location', 'material_preference')
    @classmethod
    def validate_req_strings(cls, v):
        if not v or not v.strip():
            raise ValueError('Field is required')
        if len(v) > MAX_STRING_LEN:
            raise ValueError('Field too long')
        return v.strip()


class EstimationSaveRequest(BaseModel):
    id: str
    project_type: str
    plot_size: float
    built_up_area: float
    number_of_floors: int
    location: str
    material_preference: str
    additional_notes: Optional[str] = ""
    estimation_json: str
    created_at: str

    @field_validator('id')
    @classmethod
    def validate_id(cls, v):
        if len(v.strip()) > MAX_ID_LEN:
            raise ValueError('ID too long')
        return v.strip()


# Authentication routes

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
    otp_code = f"{secrets.randbelow(900000) + 100000}"
    expires_at = (datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(minutes=10)).isoformat()
    db.store_otp(clean_email, req.action, otp_code, expires_at)
    logger.info("Generated %s OTP for %s", req.action, clean_email)
    if APP_ENV != "production":
        print(f"[{req.action.upper()} OTP] {clean_email} -> {otp_code}")
    return {"success": True, "message": "OTP sent to email"}

@app.post("/signup")
def signup(req: SignupRequest):
    clean_email = req.email.strip().lower()
    validate_password(req.password.strip())
    if not db.verify_otp(clean_email, "signup", req.otp, datetime.datetime.now(datetime.timezone.utc).isoformat()):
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
    if not db.verify_otp(clean_email, "reset", req.otp, datetime.datetime.now(datetime.timezone.utc).isoformat()):
        raise HTTPException(status_code=400, detail="Invalid or expired OTP")
    success, msg = db.reset_user_password(clean_email, req.new_password.strip())
    if success:
        return {"success": True, "message": msg}
    raise HTTPException(status_code=400, detail=msg)


# User profile routes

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


# Task routes

@app.get("/tasks")
def get_tasks(user_email: str = Depends(get_current_user)):
    return db.get_all_tasks(user_email)

@app.post("/tasks")
def save_task(task: TaskRequest, user_email: str = Depends(get_current_user)):
    db.save_task(task.model_dump(), user_email)
    return {"success": True}

@app.delete("/tasks/{task_id}")
def delete_task(task_id: str, user_email: str = Depends(get_current_user)):
    db.delete_task(task_id, user_email)
    return {"success": True}


# Project routes

@app.get("/projects")
def get_projects(user_email: str = Depends(get_current_user)):
    return db.get_all_projects(user_email)

@app.post("/projects")
def save_project(proj: ProjectRequest, user_email: str = Depends(get_current_user)):
    db.save_project(proj.model_dump(), user_email)
    return {"success": True}

@app.put("/projects/{proj_id}")
def update_project(proj_id: str, proj: ProjectRequest, user_email: str = Depends(get_current_user)):
    """Dedicated PUT endpoint for updates — mobile client now uses this (fixes issue #9)."""
    data = proj.model_dump()
    data["id"] = proj_id  # URL id is authoritative
    db.save_project(data, user_email)
    return {"success": True}

@app.delete("/projects/{proj_id}")
def delete_project(proj_id: str, user_email: str = Depends(get_current_user)):
    db.delete_project(proj_id, user_email)
    return {"success": True}


def call_gemini_project_insights(proj: dict, total_tasks: int, completed_tasks: int, total_members: int) -> dict:
    api_key = os.environ.get("GEMINI_API_KEY")
    if not api_key:
        raise HTTPException(status_code=500, detail="GEMINI_API_KEY environment variable is not configured on the server.")

    prompt = f"""You are an expert construction project AI advisor for Planix.
Analyze the following ongoing project and provide actionable builder insights, health assessment, cost analysis, and insider tips:
- Project Title: {proj.get('title')}
- Status: {proj.get('status')}
- Location: {proj.get('location')}
- Start Date: {proj.get('start_date')}
- Deadline: {proj.get('deadline')}
- Total Budget: {proj.get('budget')}
- Amount Spent So Far: {proj.get('spent')} (Material: {proj.get('material_cost')}, Labour: {proj.get('labour_cost')}, Other: {proj.get('other_expenses')})
- Tasks Progress: {completed_tasks} completed out of {total_tasks} total tasks
- Workforce/Team Size: {total_members} members assigned

Return a structured JSON response only — no prose, no markdown, just JSON — with this exact shape:
{{
  "health_score": <number between 0 and 100 representing overall project health>,
  "status_summary": "<string e.g. 'On Track', 'Budget At Risk', 'Schedule Delayed', 'Excellent Progress'>",
  "financial_analysis": {{
    "status": "<string e.g. 'Within Budget', 'Over Budget Danger', 'Healthy Spending'>",
    "projected_final_cost": "<string e.g. estimated completion amount>",
    "commentary": "<string 2-3 sentences analyzing material vs labour spending and budget balance>"
  }},
  "schedule_analysis": {{
    "status": "<string e.g. 'On Schedule', 'Slightly Behind', 'Fast Paced'>",
    "completion_percentage": <number 0 to 100>,
    "commentary": "<string 1-2 sentences on task execution rate vs deadline>"
  }},
  "insider_tips": [
    {{
      "category": "<string e.g. 'Material Procurement', 'Workforce Optimization', 'Cost Saving', 'Risk Mitigation'>",
      "title": "<string short catchy title>",
      "tip": "<string detailed insider advice specific to this project's location and numbers>"
    }},
    {{
      "category": "<string e.g. 'Material Procurement', 'Workforce Optimization', 'Cost Saving', 'Risk Mitigation'>",
      "title": "<string short catchy title>",
      "tip": "<string detailed insider advice specific to this project's location and numbers>"
    }},
    {{
      "category": "<string e.g. 'Material Procurement', 'Workforce Optimization', 'Cost Saving', 'Risk Mitigation'>",
      "title": "<string short catchy title>",
      "tip": "<string detailed insider advice specific to this project's location and numbers>"
    }}
  ],
  "action_items": [
    "<string urgent actionable checklist item 1>",
    "<string urgent actionable checklist item 2>"
  ]
}}
Ensure all financial projections and insider tips are highly relevant to construction builders in {proj.get('location')}.
"""

    headers = {"Content-Type": "application/json"}
    payload = {
        "contents": [{"parts": [{"text": prompt}]}],
        "generationConfig": {
            "responseMimeType": "application/json",
            "temperature": 0.2
        }
    }
    
    def attempt_call(url_str: str):
        req_obj = urllib.request.Request(url_str, data=json.dumps(payload).encode("utf-8"), headers=headers, method="POST")
        with urllib.request.urlopen(req_obj, timeout=30) as response:
            res_data = json.loads(response.read().decode("utf-8"))
            candidates = res_data.get("candidates", [])
            if not candidates:
                raise ValueError("No response candidates from Gemini API")
            raw_text = candidates[0].get("content", {}).get("parts", [{}])[0].get("text", "")
            clean_text = raw_text.strip()
            if clean_text.startswith("```json"):
                clean_text = clean_text[7:]
            if clean_text.startswith("```"):
                clean_text = clean_text[3:]
            if clean_text.endswith("```"):
                clean_text = clean_text[:-3]
            clean_text = clean_text.strip()
            
            parsed_json = json.loads(clean_text)
            required_keys = [
                "health_score", "status_summary", "financial_analysis",
                "schedule_analysis", "insider_tips", "action_items"
            ]
            for key in required_keys:
                if key not in parsed_json:
                    raise ValueError(f"Missing key in JSON: {key}")
            return parsed_json

    models_to_try = ["gemini-2.5-flash", "gemini-1.5-flash"]
    for attempt in range(2):
        model_name = models_to_try[attempt if attempt < len(models_to_try) else 0]
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{model_name}:generateContent?key={api_key}"
        try:
            return attempt_call(url)
        except (urllib.error.HTTPError, urllib.error.URLError, ValueError, KeyError, json.JSONDecodeError) as e:
            logger.warning(f"Gemini AI Insights attempt {attempt + 1} ({model_name}) failed: {e}")
            if attempt == 1:
                raise HTTPException(status_code=500, detail="AI Insights generation failed, please try again")
            time.sleep(1)


@app.get("/projects/{proj_id}/ai-insights")
def get_project_ai_insights(proj_id: str, user_email: str = Depends(get_current_user)):
    all_projs = db.get_all_projects(user_email)
    proj = next((p for p in all_projs if str(p["id"]) == str(proj_id)), None)
    if not proj:
        raise HTTPException(status_code=404, detail="Project not found")
        
    all_tasks = db.get_all_tasks(user_email)
    proj_tasks = [t for t in all_tasks if str(t.get("project_id")) == str(proj_id) or t.get("project_id") == proj.get("title")]
    total_tasks = len(proj_tasks)
    completed_tasks = sum(1 for t in proj_tasks if t.get("completed"))
    
    members = db.get_project_members(proj_id, user_email)
    total_members = len(members) if members else 0
    
    return call_gemini_project_insights(proj, total_tasks, completed_tasks, total_members)



# Project member routes

@app.get("/all_members")
def get_all_members(user_email: str = Depends(get_current_user)):
    return db.get_all_project_members(user_email)

@app.get("/project_members/{project_id}")
def get_project_members(project_id: str, user_email: str = Depends(get_current_user)):
    return db.get_project_members(project_id, user_email)

@app.post("/project_members")
def save_project_member(member: ProjectMemberRequest, user_email: str = Depends(get_current_user)):
    db.save_project_member(member.model_dump(), user_email)
    return {"success": True}

@app.post("/project_members/stats")
def update_member_stats(stats: MemberStatsRequest, user_email: str = Depends(get_current_user)):
    db.update_member_stats(stats.member_id, stats.shifts_done, stats.holidays, stats.money_paid, user_email)
    return {"success": True}

@app.delete("/project_members/{member_id}")
def delete_project_member(member_id: str, user_email: str = Depends(get_current_user)):
    db.delete_project_member(member_id, user_email)
    return {"success": True}


# Project payment routes

@app.get("/projects/{project_id}/payments")
def get_project_payments(project_id: str, user_email: str = Depends(get_current_user)):
    return db.get_project_payments(project_id, user_email)

@app.post("/projects/{project_id}/payments")
def save_project_payment(project_id: str, payment: ProjectPaymentRequest, user_email: str = Depends(get_current_user)):
    db.save_project_payment(payment.model_dump(), user_email)
    return {"success": True}

@app.delete("/projects/payments/{payment_id}")
def delete_project_payment(payment_id: str, user_email: str = Depends(get_current_user)):
    db.delete_project_payment(payment_id, user_email)
    return {"success": True}


# Member log routes

@app.get("/members/{member_id}/logs")
def get_member_logs(member_id: str, user_email: str = Depends(get_current_user)):
    return db.get_member_logs(member_id, user_email)

@app.post("/members/{member_id}/logs")
def save_member_log(member_id: str, log: MemberLogRequest, user_email: str = Depends(get_current_user)):
    db.save_member_log(log.model_dump(), user_email)
    return {"success": True}

@app.delete("/members/logs/{log_id}")
def delete_member_log(log_id: str, user_email: str = Depends(get_current_user)):
    db.delete_member_log(log_id, user_email)
    return {"success": True}


# Site photo routes

@app.get("/projects/{project_id}/photos")
def get_project_photos(project_id: str, user_email: str = Depends(get_current_user)):
    return db.get_project_photos(project_id, user_email)

@app.post("/projects/{project_id}/photos")
def save_project_photo(project_id: str, photo: ProjectPhotoRequest, user_email: str = Depends(get_current_user)):
    db.save_project_photo(photo.model_dump(), user_email)
    return {"success": True}

@app.delete("/projects/photos/{photo_id}")
def delete_project_photo(photo_id: str, user_email: str = Depends(get_current_user)):
    db.delete_project_photo(photo_id, user_email)
    return {"success": True}


# AI estimation routes

def call_gemini_estimation(req: EstimationGenerateRequest) -> dict:
    api_key = os.environ.get("GEMINI_API_KEY")
    if not api_key:
        raise HTTPException(status_code=500, detail="GEMINI_API_KEY environment variable is not configured on the server.")

    prompt = f"""You are an expert construction project estimator for Planix.
Please generate a detailed construction cost and resource estimate based on the following project specifications:
- Project Type: {req.project_type}
- Plot Size: {req.plot_size} sq. ft.
- Built-up Area: {req.built_up_area} sq. ft.
- Number of Floors: {req.number_of_floors}
- Location: {req.location} (Use regional cost context and local pricing for this location)
- Material Preference: {req.material_preference}
- Additional Notes: {req.additional_notes or 'None'}

Return a structured JSON response only — no prose, no markdown, just JSON — with this exact shape:
{{
  "estimated_cost_range": {{ "min": <number>, "max": <number>, "currency": "<string ISO currency code e.g. USD, INR, EUR, GBP matching {req.location}>" }},
  "cost_breakdown": [
    {{ "category": "<string e.g. Foundation & Structure, Brickwork & Plastering, Electrical & Plumbing, Flooring & Painting, Contingency>", "estimated_amount": <number> }}
  ],
  "materials_required": [
    {{ "material": "<string e.g. Cement, Steel, Bricks/Blocks, Sand, Aggregates>", "estimated_quantity": "<string with unit>", "notes": "<string>" }}
  ],
  "workforce_estimate": {{
    "skilled_workers": <number>,
    "unskilled_workers": <number>,
    "estimated_duration_days": <number>
  }},
  "project_duration_estimate": {{ "min_days": <number>, "max_days": <number> }},
  "budget_recommendations": [
    "<string recommendation 1>",
    "<string recommendation 2>",
    "<string recommendation 3>"
  ],
  "disclaimer": "This is an AI-generated estimate for early planning purposes only. Actual costs may vary based on site conditions, market rates, and detailed engineering assessment."
}}
Ensure all numeric figures are realistic based on standard construction rates in {req.location}. The disclaimer text must match exactly.
"""

    headers = {"Content-Type": "application/json"}
    payload = {
        "contents": [{"parts": [{"text": prompt}]}],
        "generationConfig": {
            "responseMimeType": "application/json",
            "temperature": 0.2
        }
    }
    
    def attempt_call(url_str: str):
        req_obj = urllib.request.Request(url_str, data=json.dumps(payload).encode("utf-8"), headers=headers, method="POST")
        with urllib.request.urlopen(req_obj, timeout=30) as response:
            res_data = json.loads(response.read().decode("utf-8"))
            candidates = res_data.get("candidates", [])
            if not candidates:
                raise ValueError("No response candidates from Gemini API")
            raw_text = candidates[0].get("content", {}).get("parts", [{}])[0].get("text", "")
            clean_text = raw_text.strip()
            if clean_text.startswith("```json"):
                clean_text = clean_text[7:]
            if clean_text.startswith("```"):
                clean_text = clean_text[3:]
            if clean_text.endswith("```"):
                clean_text = clean_text[:-3]
            clean_text = clean_text.strip()
            
            parsed_json = json.loads(clean_text)
            required_keys = [
                "estimated_cost_range", "cost_breakdown", "materials_required",
                "workforce_estimate", "project_duration_estimate",
                "budget_recommendations", "disclaimer"
            ]
            for key in required_keys:
                if key not in parsed_json:
                    raise ValueError(f"Missing key in JSON: {key}")
            return parsed_json

    models_to_try = ["gemini-2.5-flash", "gemini-1.5-flash"]
    for attempt in range(2):
        model_name = models_to_try[attempt if attempt < len(models_to_try) else 0]
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{model_name}:generateContent?key={api_key}"
        try:
            return attempt_call(url)
        except (urllib.error.HTTPError, urllib.error.URLError, ValueError, KeyError, json.JSONDecodeError) as e:
            logger.warning(f"Gemini API attempt {attempt + 1} ({model_name}) failed: {e}")
            if attempt == 1:
                raise HTTPException(status_code=500, detail="Estimate generation failed, please try again")
            time.sleep(1)


@app.post("/estimations/generate")
def generate_estimation(req: EstimationGenerateRequest, user_email: str = Depends(get_current_user)):
    return call_gemini_estimation(req)

@app.get("/estimations")
def get_estimations(user_email: str = Depends(get_current_user)):
    return db.get_all_estimations(user_email)

@app.post("/estimations")
def save_estimation_endpoint(req: EstimationSaveRequest, user_email: str = Depends(get_current_user)):
    db.save_estimation(req.model_dump(), user_email)
    return {"success": True}

@app.delete("/estimations/{est_id}")
def delete_estimation_endpoint(est_id: str, user_email: str = Depends(get_current_user)):
    db.delete_estimation(est_id, user_email)
    return {"success": True}

