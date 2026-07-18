import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { addToSyncQueue } from './SyncManager';
import { log } from './logger';
import BASE_URL from './config';

// Re-export the centralized API URL for backward compatibility.
export const API_URL = BASE_URL;

export let onSessionExpired = () => {};
export const setOnSessionExpired = (callback) => {
    onSessionExpired = callback;
};

export let currentUserToken = null;

export const setCurrentUserToken = (token) => {
    currentUserToken = token;
};

/**
 * Generate a UUID v4 without external dependencies.
 * Replaces Date.now() to avoid millisecond-precision collisions (fixes issue #16).
 */
function generateUUID() {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
        const r = Math.random() * 16 | 0;
        const v = c === 'x' ? r : (r & 0x3 | 0x8);
        return v.toString(16);
    });
}

/**
 * Returns the Authorization header value for all authenticated requests.
 * Switches from the insecure 'user-email' header to a signed Bearer JWT (fixes issues #1, #2).
 */
function authHeader() {
    return { 'Authorization': `Bearer ${currentUserToken}` };
}

// Authentication requests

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
    await SecureStore.setItemAsync('userToken', result.token);
    await SecureStore.setItemAsync('userEmail', cleanEmail);
    await AsyncStorage.setItem('userName', result.name || "");
    return result;
};

export const signup = async (name, email, password, otp) => {
    const cleanEmail = email.trim().toLowerCase();
    const response = await fetch(`${API_URL}/signup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim(), email: cleanEmail, password: password, otp: otp })
    });
    const result = await response.json();
    if (!response.ok) {
        throw new Error(result.detail || 'Signup failed');
    }
    currentUserToken = result.token;
    await SecureStore.setItemAsync('userToken', result.token);
    await SecureStore.setItemAsync('userEmail', cleanEmail);
    await AsyncStorage.setItem('userName', result.name || "");
    return result;
};

export const sendOtp = async (email, action) => {
    const cleanEmail = email.trim().toLowerCase();
    const response = await fetch(`${API_URL}/auth/send-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail, action: action })
    });
    const result = await response.json();
    if (!response.ok) {
        throw new Error(result.detail || 'Failed to send OTP');
    }
    return result;
};

export const resetPassword = async (email, otp, newPassword) => {
    const cleanEmail = email.trim().toLowerCase();
    const response = await fetch(`${API_URL}/auth/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail, otp: otp, new_password: newPassword })
    });
    const result = await response.json();
    if (!response.ok) {
        throw new Error(result.detail || 'Failed to reset password');
    }
    return result;
};

export const updateProfileName = async (newName) => {
    const response = await fetch(`${API_URL}/user/profile`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...authHeader() },
        body: JSON.stringify({ name: newName })
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.detail || 'Failed to update name');
    await AsyncStorage.setItem('userName', newName);
    return result;
};

export const updatePassword = async (oldPassword, newPassword) => {
    const response = await fetch(`${API_URL}/user/password`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...authHeader() },
        body: JSON.stringify({ old_password: oldPassword, new_password: newPassword })
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.detail || 'Failed to update password');
    return result;
};

// Offline caching helper

const REQUEST_TIMEOUT_MS = 15000; // 15 second timeout

const fetchWithTimeout = (url, options, timeoutMs = REQUEST_TIMEOUT_MS) => {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
    return fetch(url, { ...options, signal: controller.signal })
        .finally(() => clearTimeout(timeoutId));
};

const fetchWithCache = async (url, options, cacheKey) => {
    try {
        const response = await fetchWithTimeout(url, options);
        if (response.status === 401) {
            currentUserToken = null;
            await SecureStore.deleteItemAsync('userToken');
            onSessionExpired();
            throw new Error("Session expired. Please log in again.");
        }
        const result = await response.json();
        if (response.ok) {
            await AsyncStorage.setItem(cacheKey, JSON.stringify(result));
        }
        return { response, result };
    } catch (error) {
        // Only serve from cache on genuine network errors (TypeError) or abort
        if (!(error instanceof TypeError) && error.name !== 'AbortError') throw error;
        const cached = await AsyncStorage.getItem(cacheKey);
        if (cached) {
            log(`[Offline] Serving ${cacheKey} from cache`);
            return { response: { ok: true }, result: JSON.parse(cached) };
        }
        throw new Error("Device offline and no cached data available.");
    }
};

const handleOfflineMutation = async (endpoint, method, bodyObj, optimisticAction) => {
    log(`[Offline] Queuing request: ${method} ${endpoint}`);
    await addToSyncQueue({
        endpoint: endpoint,
        method: method,
        body: bodyObj
    });
    if (optimisticAction) {
        await optimisticAction();
    }
};

// Project requests

export const getProjects = async () => {
    const { response, result } = await fetchWithCache(`${API_URL}/projects`, {
        method: 'GET',
        headers: { 'Content-Type': 'application/json', ...authHeader() }
    }, '@cache_projects');

    if (!response.ok) {
        throw new Error(result.detail || 'Failed to fetch projects');
    }
    return result.map(proj => ({
        ...proj,
        amount_spent: proj.spent || "0"
    }));
};

export const addProject = async (projectData) => {
    const newId = generateUUID();
    const bodyObj = {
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
    };

    try {
        const response = await fetch(`${API_URL}/projects`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', ...authHeader() },
            body: JSON.stringify(bodyObj)
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.detail || 'Failed to save project');
        return { success: true, id: newId };
    } catch (error) {
        // Only queue offline if it's a network error, not a server rejection (fixes issue #10)
        if (!(error instanceof TypeError)) throw error;
        await handleOfflineMutation(`/projects`, 'POST', bodyObj, async () => {
            const cached = await AsyncStorage.getItem('@cache_projects');
            if (cached) {
                const list = JSON.parse(cached);
                list.push(bodyObj);
                await AsyncStorage.setItem('@cache_projects', JSON.stringify(list));
            }
        });
        return { success: true, id: newId };
    }
};

export const updateProject = async (id, projectData) => {
    const bodyObj = {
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
    };

    try {
        // Use PUT /projects/{id} for updates — semantically correct (fixes issue #9)
        const response = await fetch(`${API_URL}/projects/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json', ...authHeader() },
            body: JSON.stringify(bodyObj)
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.detail || 'Failed to update project');
        return { success: true };
    } catch (error) {
        if (!(error instanceof TypeError)) throw error;
        await handleOfflineMutation(`/projects/${id}`, 'PUT', bodyObj, async () => {
            const cached = await AsyncStorage.getItem('@cache_projects');
            if (cached) {
                let list = JSON.parse(cached);
                list = list.map(p => p.id === id ? bodyObj : p);
                await AsyncStorage.setItem('@cache_projects', JSON.stringify(list));
            }
        });
        return { success: true };
    }
};

export const deleteProject = async (id) => {
    try {
        const response = await fetch(`${API_URL}/projects/${id}`, {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json', ...authHeader() }
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.detail || 'Failed to delete project');
        return { success: true };
    } catch (error) {
        if (!(error instanceof TypeError)) throw error;
        await handleOfflineMutation(`/projects/${id}`, 'DELETE', null, async () => {
            const cached = await AsyncStorage.getItem('@cache_projects');
            if (cached) {
                let list = JSON.parse(cached);
                list = list.filter(p => p.id !== id);
                await AsyncStorage.setItem('@cache_projects', JSON.stringify(list));
            }
        });
        return { success: true };
    }
};

export const getProjectAIInsights = async (id) => {
    const response = await fetch(`${API_URL}/projects/${id}/ai-insights`, {
        method: 'GET',
        headers: { 'Content-Type': 'application/json', ...authHeader() }
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.detail || 'Failed to generate AI insights');
    return result;
};

// Task requests

export const getTasks = async () => {
    const { response, result } = await fetchWithCache(`${API_URL}/tasks`, {
        method: 'GET',
        headers: { 'Content-Type': 'application/json', ...authHeader() }
    }, '@cache_tasks');

    if (!response.ok) {
        throw new Error(result.detail || 'Failed to fetch tasks');
    }
    return result.map(task => ({
        ...task,
        completed: task.completed ? 1 : 0,
        high_priority: task.priority ? 1 : 0
    }));
};

export const addTask = async (projectId, desc, date, time, highPriority) => {
    const newId = generateUUID();
    const bodyObj = {
        id: newId,
        project_id: projectId || 'global',
        desc: desc,
        date: date || "",
        has_time: !!time,
        time: time || "",
        completed: false,
        notified: false,
        priority: !!highPriority
    };

    try {
        const response = await fetch(`${API_URL}/tasks`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', ...authHeader() },
            body: JSON.stringify(bodyObj)
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.detail || 'Failed to save task');
        return { success: true, id: newId };
    } catch (error) {
        if (!(error instanceof TypeError)) throw error;
        await handleOfflineMutation(`/tasks`, 'POST', bodyObj, async () => {
            const cached = await AsyncStorage.getItem('@cache_tasks');
            if (cached) {
                const list = JSON.parse(cached);
                list.push(bodyObj);
                await AsyncStorage.setItem('@cache_tasks', JSON.stringify(list));
            }
        });
        return { success: true, id: newId };
    }
};

export const updateTaskCompleted = async (id, completed) => {
    const allTasks = await getTasks();
    const taskToUpdate = allTasks.find(t => t.id === id);
    if (!taskToUpdate) throw new Error('Task not found');

    const bodyObj = {
        id: id,
        project_id: taskToUpdate.project_id || 'global',
        desc: taskToUpdate.desc,
        date: taskToUpdate.date || "",
        has_time: !!taskToUpdate.time,
        time: taskToUpdate.time || "",
        completed: !!completed,
        notified: !!taskToUpdate.notified,
        priority: taskToUpdate.high_priority === 1
    };

    try {
        const response = await fetch(`${API_URL}/tasks`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', ...authHeader() },
            body: JSON.stringify(bodyObj)
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.detail || 'Failed to update task');
        return { success: true };
    } catch (error) {
        if (!(error instanceof TypeError)) throw error;
        await handleOfflineMutation(`/tasks`, 'POST', bodyObj, async () => {
            const cached = await AsyncStorage.getItem('@cache_tasks');
            if (cached) {
                let list = JSON.parse(cached);
                list = list.map(t => t.id === id ? bodyObj : t);
                await AsyncStorage.setItem('@cache_tasks', JSON.stringify(list));
            }
        });
        return { success: true };
    }
};

export const getTasksForProject = async (projectId) => {
    const tasks = await getTasks();
    return tasks.filter(t => t.project_id === projectId);
};

export const deleteTask = async (id) => {
    try {
        const response = await fetch(`${API_URL}/tasks/${id}`, {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json', ...authHeader() }
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.detail || 'Failed to delete task');
        return { success: true };
    } catch (error) {
        if (!(error instanceof TypeError)) throw error;
        await handleOfflineMutation(`/tasks/${id}`, 'DELETE', null, async () => {
            const cached = await AsyncStorage.getItem('@cache_tasks');
            if (cached) {
                let list = JSON.parse(cached);
                list = list.filter(t => t.id !== id);
                await AsyncStorage.setItem('@cache_tasks', JSON.stringify(list));
            }
        });
        return { success: true };
    }
};

// Project member requests

export const getProjectMembers = async (projectId) => {
    const { response, result } = await fetchWithCache(`${API_URL}/project_members/${projectId}`, {
        method: 'GET',
        headers: { 'Content-Type': 'application/json', ...authHeader() }
    }, `@cache_members_${projectId}`);

    if (!response.ok) throw new Error(result.detail || 'Failed to fetch project members');
    return result;
};

export const getAllMembers = async () => {
    const { response, result } = await fetchWithCache(`${API_URL}/all_members`, {
        method: 'GET',
        headers: { 'Content-Type': 'application/json', ...authHeader() }
    }, `@cache_all_members`);

    if (!response.ok) throw new Error(result.detail || 'Failed to fetch all members');
    return result;
};


export const addProjectMember = async (projectId, memberData) => {
    const newId = generateUUID();
    const bodyObj = {
        id: newId,
        project_id: projectId,
        name: memberData.name,
        role: memberData.role || "",
        contact_info: memberData.contact_info || "",
        total_shifts: memberData.total_shifts || "0",
        shift_rate: memberData.shift_rate || "0"
    };

    try {
        const response = await fetch(`${API_URL}/project_members`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', ...authHeader() },
            body: JSON.stringify(bodyObj)
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.detail || 'Failed to save project member');
        return { success: true, id: newId };
    } catch (error) {
        if (!(error instanceof TypeError)) throw error;
        await handleOfflineMutation(`/project_members`, 'POST', bodyObj, async () => {
            const cacheKey = `@cache_members_${projectId}`;
            const cached = await AsyncStorage.getItem(cacheKey);
            if (cached) {
                const list = JSON.parse(cached);
                list.push(bodyObj);
                await AsyncStorage.setItem(cacheKey, JSON.stringify(list));
            }
        });
        return { success: true, id: newId };
    }
};

export const updateMemberStats = async (id, shiftsDone, holidays, moneyPaid) => {
    const bodyObj = {
        member_id: id,
        shifts_done: parseInt(shiftsDone) || 0,
        holidays: parseInt(holidays) || 0,
        money_paid: parseInt(moneyPaid) || 0
    };

    try {
        const response = await fetch(`${API_URL}/project_members/stats`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', ...authHeader() },
            body: JSON.stringify(bodyObj)
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.detail || 'Failed to update member statistics');
        return { success: true };
    } catch (error) {
        if (!(error instanceof TypeError)) throw error;
        await handleOfflineMutation(`/project_members/stats`, 'POST', bodyObj);
        return { success: true };
    }
};

export const deleteProjectMember = async (id) => {
    try {
        const response = await fetch(`${API_URL}/project_members/${id}`, {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json', ...authHeader() }
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.detail || 'Failed to delete project member');
        return { success: true };
    } catch (error) {
        if (!(error instanceof TypeError)) throw error;
        await handleOfflineMutation(`/project_members/${id}`, 'DELETE', null);
        return { success: true };
    }
};

// Project payment requests

export const getProjectPayments = async (projectId) => {
    const { response, result } = await fetchWithCache(`${API_URL}/projects/${projectId}/payments`, {
        method: 'GET',
        headers: { 'Content-Type': 'application/json', ...authHeader() }
    }, `@cache_payments_${projectId}`);

    if (!response.ok) throw new Error(result.detail || 'Failed to fetch project payments');
    return result;
};

export const addProjectPayment = async (projectId, paymentData) => {
    const newId = generateUUID();
    const bodyObj = {
        id: newId,
        project_id: projectId,
        amount: paymentData.amount.toString(),
        category: paymentData.category,
        description: paymentData.description || "",
        date: paymentData.date
    };

    try {
        const response = await fetch(`${API_URL}/projects/${projectId}/payments`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', ...authHeader() },
            body: JSON.stringify(bodyObj)
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.detail || 'Failed to add project payment');
        return { success: true, id: newId };
    } catch (error) {
        if (!(error instanceof TypeError)) throw error;
        await handleOfflineMutation(`/projects/${projectId}/payments`, 'POST', bodyObj, async () => {
            const cacheKey = `@cache_payments_${projectId}`;
            const cached = await AsyncStorage.getItem(cacheKey);
            if (cached) {
                const list = JSON.parse(cached);
                list.push(bodyObj);
                await AsyncStorage.setItem(cacheKey, JSON.stringify(list));
            }
        });
        return { success: true, id: newId };
    }
};

export const deleteProjectPayment = async (paymentId) => {
    try {
        const response = await fetch(`${API_URL}/projects/payments/${paymentId}`, {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json', ...authHeader() }
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.detail || 'Failed to delete project payment');
        return { success: true };
    } catch (error) {
        if (!(error instanceof TypeError)) throw error;
        await handleOfflineMutation(`/projects/payments/${paymentId}`, 'DELETE', null);
        return { success: true };
    }
};

// Member log requests

export const getMemberLogs = async (memberId) => {
    const { response, result } = await fetchWithCache(`${API_URL}/members/${memberId}/logs`, {
        method: 'GET',
        headers: { 'Content-Type': 'application/json', ...authHeader() }
    }, `@cache_logs_${memberId}`);

    if (!response.ok) throw new Error(result.detail || 'Failed to fetch member logs');
    return result;
};

export const addMemberLog = async (memberId, logData) => {
    const newId = generateUUID();
    const bodyObj = {
        id: newId,
        member_id: memberId,
        type: logData.type,
        amount: (logData.amount || "0").toString(),
        date: logData.date,
        description: logData.description || ""
    };

    try {
        const response = await fetch(`${API_URL}/members/${memberId}/logs`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', ...authHeader() },
            body: JSON.stringify(bodyObj)
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.detail || 'Failed to add member log');
        return { success: true, id: newId };
    } catch (error) {
        if (!(error instanceof TypeError)) throw error;
        await handleOfflineMutation(`/members/${memberId}/logs`, 'POST', bodyObj, async () => {
            const cacheKey = `@cache_logs_${memberId}`;
            const cached = await AsyncStorage.getItem(cacheKey);
            if (cached) {
                const list = JSON.parse(cached);
                list.push(bodyObj);
                await AsyncStorage.setItem(cacheKey, JSON.stringify(list));
            }
        });
        return { success: true, id: newId };
    }
};

export const deleteMemberLog = async (logId) => {
    try {
        const response = await fetch(`${API_URL}/members/logs/${logId}`, {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json', ...authHeader() }
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.detail || 'Failed to delete member log');
        return { success: true };
    } catch (error) {
        if (!(error instanceof TypeError)) throw error;
        await handleOfflineMutation(`/members/logs/${logId}`, 'DELETE', null);
        return { success: true };
    }
};

// Site photo requests

export const getProjectPhotos = async (projectId) => {
    const { response, result } = await fetchWithCache(`${API_URL}/projects/${projectId}/photos`, {
        method: 'GET',
        headers: { 'Content-Type': 'application/json', ...authHeader() }
    }, `@cache_photos_${projectId}`);

    if (!response.ok) throw new Error(result.detail || 'Failed to fetch project photos');
    return result;
};

export const addProjectPhoto = async (projectId, photoData) => {
    const newId = generateUUID();
    const bodyObj = {
        id: newId,
        project_id: projectId,
        photo_uri: photoData.photo_uri,
        description: photoData.description || "",
        date_added: photoData.date_added
    };

    try {
        const response = await fetch(`${API_URL}/projects/${projectId}/photos`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', ...authHeader() },
            body: JSON.stringify(bodyObj)
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.detail || 'Failed to add project photo');
        return { success: true, id: newId };
    } catch (error) {
        if (!(error instanceof TypeError)) throw error;
        await handleOfflineMutation(`/projects/${projectId}/photos`, 'POST', bodyObj, async () => {
            const cacheKey = `@cache_photos_${projectId}`;
            const cached = await AsyncStorage.getItem(cacheKey);
            if (cached) {
                const list = JSON.parse(cached);
                list.push(bodyObj);
                await AsyncStorage.setItem(cacheKey, JSON.stringify(list));
            }
        });
        return { success: true, id: newId };
    }
};

export const deleteProjectPhoto = async (photoId) => {
    try {
        const response = await fetch(`${API_URL}/projects/photos/${photoId}`, {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json', ...authHeader() }
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.detail || 'Failed to delete project photo');
        return { success: true };
    } catch (error) {
        if (!(error instanceof TypeError)) throw error;
        await handleOfflineMutation(`/projects/photos/${photoId}`, 'DELETE', null);
        return { success: true };
    }
};


// AI estimation requests

export const generateEstimation = async (estimationData) => {
    const response = await fetch(`${API_URL}/estimations/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeader() },
        body: JSON.stringify(estimationData)
    });
    const result = await response.json();
    if (!response.ok) {
        throw new Error(result.detail || 'Failed to generate AI estimate');
    }
    return result;
};

export const getEstimations = async () => {
    const { response, result } = await fetchWithCache(`${API_URL}/estimations`, {
        method: 'GET',
        headers: { 'Content-Type': 'application/json', ...authHeader() }
    }, '@cache_estimations');

    if (!response.ok) {
        throw new Error(result.detail || 'Failed to fetch estimations');
    }
    return result;
};

export const saveEstimation = async (estimationData) => {
    const newId = estimationData.id || generateUUID();
    const bodyObj = {
        id: newId,
        project_type: estimationData.project_type,
        plot_size: Number(estimationData.plot_size),
        built_up_area: Number(estimationData.built_up_area),
        number_of_floors: Number(estimationData.number_of_floors),
        location: estimationData.location,
        material_preference: estimationData.material_preference,
        additional_notes: estimationData.additional_notes || "",
        estimation_json: typeof estimationData.estimation_json === 'string'
            ? estimationData.estimation_json
            : JSON.stringify(estimationData.estimation_json),
        created_at: estimationData.created_at || new Date().toISOString()
    };

    try {
        const response = await fetch(`${API_URL}/estimations`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', ...authHeader() },
            body: JSON.stringify(bodyObj)
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.detail || 'Failed to save estimation');
        return { success: true, id: newId };
    } catch (error) {
        if (!(error instanceof TypeError)) throw error;
        await handleOfflineMutation(`/estimations`, 'POST', bodyObj, async () => {
            const cached = await AsyncStorage.getItem('@cache_estimations');
            if (cached) {
                const list = JSON.parse(cached);
                list.unshift(bodyObj);
                await AsyncStorage.setItem('@cache_estimations', JSON.stringify(list));
            }
        });
        return { success: true, id: newId };
    }
};

export const deleteEstimation = async (estId) => {
    try {
        const response = await fetch(`${API_URL}/estimations/${estId}`, {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json', ...authHeader() }
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.detail || 'Failed to delete estimation');
        return { success: true };
    } catch (error) {
        if (!(error instanceof TypeError)) throw error;
        await handleOfflineMutation(`/estimations/${estId}`, 'DELETE', null, async () => {
            const cached = await AsyncStorage.getItem('@cache_estimations');
            if (cached) {
                const list = JSON.parse(cached).filter(e => e.id !== estId);
                await AsyncStorage.setItem('@cache_estimations', JSON.stringify(list));
            }
        });
        return { success: true };
    }
};

