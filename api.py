from fastapi import FastAPI, Header, HTTPException
from pydantic import BaseModel
import db.database as db
from typing import Optional, List, Dict, Any

app = FastAPI()

class LoginRequest(BaseModel):
    email: str
    password: str

class SignupRequest(BaseModel):
    name: str
    email: str
    password: str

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

@app.post("/login")
def login(req: LoginRequest):
    user_info = db.verify_user(req.email.strip().lower(), req.password.strip())
    if user_info:
        return {"success": True, "token": req.email.strip().lower(), "name": user_info["name"]}
    raise HTTPException(status_code=401, detail="Invalid credentials")

@app.post("/signup")
def signup(req: SignupRequest):
    success, result = db.create_user(req.email.strip().lower(), req.name.strip(), req.password.strip())
    if success:
        return {"success": True, "token": req.email.strip().lower(), "name": result["name"]}
    raise HTTPException(status_code=400, detail=result)

class UpdateNameRequest(BaseModel):
    name: str

class UpdatePasswordRequest(BaseModel):
    old_password: str
    new_password: str

@app.put("/user/profile")
def update_profile(req: UpdateNameRequest, user_email: str = Header(...)):
    db.CURRENT_USER_EMAIL = user_email
    db.update_user_name(user_email, req.name.strip())
    return {"success": True}

@app.put("/user/password")
def update_password(req: UpdatePasswordRequest, user_email: str = Header(...)):
    db.CURRENT_USER_EMAIL = user_email
    success, msg = db.update_user_password(user_email, req.old_password, req.new_password)
    if success:
        return {"success": True}
    raise HTTPException(status_code=400, detail=msg)

@app.get("/tasks")
def get_tasks(user_email: str = Header(...)):
    db.CURRENT_USER_EMAIL = user_email
    return db.get_all_tasks()

@app.post("/tasks")
def save_task(task: TaskRequest, user_email: str = Header(...)):
    db.CURRENT_USER_EMAIL = user_email
    db.save_task(task.dict())
    return {"success": True}

@app.delete("/tasks/{task_id}")
def delete_task(task_id: str, user_email: str = Header(...)):
    db.CURRENT_USER_EMAIL = user_email
    db.delete_task(task_id)
    return {"success": True}

@app.get("/projects")
def get_projects(user_email: str = Header(...)):
    db.CURRENT_USER_EMAIL = user_email
    return db.get_all_projects()

@app.post("/projects")
def save_project(proj: ProjectRequest, user_email: str = Header(...)):
    db.CURRENT_USER_EMAIL = user_email
    db.save_project(proj.dict())
    return {"success": True}

@app.delete("/projects/{proj_id}")
def delete_project(proj_id: str, user_email: str = Header(...)):
    db.CURRENT_USER_EMAIL = user_email
    db.delete_project(proj_id)
    return {"success": True}

@app.get("/project_members/{project_id}")
def get_project_members(project_id: str, user_email: str = Header(...)):
    db.CURRENT_USER_EMAIL = user_email
    return db.get_project_members(project_id)

@app.post("/project_members")
def save_project_member(member: ProjectMemberRequest, user_email: str = Header(...)):
    db.CURRENT_USER_EMAIL = user_email
    db.save_project_member(member.dict())
    return {"success": True}

@app.post("/project_members/stats")
def update_member_stats(stats: MemberStatsRequest, user_email: str = Header(...)):
    db.CURRENT_USER_EMAIL = user_email
    db.update_member_stats(stats.member_id, stats.shifts_done, stats.holidays, stats.money_paid)
    return {"success": True}

@app.delete("/project_members/{member_id}")
def delete_project_member(member_id: str, user_email: str = Header(...)):
    db.CURRENT_USER_EMAIL = user_email
    db.delete_project_member(member_id)
    return {"success": True}

# --- NEW DATA MODELS ---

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
    type: str # 'shift', 'holiday', 'payment'
    amount: Optional[str] = "0"
    date: str
    description: Optional[str] = ""

class ProjectPhotoRequest(BaseModel):
    id: str
    project_id: str
    photo_uri: str
    description: Optional[str] = ""
    date_added: str

# --- PROJECT PAYMENTS ENDPOINTS ---

@app.get("/projects/{project_id}/payments")
def get_project_payments(project_id: str, user_email: str = Header(...)):
    db.CURRENT_USER_EMAIL = user_email
    return db.get_project_payments(project_id)

@app.post("/projects/{project_id}/payments")
def save_project_payment(project_id: str, payment: ProjectPaymentRequest, user_email: str = Header(...)):
    db.CURRENT_USER_EMAIL = user_email
    db.save_project_payment(payment.dict())
    return {"success": True}

@app.delete("/projects/payments/{payment_id}")
def delete_project_payment(payment_id: str, user_email: str = Header(...)):
    db.CURRENT_USER_EMAIL = user_email
    db.delete_project_payment(payment_id)
    return {"success": True}

# --- MEMBER LOGS ENDPOINTS ---

@app.get("/members/{member_id}/logs")
def get_member_logs(member_id: str, user_email: str = Header(...)):
    db.CURRENT_USER_EMAIL = user_email
    return db.get_member_logs(member_id)

@app.post("/members/{member_id}/logs")
def save_member_log(member_id: str, log: MemberLogRequest, user_email: str = Header(...)):
    db.CURRENT_USER_EMAIL = user_email
    db.save_member_log(log.dict())
    return {"success": True}

@app.delete("/members/logs/{log_id}")
def delete_member_log(log_id: str, user_email: str = Header(...)):
    db.CURRENT_USER_EMAIL = user_email
    db.delete_member_log(log_id)
    return {"success": True}

# --- SITE PHOTOS ENDPOINTS ---

@app.get("/projects/{project_id}/photos")
def get_project_photos(project_id: str, user_email: str = Header(...)):
    db.CURRENT_USER_EMAIL = user_email
    return db.get_project_photos(project_id)

@app.post("/projects/{project_id}/photos")
def save_project_photo(project_id: str, photo: ProjectPhotoRequest, user_email: str = Header(...)):
    db.CURRENT_USER_EMAIL = user_email
    db.save_project_photo(photo.dict())
    return {"success": True}

@app.delete("/projects/photos/{photo_id}")
def delete_project_photo(photo_id: str, user_email: str = Header(...)):
    db.CURRENT_USER_EMAIL = user_email
    db.delete_project_photo(photo_id)
    return {"success": True}
