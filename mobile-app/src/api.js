import AsyncStorage from '@react-native-async-storage/async-storage';

// Define the Development Backend Server URL.
// Change this to your computer's local network IP address (e.g. 'http://192.168.1.100:8000') when testing on a physical device.
export const API_URL = "http://192.168.1.2:8000";

export let currentUserToken = null;

export const setCurrentUserToken = (token) => {
    currentUserToken = token;
};

// --- AUTHENTICATION ---

export const login = async (email, password) => {
    const cleanEmail = email.trim().toLowerCase();
    const response = await fetch(`${API_URL}/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail, password: password })
    });
    const result = await response.json();
    if (!response.ok) {
        throw new Error(result.detail || 'Invalid email or password');
    }
    currentUserToken = result.token;
    return result;
};

export const signup = async (email, password) => {
    const cleanEmail = email.trim().toLowerCase();
    const name = cleanEmail.split('@')[0] || "User";
    const response = await fetch(`${API_URL}/signup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email: cleanEmail, password: password })
    });
    const result = await response.json();
    if (!response.ok) {
        throw new Error(result.detail || 'Signup failed');
    }
    currentUserToken = result.token;
    return result;
};

export const resetPassword = async (email, newPassword) => {
    // Note: The FastAPI backend currently doesn't expose a reset password endpoint, 
    // but we can query standard login/signup. We simulate success here or we can call 
    // it directly if implemented. Since forgot password is a mock locally, we simulate a successful reset.
    return { success: true };
};

// --- PROJECTS API ---

export const getProjects = async () => {
    const response = await fetch(`${API_URL}/projects`, {
        method: 'GET',
        headers: {
            'Content-Type': 'application/json',
            'user-email': currentUserToken
        }
    });
    const result = await response.json();
    if (!response.ok) {
        throw new Error(result.detail || 'Failed to fetch projects');
    }
    // Map backend database fields to UI fields
    return result.map(proj => ({
        ...proj,
        amount_spent: proj.spent || "0"
    }));
};

export const addProject = async (projectData) => {
    const newId = Date.now().toString();
    const response = await fetch(`${API_URL}/projects`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'user-email': currentUserToken
        },
        body: JSON.stringify({
            id: newId,
            title: projectData.title,
            description: projectData.description || "",
            status: projectData.status || "Active",
            location: projectData.location || "",
            start_date: projectData.start_date || "",
            deadline: projectData.deadline || "",
            client_name: projectData.client_name || "",
            client_contact: projectData.client_contact || "",
            budget: projectData.budget || "0",
            spent: projectData.amount_spent || "0",
            team: projectData.team || ""
        })
    });
    const result = await response.json();
    if (!response.ok) {
        throw new Error(result.detail || 'Failed to save project');
    }
    return { success: true, id: newId };
};

export const updateProject = async (id, projectData) => {
    const response = await fetch(`${API_URL}/projects`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'user-email': currentUserToken
        },
        body: JSON.stringify({
            id: id,
            title: projectData.title,
            description: projectData.description || "",
            status: projectData.status || "Active",
            location: projectData.location || "",
            start_date: projectData.start_date || "",
            deadline: projectData.deadline || "",
            client_name: projectData.client_name || "",
            client_contact: projectData.client_contact || "",
            budget: projectData.budget || "0",
            spent: projectData.amount_spent || "0",
            team: projectData.team || ""
        })
    });
    const result = await response.json();
    if (!response.ok) {
        throw new Error(result.detail || 'Failed to update project');
    }
    return { success: true };
};

export const deleteProject = async (id) => {
    const response = await fetch(`${API_URL}/projects/${id}`, {
        method: 'DELETE',
        headers: {
            'Content-Type': 'application/json',
            'user-email': currentUserToken
        }
    });
    const result = await response.json();
    if (!response.ok) {
        throw new Error(result.detail || 'Failed to delete project');
    }
    return { success: true };
};

// --- TASKS API ---

export const getTasks = async () => {
    const response = await fetch(`${API_URL}/tasks`, {
        method: 'GET',
        headers: {
            'Content-Type': 'application/json',
            'user-email': currentUserToken
        }
    });
    const result = await response.json();
    if (!response.ok) {
        throw new Error(result.detail || 'Failed to fetch tasks');
    }
    // Map backend schema (boolean priority/completed) to mobile client (1/0)
    return result.map(task => ({
        ...task,
        completed: task.completed ? 1 : 0,
        high_priority: task.priority ? 1 : 0
    }));
};

export const addTask = async (projectId, desc, date, time, highPriority) => {
    const newId = Date.now().toString();
    const response = await fetch(`${API_URL}/tasks`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'user-email': currentUserToken
        },
        body: JSON.stringify({
            id: newId,
            project_id: projectId || 'global',
            desc: desc,
            date: date || "",
            has_time: !!time,
            time: time || "",
            completed: false,
            notified: false,
            priority: !!highPriority
        })
    });
    const result = await response.json();
    if (!response.ok) {
        throw new Error(result.detail || 'Failed to save task');
    }
    return { success: true, id: newId };
};

export const updateTaskCompleted = async (id, completed) => {
    // To update tasks, we fetch all tasks, find the one, and save the updated version.
    // The backend /tasks POST endpoint acts as save-or-replace.
    const allTasks = await getTasks();
    const taskToUpdate = allTasks.find(t => t.id === id);
    if (!taskToUpdate) {
        throw new Error('Task not found');
    }
    
    const response = await fetch(`${API_URL}/tasks`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'user-email': currentUserToken
        },
        body: JSON.stringify({
            id: id,
            project_id: taskToUpdate.project_id || 'global',
            desc: taskToUpdate.desc,
            date: taskToUpdate.date || "",
            has_time: !!taskToUpdate.time,
            time: taskToUpdate.time || "",
            completed: !!completed,
            notified: !!taskToUpdate.notified,
            priority: taskToUpdate.high_priority === 1
        })
    });
    const result = await response.json();
    if (!response.ok) {
        throw new Error(result.detail || 'Failed to update task');
    }
    return { success: true };
};

export const getTasksForProject = async (projectId) => {
    const tasks = await getTasks();
    return tasks.filter(t => t.project_id === projectId);
};

export const deleteTask = async (id) => {
    const response = await fetch(`${API_URL}/tasks/${id}`, {
        method: 'DELETE',
        headers: {
            'Content-Type': 'application/json',
            'user-email': currentUserToken
        }
    });
    const result = await response.json();
    if (!response.ok) {
        throw new Error(result.detail || 'Failed to delete task');
    }
    return { success: true };
};

// --- PROJECT MEMBERS API ---

export const getProjectMembers = async (projectId) => {
    const response = await fetch(`${API_URL}/project_members/${projectId}`, {
        method: 'GET',
        headers: {
            'Content-Type': 'application/json',
            'user-email': currentUserToken
        }
    });
    const result = await response.json();
    if (!response.ok) {
        throw new Error(result.detail || 'Failed to fetch project members');
    }
    return result;
};

export const addProjectMember = async (projectId, memberData) => {
    const newId = Date.now().toString();
    const response = await fetch(`${API_URL}/project_members`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'user-email': currentUserToken
        },
        body: JSON.stringify({
            id: newId,
            project_id: projectId,
            name: memberData.name,
            role: memberData.role || "",
            contact_info: memberData.contact_info || "",
            total_shifts: memberData.total_shifts || "0",
            shift_rate: memberData.shift_rate || "0"
        })
    });
    const result = await response.json();
    if (!response.ok) {
        throw new Error(result.detail || 'Failed to save project member');
    }
    return { success: true, id: newId };
};

export const updateMemberStats = async (id, shiftsDone, holidays, moneyPaid) => {
    const response = await fetch(`${API_URL}/project_members/stats`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'user-email': currentUserToken
        },
        body: JSON.stringify({
            member_id: id,
            shifts_done: parseInt(shiftsDone) || 0,
            holidays: parseInt(holidays) || 0,
            money_paid: parseInt(moneyPaid) || 0
        })
    });
    const result = await response.json();
    if (!response.ok) {
        throw new Error(result.detail || 'Failed to update member statistics');
    }
    return { success: true };
};

export const deleteProjectMember = async (id) => {
    const response = await fetch(`${API_URL}/project_members/${id}`, {
        method: 'DELETE',
        headers: {
            'Content-Type': 'application/json',
            'user-email': currentUserToken
        }
    });
    const result = await response.json();
    if (!response.ok) {
        throw new Error(result.detail || 'Failed to delete project member');
    }
    return { success: true };
};
