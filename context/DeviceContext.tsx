import { useUser } from '@clerk/expo';
import { and, desc, eq, ilike, sql } from 'drizzle-orm';
import * as SecureStore from 'expo-secure-store';
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import Toast from 'react-native-toast-message';
import { db } from '../db';
import { deviceId as deviceTable, friends, sensorData } from '../db/schema';

const SELECTED_DEVICE_KEY = 'shivortex_selected_device_id';

// Platform-safe storage: SecureStore on native, localStorage on web
const safeStorage = {
    getItem: async (key: string): Promise<string | null> => {
        if (Platform.OS === 'web') {
            try { return localStorage.getItem(key); } catch { return null; }
        }
        return SecureStore.getItemAsync(key);
    },
    setItem: async (key: string, value: string): Promise<void> => {
        if (Platform.OS === 'web') {
            try { localStorage.setItem(key, value); } catch { /* noop */ }
            return;
        }
        await SecureStore.setItemAsync(key, value);
    },
    deleteItem: async (key: string): Promise<void> => {
        if (Platform.OS === 'web') {
            try { localStorage.removeItem(key); } catch { /* noop */ }
            return;
        }
        await SecureStore.deleteItemAsync(key);
    },
};

interface DeviceContextType {
    currentDeviceId: string | null;
    updateCurrentDeviceId: (id: string | null) => Promise<void>;
    ownedDevices: any[];
    sharedDevices: any[];
    refreshDevices: () => Promise<void>;
    disownDevice: (deviceId: string) => Promise<void>;
    leaveSharedDevice: (deviceId: string) => Promise<void>;
    loading: boolean;
    isOnline: boolean;
    latestSensorData: any | null;
}

const DeviceContext = createContext<DeviceContextType | undefined>(undefined);

export const DeviceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const { user } = useUser();
    const [currentDeviceId, setCurrentDeviceId] = useState<string | null>(null);
    const [ownedDevices, setOwnedDevices] = useState<any[]>([]);
    const [sharedDevices, setSharedDevices] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [isOnline, setIsOnline] = useState(false);
    const [latestSensorData, setLatestSensorData] = useState<any | null>(null);

    // Status polling refs
    const lastSeenIdRef = useRef<number | null>(null);
    const lastIdTimeRef = useRef<number>(Date.now());
    // Ref to avoid stale closures in callbacks
    const userRef = useRef(user);
    useEffect(() => { userRef.current = user; }, [user]);

    const updateCurrentDeviceId = async (id: string | null) => {
        setCurrentDeviceId(id);
        if (id) {
            await safeStorage.setItem(SELECTED_DEVICE_KEY, id);
        } else {
            await safeStorage.deleteItem(SELECTED_DEVICE_KEY);
        }
    };

    const prevOwnedRef = useRef<any[]>([]);
    const prevSharedRef = useRef<any[]>([]);

    const refreshDevices = useCallback(async (isSilent: boolean = false) => {
        const currentUser = userRef.current;
        if (!currentUser?.id) {
            setLoading(false);
            return;
        }

        if (!isSilent) setLoading(true);
        try {

            // Fetch owned devices where owner matches current user's clerk ID
            const owned = await db.select()
                .from(deviceTable)
                .where(eq(deviceTable.owner, currentUser.id));


            // Fetch shared devices (accepted) by email
            const userEmail = currentUser.primaryEmailAddress?.emailAddress?.toLowerCase();
            let shared: any[] = [];
            if (userEmail) {
                const sharedData = await db.select()
                    .from(friends)
                    .innerJoin(deviceTable, sql`LOWER(${friends.deviceId}) = LOWER(${deviceTable.deviceId})`)
                    .where(and(
                        ilike(friends.friend_email, userEmail),
                        eq(friends.status, 'accepted'),
                        sql`${deviceTable.owner} IS NOT NULL`
                    ));
                // Map back to just the friends object
                shared = sharedData.map(row => row.friends);
            }

            // Change Detection for Toasts
            if (isSilent && (prevOwnedRef.current.length > 0 || prevSharedRef.current.length > 0)) {
                // Owned Devices
                const newOwned = owned.filter(o => !prevOwnedRef.current.some(po => po.deviceId === o.deviceId));
                newOwned.forEach(o => Toast.show({ type: 'success', text1: 'Device Added', text2: `New device ${o.deviceId} is now owned by you.` }));

                // Shared Devices
                const newShared = shared.filter(s => !prevSharedRef.current.some(ps => ps.deviceId === s.deviceId));
                const lostShared = prevSharedRef.current.filter(ps => !shared.some(s => s.deviceId === ps.deviceId));

                newShared.forEach(s => Toast.show({ type: 'success', text1: 'Access Granted', text2: `You now have access to device ${s.deviceId}.` }));
                lostShared.forEach(s => Toast.show({ type: 'error', text1: 'Access Revoked', text2: `Your access to device ${s.deviceId} was removed.` }));
            }

            prevOwnedRef.current = owned;
            prevSharedRef.current = shared;

            setOwnedDevices(owned);
            setSharedDevices(shared);

            const allDevices = [...owned, ...shared];

            // Persistence Logic: Restore from SecureStore
            const savedId = await safeStorage.getItem(SELECTED_DEVICE_KEY);

            // Check if saved ID is still valid for this user
            const isValid = allDevices.some(d => d.deviceId === savedId);

            if (savedId && isValid) {
                setCurrentDeviceId(savedId);
            } else if (allDevices.length > 0) {
                // Default to first available device
                const defaultId = allDevices[0].deviceId;
                setCurrentDeviceId(defaultId);
                await safeStorage.setItem(SELECTED_DEVICE_KEY, defaultId);
            } else {
                setCurrentDeviceId(null);
                await safeStorage.deleteItem(SELECTED_DEVICE_KEY);
            }
        } catch (error) {
        } finally {
            setLoading(false);
        }
    }, []);

    const disownDevice = async (deviceIdToDisown: string) => {
        const currentUser = userRef.current;
        if (!currentUser?.id) return;

        try {
            // Release ownership of the device
            await db.update(deviceTable)
                .set({ owner: null, email: null, isOwned: false })
                .where(and(
                    ilike(deviceTable.deviceId, deviceIdToDisown),
                    eq(deviceTable.owner, currentUser.id)
                ));

            // Remove ALL friends/shared-access entries for this device
            // so invited users automatically lose access when owner disowns
            await db.delete(friends)
                .where(eq(friends.deviceId, deviceIdToDisown));

            // Clear the current device if it was the one being left (disown)
            setCurrentDeviceId(prev => {
                if (prev === deviceIdToDisown) {
                    safeStorage.deleteItem(SELECTED_DEVICE_KEY);
                    return null;
                }
                return prev;
            });

            // Refresh the device list
            await refreshDevices();
        } catch (error) {
            Toast.show({ type: 'error', text1: 'Error', text2: 'Failed to disown the device. Please try again.' });
        }
    };
    const leaveSharedDevice = async (deviceIdToLeave: string) => {
        const currentUser = userRef.current;
        if (!currentUser?.id) return;

        const userEmail = currentUser.primaryEmailAddress?.emailAddress?.toLowerCase();
        if (!userEmail) return;

        try {
            // Delete the user's own friends row for this device
            await db.delete(friends)
                .where(
                    and(
                        ilike(friends.deviceId, deviceIdToLeave),
                        ilike(friends.friend_email, userEmail)
                    )
                );

            // Clear the current device if it was the one being left
            setCurrentDeviceId(prev => {
                if (prev === deviceIdToLeave) {
                    safeStorage.deleteItem(SELECTED_DEVICE_KEY);
                    return null;
                }
                return prev;
            });

            // Refresh so it disappears from shared list
            await refreshDevices();
        } catch (error) {
            Toast.show({ type: 'error', text1: 'Error', text2: 'Failed to leave device. Please try again.' });
        }
    };

    useEffect(() => {
        if (user) {
            refreshDevices();
        } else {
            setLoading(false);
        }
    }, [user?.id]);

    // Global Status Polling
    useEffect(() => {
        if (!currentDeviceId) {
            setIsOnline(false);
            return;
        }

        const interval = setInterval(async () => {
            try {
                const currentTime = Date.now();
                const userEmail = userRef.current?.primaryEmailAddress?.emailAddress?.toLowerCase();

                // 1. Access Revocation Check
                // If not an owner, verify we still have an 'accepted' friendship for this device
                const isOwned = ownedDevices.some(d => d.deviceId === currentDeviceId);
                if (!isOwned && userEmail) {
                    const accessCheck = await db.select()
                        .from(friends)
                        .where(and(
                            eq(friends.deviceId, currentDeviceId),
                            ilike(friends.friend_email, userEmail),
                            eq(friends.status, 'accepted')
                        ))
                        .limit(1);

                    if (accessCheck.length === 0) {
                        // Access lost! Refresh devices and clear current
                        await refreshDevices();
                        return;
                    }
                }

                // 2. Sensor Data Polling
                const result = await db.select()
                    .from(sensorData)
                    .where(eq(sensorData.deviceId, currentDeviceId))
                    .orderBy(desc(sensorData.id))
                    .limit(1);

                if (result.length > 0) {
                    const latest = result[0];
                    const lastUpdateTime = new Date(latest.createdAt).getTime();

                    // ID tracking for hardware activity
                    if (latest.id !== lastSeenIdRef.current) {
                        if (lastSeenIdRef.current === null) {
                            // First load: backdate to assume offline. Prevents 5s flash of old data.
                            // If genuinely live, the next DB poll (1s later) will catch a new ID and mark it online.
                            lastIdTimeRef.current = currentTime - 10000;
                        } else {
                            // New row arrived: device is broadcasting actively!
                            lastIdTimeRef.current = currentTime;
                        }
                        lastSeenIdRef.current = latest.id;
                    }

                    const timeSinceLastRecord = currentTime - lastIdTimeRef.current;

                    // 5s threshold as per speedometer requirement. 
                    // Bypassing native createdAt diffs to prevent false-positives from server-client clock drift.
                    const stale = timeSinceLastRecord > 5000;
                    setIsOnline(!stale);
                    // Also expose the data so screens don't have to re-poll
                    setLatestSensorData(stale ? null : latest);
                } else {
                    setIsOnline(false);
                    setLatestSensorData(null);
                }
            } catch (error) {
            }
        }, 1000);

        return () => clearInterval(interval);
    }, [currentDeviceId]);

    return (
        <DeviceContext.Provider value={{
            currentDeviceId,
            updateCurrentDeviceId,
            ownedDevices,
            sharedDevices,
            refreshDevices,
            disownDevice,
            leaveSharedDevice,
            loading,
            isOnline,
            latestSensorData
        }}>
            {children}
        </DeviceContext.Provider>
    );
};

export const useDevices = () => {
    const context = useContext(DeviceContext);
    if (!context) throw new Error('useDevices must be used within DeviceProvider');
    return context;
};
