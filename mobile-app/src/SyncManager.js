import NetInfo from '@react-native-community/netinfo';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_URL, currentUserToken } from './api';

export const SYNC_QUEUE_KEY = '@planix_sync_queue';

export const addToSyncQueue = async (requestConfig) => {
    try {
        const queueStr = await AsyncStorage.getItem(SYNC_QUEUE_KEY);
        const queue = queueStr ? JSON.parse(queueStr) : [];
        queue.push(requestConfig);
        await AsyncStorage.setItem(SYNC_QUEUE_KEY, JSON.stringify(queue));
        console.log(`[SyncManager] Added ${requestConfig.method} ${requestConfig.endpoint} to sync queue. Queue length: ${queue.length}`);
    } catch (e) {
        console.error("[SyncManager] Failed to add to sync queue", e);
    }
};

let isSyncing = false;

export const processSyncQueue = async () => {
    if (isSyncing || !currentUserToken) return;
    isSyncing = true;
    try {
        const queueStr = await AsyncStorage.getItem(SYNC_QUEUE_KEY);
        if (!queueStr) {
            isSyncing = false;
            return;
        }
        
        let queue = JSON.parse(queueStr);
        if (queue.length === 0) {
            isSyncing = false;
            return;
        }

        console.log(`[SyncManager] Processing sync queue with ${queue.length} items...`);
        let remainingQueue = [];
        
        for (let req of queue) {
            try {
                // Always use the latest token
                const headers = { ...req.headers, 'user-email': currentUserToken };
                const response = await fetch(`${API_URL}${req.endpoint}`, {
                    method: req.method,
                    headers: headers,
                    body: req.body ? JSON.stringify(req.body) : undefined
                });
                
                if (!response.ok) {
                    const result = await response.json();
                    console.warn(`[SyncManager] Sync failed for ${req.endpoint}:`, result);
                    // Decide to drop the request if it's a 4xx error (bad request), keep if 5xx (server down)
                    if (response.status >= 500) {
                        remainingQueue.push(req);
                    }
                } else {
                    console.log(`[SyncManager] Successfully synced ${req.method} ${req.endpoint}`);
                }
            } catch (error) {
                // Network error, keep in queue
                console.log(`[SyncManager] Network error during sync for ${req.endpoint}`, error.message);
                remainingQueue.push(req);
            }
        }
        
        await AsyncStorage.setItem(SYNC_QUEUE_KEY, JSON.stringify(remainingQueue));
    } catch (e) {
        console.error("[SyncManager] Failed to process sync queue", e);
    } finally {
        isSyncing = false;
    }
};

export const initSyncManager = () => {
    // Listen to network state changes
    NetInfo.addEventListener(state => {
        if (state.isConnected && state.isInternetReachable !== false) {
            processSyncQueue();
        }
    });
};
