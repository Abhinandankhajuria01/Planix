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
    if db.verify_user(req.email.strip().lower(), req.password.strip()):
        return {"success": True, "token": req.email.strip().lower()}
    raise HTTPException(status_code=401, detail="Invalid credentials")

@app.post("/signup")
def signup(req: SignupRequest):
    success, msg = db.create_user(req.email.strip().lower(), req.name.strip(), req.password.strip())
    if success:
        return {"success": True, "token": req.email.strip().lower()}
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
