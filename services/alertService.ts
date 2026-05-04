import { eq, sql } from 'drizzle-orm';
import { db } from '../db';
import { alerts } from '../db/schema';

/**
 * Calculates the number of alert "sessions".
 * A session is a continuous set of alerts where the gap between consecutive alerts
 * is less than or equal to the threshold (default: 60 seconds).
 */
export async function getAlertSessionsCount(deviceId: string, thresholdMs: number = 60000): Promise<number> {
    try {
        const allAlerts = await db.select({
            createdAt: alerts.createdAt,
            id: alerts.id
        })
            .from(alerts)
            .where(eq(alerts.deviceId, deviceId));

        if (allAlerts.length === 0) {
            return 0;
        }


        // Helper to parse custom "DD/MM/YY HH:MM:SS AM/PM" format or fallback to standard
        const parseDate = (val: any): number => {
            if (!val) return NaN;
            if (val instanceof Date) return val.getTime();
            if (typeof val !== 'string') return new Date(val).getTime();

            try {
                // Try parsing DD/MM/YY HH:MM:SS AM/PM
                const parts = val.trim().split(/\s+/);
                if (parts.length >= 2) {
                    const dateParts = parts[0].split('/');
                    const timeParts = parts[1].split(':');
                    let ampm = parts[2];

                    if (dateParts.length === 3 && timeParts.length >= 2) {
                        const day = parseInt(dateParts[0]);
                        const month = parseInt(dateParts[1]) - 1;
                        let year = parseInt(dateParts[2]);
                        if (year < 100) year += 2000;

                        let hours = parseInt(timeParts[0]);
                        const minutes = parseInt(timeParts[1]);
                        const seconds = timeParts[2] ? parseInt(timeParts[2]) : 0;

                        if (ampm === 'PM' && hours < 12) hours += 12;
                        if (ampm === 'AM' && hours === 12) hours = 0;

                        const d = new Date(year, month, day, hours, minutes, seconds);
                        if (!isNaN(d.getTime())) return d.getTime();
                    }
                }
            } catch (e) {
                // Fallback
            }
            const fallback = new Date(val).getTime();
            return fallback;
        };

        // Parse and sort correctly in JS (crucial because DB string sort on DD/MM/YY is broken)
        const parsed = allAlerts
            .map(a => ({
                time: parseDate(a.createdAt),
                id: a.id,
                orig: a.createdAt
            }))
            .filter(a => !isNaN(a.time))
            .sort((a, b) => a.time - b.time);

        if (parsed.length === 0) {
            return 0;
        }


        // Always start with 1 session if there's at least one valid alert
        let sessionCount = 1;

        for (let i = 1; i < parsed.length; i++) {
            const gap = parsed[i].time - parsed[i - 1].time;

            // If the gap is larger than the threshold, it's a new session
            if (gap > thresholdMs) {
                sessionCount++;
            }
        }

        return sessionCount;
    } catch (error) {
        return 0;
    }
}

/**
 * Gets the total number of raw alerts registered for a device.
 */
export async function getTotalAlertCount(deviceId: string): Promise<number> {
    try {
        const result = await db.select({
            count: sql<number>`count(*)`
        })
            .from(alerts)
            .where(eq(alerts.deviceId, deviceId));

        return Number(result[0]?.count || 0);
    } catch (error) {
        return 0;
    }
}

export interface AlertSession {
    startTime: number;
    endTime: number;
    durationMinutes: number;
    avgVoltage: number;
    avgCurrent: number;
    avgPower: number;
    count: number;
    origStart: string;
    origEnd: string;
}

/**
 * Gets detailed alert session objects.
 */
export async function getDetailedAlertSessions(deviceId: string, thresholdMs: number = 60000): Promise<AlertSession[]> {
    try {
        const allAlerts = await db.select()
            .from(alerts)
            .where(eq(alerts.deviceId, deviceId));

        if (allAlerts.length === 0) return [];

        // Helper to parse custom "DD/MM/YY HH:MM:SS AM/PM" format
        const parseDate = (val: string): number => {
            if (!val) return NaN;
            try {
                const parts = val.trim().split(/\s+/);
                if (parts.length >= 2) {
                    const dateParts = parts[0].split('/');
                    const timeParts = parts[1].split(':');
                    let ampm = parts[2];

                    if (dateParts.length === 3 && timeParts.length >= 2) {
                        const day = parseInt(dateParts[0]);
                        const month = parseInt(dateParts[1]) - 1;
                        let year = parseInt(dateParts[2]);
                        if (year < 100) year += 2000;

                        let hours = parseInt(timeParts[0]);
                        const minutes = parseInt(timeParts[1]);
                        const seconds = timeParts[2] ? parseInt(timeParts[2]) : 0;

                        if (ampm === 'PM' && hours < 12) hours += 12;
                        if (ampm === 'AM' && hours === 12) hours = 0;

                        const d = new Date(year, month, day, hours, minutes, seconds);
                        if (!isNaN(d.getTime())) return d.getTime();
                    }
                }
            } catch (e) { }
            return new Date(val).getTime();
        };

        const parsed = allAlerts
            .map(a => ({
                ...a,
                parsedTime: parseDate(a.createdAt)
            }))
            .filter(a => !isNaN(a.parsedTime))
            .sort((a, b) => a.parsedTime - b.parsedTime);

        if (parsed.length === 0) return [];

        const sessions: AlertSession[] = [];
        let currentSession: any[] = [parsed[0]];

        for (let i = 1; i < parsed.length; i++) {
            const gap = parsed[i].parsedTime - parsed[i - 1].parsedTime;

            if (gap <= thresholdMs) {
                currentSession.push(parsed[i]);
            } else {
                sessions.push(summarizeDetailedSession(currentSession));
                currentSession = [parsed[i]];
            }
        }
        sessions.push(summarizeDetailedSession(currentSession));

        return sessions.reverse(); // Newest first
    } catch (error) {
        return [];
    }
}

function summarizeDetailedSession(alertsInSession: any[]): AlertSession {
    const start = alertsInSession[0];
    const end = alertsInSession[alertsInSession.length - 1];

    const startTime = alertsInSession[0].parsedTime;
    const endTime = alertsInSession[alertsInSession.length - 1].parsedTime;

    const sumV = alertsInSession.reduce((acc, curr) => acc + (curr.voltage || 0), 0);
    const sumI = alertsInSession.reduce((acc, curr) => acc + (curr.current || 0), 0);
    const sumP = alertsInSession.reduce((acc, curr) => acc + (curr.power || 0), 0);

    return {
        startTime,
        endTime,
        durationMinutes: Math.max(1, Math.round((endTime - startTime) / 60000)),
        avgVoltage: Number((sumV / alertsInSession.length).toFixed(1)),
        avgCurrent: Number((sumI / alertsInSession.length).toFixed(2)),
        avgPower: Number((sumP / alertsInSession.length).toFixed(1)),
        count: alertsInSession.length,
        origStart: `${start.date} ${start.time}`,
        origEnd: `${end.date} ${end.time}`
    };
}
