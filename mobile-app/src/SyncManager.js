import NetInfo from '@react-native-community/netinfo';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_URL, currentUserToken } from './api';
import { log, warn, error } from './logger';

export const SYNC_QUEUE_KEY = '@planix_sync_queue';

const MAX_QUEUE_SIZE = 200;

export const addToSyncQueue = async (requestConfig) => {
    try {
        const queueStr = await AsyncStorage.getItem(SYNC_QUEUE_KEY);
        let queue = queueStr ? JSON.parse(queueStr) : [];
        queue.push(requestConfig);
        // Cap queue size to prevent unbounded AsyncStorage growth (fixes issue #11)
        if (queue.length > MAX_QUEUE_SIZE) {
            const dropped = queue.length - MAX_QUEUE_SIZE;
            queue = queue.slice(dropped);
            warn(`[SyncManager] Queue exceeded ${MAX_QUEUE_SIZE} items. Dropped ${dropped} oldest entries.`);
        }
        await AsyncStorage.setItem(SYNC_QUEUE_KEY, JSON.stringify(queue));
        log(`[SyncManager] Added ${requestConfig.method} ${requestConfig.endpoint} to sync queue. Queue length: ${queue.length}`);
    } catch (e) {
        error("[SyncManager] Failed to add to sync queue", e);
    }
};

let isSyncing = false;

export const processSyncQueue = async () => {
    if (isSyncing || !currentUserToken) return;

    // Check queue before acquiring the lock so early exits don't need manual resets (fixes issue #10)
    let queueStr;
    try {
        queueStr = await AsyncStorage.getItem(SYNC_QUEUE_KEY);
    } catch (e) {
        error('[SyncManager] Failed to read sync queue', e);
        return;
    }
    if (!queueStr) return;

    let queue;
    try {
        queue = JSON.parse(queueStr);
    } catch (e) {
        error('[SyncManager] Sync queue is corrupt, clearing it', e);
        await AsyncStorage.removeItem(SYNC_QUEUE_KEY);
        return;
    }
    if (queue.length === 0) return;

    // Lock acquired here — finally block is the single point of release
    isSyncing = true;
    try {
        log(`[SyncManager] Processing sync queue with ${queue.length} items...`);
        let remainingQueue = [];
        
        for (let req of queue) {
            try {
                // Always use the latest token as a Bearer JWT (fixes issue #1, #2)
                const headers = {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${currentUserToken}`
                };
                const response = await fetch(`${API_URL}${req.endpoint}`, {
                    method: req.method,
                    headers: headers,
                    body: req.body ? JSON.stringify(req.body) : undefined
                });
                
                if (!response.ok) {
                    const result = await response.json();
                    warn(`[SyncManager] Sync failed for ${req.endpoint}:`, result);
                    // Drop 4xx (bad request) — keep 5xx (server down) for retry
                    if (response.status >= 500) {
                        remainingQueue.push(req);
                    }
                } else {
                    log(`[SyncManager] Successfully synced ${req.method} ${req.endpoint}`);
                }
            } catch (err) {
                // Network error — keep in queue for retry
                log(`[SyncManager] Network error during sync for ${req.endpoint}`, err.message);
                remainingQueue.push(req);
            }
        }
        
        await AsyncStorage.setItem(SYNC_QUEUE_KEY, JSON.stringify(remainingQueue));
    } catch (e) {
        error("[SyncManager] Failed to process sync queue", e);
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
