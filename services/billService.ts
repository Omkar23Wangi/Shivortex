import { and, desc, eq } from 'drizzle-orm';
import { db } from '../db';
import { bills, powerCptDayData } from '../db/schema';

/**
 * Calculates monthly statistics (Average Voltage, Current, and units) for a given month and year.
 * If month and year are not provided, defaults to the current month and year.
 */
export async function getMonthlyStats(deviceId: string, month?: number, year?: number) {
    try {
        const now = new Date();
        const targetMonth = month !== undefined ? month : now.getMonth();
        const targetYear = year !== undefined ? year : now.getFullYear();

        // 1. Fetch records for this device
        const records = await db.select()
            .from(powerCptDayData)
            .where(eq(powerCptDayData.deviceId, deviceId))
            .orderBy(desc(powerCptDayData.createdAt))
            .limit(365); // Fetch up to a year of daily records to cover older months

        if (records.length === 0) return { meanVoltage: 0, meanCurrent: 0, meanPower: 0, units: 0, usageMinutes: 0 };

        let totalKWh = 0;
        let totalVoltage = 0;
        let totalCurrent = 0;
        let totalPower = 0;
        let totalUsageMins = 0;
        let recordsFound = 0;

        records.forEach(record => {
            const recordDate = new Date(record.createdAt);
            let isTargetMonth = false;

            if (!isNaN(recordDate.getTime())) {
                isTargetMonth = recordDate.getMonth() === targetMonth && recordDate.getFullYear() === targetYear;
            }

            if (!isTargetMonth && record.date) {
                const parts = record.date.split(/[-/]/);
                if (parts.length === 3) {
                    const d = parseInt(parts[0]);
                    const m = parseInt(parts[1]);
                    const y = parseInt(parts[2]);
                    if (m === targetMonth + 1 && (y === targetYear || y === targetYear - 2000)) {
                        isTargetMonth = true;
                    }
                }
            }

            if (isTargetMonth) {
                const durationMins = record.usageMinutes || 1440;
                const dailyKWh = (Math.abs(record.meanPower || 0) * (durationMins / 60)) / 1000;
                totalKWh += dailyKWh;
                totalVoltage += record.meanVoltage || 0;
                totalCurrent += record.meanCurrent || 0;
                totalPower += record.meanPower || 0;
                totalUsageMins += durationMins;
                recordsFound++;
            }
        });

        if (recordsFound === 0) return { meanVoltage: 0, meanCurrent: 0, meanPower: 0, units: 0, usageMinutes: 0 };

        return {
            meanVoltage: totalVoltage / recordsFound,
            meanCurrent: totalCurrent / recordsFound,
            meanPower: totalPower / recordsFound,
            units: totalKWh,
            usageMinutes: totalUsageMins
        };
    } catch (error) {
        return { meanVoltage: 0, meanCurrent: 0, meanPower: 0, units: 0, usageMinutes: 0 };
    }
}

/**
 * Projects total units for the month based on average of recorded days.
 */
export function getPredictedMonthlyUnits(currentUnits: number) {
    const now = new Date();
    const dayOfMonth = now.getDate();
    const totalDaysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();


    if (currentUnits <= 0) return 0;
    const averageDailyUsage = currentUnits / Math.max(1, dayOfMonth);
    return averageDailyUsage * totalDaysInMonth;
}
export function calculatePredictedBill(units: number) {
    const cleanUnits = Math.max(0, units);
    if (cleanUnits === 0) return 0;
    if (cleanUnits <= 100) {
        return cleanUnits * 4.5;
    } else if (cleanUnits <= 300) {
        return (100 * 4.5) + ((cleanUnits - 100) * 7.5);
    } else {
        return (100 * 4.5) + (200 * 7.5) + ((cleanUnits - 300) * 10.5);
    }
}

/**
 * Calculates the usage cost only (slabs + tax) without the fixed service charge.
 * Suitable for individual days or rows in a report.
 */
export function calculateUsageCost(units: number) {
    const usageCost = calculatePredictedBill(units);
    if (usageCost === 0) return 0;
    const tax = usageCost * 0.05; // 5% Electricity Duty/Tax
    return usageCost + tax;
}

/**
 * Calculates the final monthly bill including usage, FIXED service charges, and taxes.
 * Suitable ONLY for the total monthly summary.
 */
export function calculateTotalMonthlyBill(units: number) {
    const costWithTax = calculateUsageCost(units);
    if (costWithTax === 0) return 0;

    const fixedCharge = 50; // Standard monthly service charge
    return costWithTax + fixedCharge;
}


/**
 * Convenience wrapper for the Dashboard to get just units consumed this month.
 */
export async function getMonthlyConsumption(deviceId: string) {
    const stats = await getMonthlyStats(deviceId);
    return stats.units;
}
/**
 * Reconciles monthly bills for a device by checking previous months 
 * and generating missing bill records in the `bills` table.
 */
export async function reconcileMonthlyBills(deviceId: string) {
    try {
        const now = new Date();
        const currentMonth = now.getMonth();
        const currentYear = now.getFullYear();

        const monthNames = [
            "January", "February", "March", "April", "May", "June",
            "July", "August", "September", "October", "November", "December"
        ];

        // Check last 6 months
        for (let i = 1; i <= 6; i++) {
            const targetDate = new Date(currentYear, currentMonth - i, 1);
            const targetM = targetDate.getMonth();
            const targetY = targetDate.getFullYear();
            const monthName = monthNames[targetM];

            // 1. Check if bill already exists (using month name)
            const existingBill = await db.select()
                .from(bills)
                .where(and(
                    eq(bills.device_id, deviceId),
                    eq(bills.month, monthName),
                    eq(bills.year, targetY)
                ))
                .limit(1);

            if (existingBill.length > 0) continue;

            // 2. Fetch stats for that month
            const stats = await getMonthlyStats(deviceId, targetM, targetY);

            if (stats.units > 0) {
                // 3. Calculate bill and round to 2 decimal places
                const amount = Number(calculateUsageCost(stats.units).toFixed(2));
                const units = Number(stats.units.toFixed(2));

                // 4. Insert into bills table
                await db.insert(bills).values({
                    device_id: deviceId,
                    amount: amount,
                    units: units,
                    month: monthName,
                    year: targetY,
                    createdAt: new Date().toISOString().replace('T', ' ').split('.')[0] // YYYY-MM-DD HH:MM:SS
                });
            }
        }
    } catch (error) {
        console.error("Error in reconcileMonthlyBills:", error);
    }
}
