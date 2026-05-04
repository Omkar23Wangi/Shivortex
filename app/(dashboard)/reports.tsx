import { useUser } from "@clerk/expo";
import { and, desc, eq, ilike, or } from 'drizzle-orm';

import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import {
    AlertTriangle,
    BarChart3,
    ChevronDown,
    Cpu,
    Smartphone,
    Users,
} from 'lucide-react-native';
import React, { useCallback, useEffect, useState } from 'react';
import {
    ActivityIndicator,
    Image,
    Modal,
    ScrollView,

    StyleSheet,
    Text,
    TouchableOpacity,
    View,
    useWindowDimensions
} from 'react-native';
import ReportsChart from '../../components/ReportsChart';
import { Colors } from '../../constants/Colors';
import { useDevices } from '../../context/DeviceContext';
import { db } from '../../db';
import {
    friends,
    powerCptDayData,
    powerCptHoursData,
    powerCptMonthData,
    users as usersTable
} from '../../db/schema';

import { AlertSession, getDetailedAlertSessions } from "../../services/alertService";
import { calculateUsageCost, reconcileMonthlyBills } from "../../services/billService";

type MetricType = 'voltage' | 'current' | 'units' | 'bill';
type FilterType = 'daily' | 'weekly' | 'monthly';

export default function ReportsScreen() {
    const { width } = useWindowDimensions();
    const { currentDeviceId, ownedDevices, sharedDevices } = useDevices();
    const router = useRouter();

    const [loading, setLoading] = useState(true);
    const [stats, setStats] = useState<any[]>([]);
    const [activeMetric, setActiveMetric] = useState<MetricType>('units');
    const [filter, setFilter] = useState<FilterType>('daily');
    const [members, setMembers] = useState<any[]>([]);
    const [recentAlerts, setRecentAlerts] = useState<AlertSession[]>([]);
    const [showMembersModal, setShowMembersModal] = useState(false);
    const [showAllAlerts, setShowAllAlerts] = useState(false);
    const [showOwnedModal, setShowOwnedModal] = useState(false);
    const [showSharedModal, setShowSharedModal] = useState(false);

    const [userMap, setUserMap] = useState<Record<string, { name: string, avatar: string | null }>>({});

    const { user } = useUser();


    const isOwned = ownedDevices.some((d: any) => d.deviceId === currentDeviceId || d.device_id === currentDeviceId);
    const sharedRecord = sharedDevices.find((d: any) => (d.deviceId === currentDeviceId) || (d.device_id === currentDeviceId));
    const currentUserEmail = user?.primaryEmailAddress?.emailAddress;

    const ownerEmail = isOwned
        ? (currentUserEmail ? `${currentUserEmail} (You)` : 'You (Owner)')
        : (sharedRecord?.owner_email || 'Unknown Owner');

    const getDisplayName = (email: string | null | undefined, suffix = '') => {
        if (!email) return 'Unknown';
        const info = userMap[email.toLowerCase()];
        return info?.name ? `${info.name}${suffix}` : `${email}${suffix}`;
    };

    const getUserAvatar = (email: string | null | undefined) => {
        if (!email) return null;
        return userMap[email.toLowerCase()]?.avatar || null;
    };



    const fetchUsageData = useCallback(async () => {
        if (!currentDeviceId) return;
        let data: any[] = [];

        try {
            if (filter === 'daily') {
                data = await db.select().from(powerCptHoursData)
                    .where(eq(powerCptHoursData.deviceId, currentDeviceId))
                    .orderBy(desc(powerCptHoursData.id)).limit(24);
            } else if (filter === 'weekly') {
                data = await db.select().from(powerCptDayData)
                    .where(eq(powerCptDayData.deviceId, currentDeviceId))
                    .orderBy(desc(powerCptDayData.id)).limit(30); // Show full month if available for easier reconciliation
            } else {
                // Fetch existing monthly aggregations
                const monthRows = await db.select().from(powerCptMonthData)
                    .where(eq(powerCptMonthData.deviceId, currentDeviceId))
                    .orderBy(desc(powerCptMonthData.id)).limit(24);

                // Fetch daily data for potential missing or inconsistent months
                const dayRows = await db.select().from(powerCptDayData)
                    .where(eq(powerCptDayData.deviceId, currentDeviceId))
                    .orderBy(desc(powerCptDayData.id)).limit(365); // Fetch enough for a year if possible

                const nowDate = new Date();
                const currentMonthKey = `${(nowDate.getMonth() + 1).toString().padStart(2, '0')}/${nowDate.getFullYear().toString().slice(-2)}`;

                // Group daily data by month, ensuring unique days to avoid double-counting
                const dailyStatsByMonth: Record<string, { totalUnits: number, meanVoltage: number, meanCurrent: number, meanPower: number, usageMinutes: number, count: number }> = {};
                const seenDays = new Set<string>(); // Use normalized date keys for strict deduplication

                dayRows.forEach(d => {
                    const dt = parseDate(d.date || d.createdAt);
                    if (isNaN(dt.getTime())) return;

                    // Normalize the day/month/year for strict deduplication (DD/MM/YY)
                    const normDay = dt.getDate().toString().padStart(2, '0');
                    const normMonth = (dt.getMonth() + 1).toString().padStart(2, '0');
                    const normYear = dt.getFullYear().toString().slice(-2);
                    const dayKey = `${normDay}/${normMonth}/${normYear}`;

                    if (seenDays.has(dayKey)) return;
                    seenDays.add(dayKey);

                    const monthKey = `${normMonth}/${normYear}`; // Consistently use MM/YY for month grouping

                    if (!dailyStatsByMonth[monthKey]) {
                        dailyStatsByMonth[monthKey] = { totalUnits: 0, meanVoltage: 0, meanCurrent: 0, meanPower: 0, usageMinutes: 0, count: 0 };
                    }
                    const stats = dailyStatsByMonth[monthKey];
                    const durationMins = d.usageMinutes || 1440;
                    const dailyUnits = ((d.meanPower || 0) * (durationMins / 60)) / 1000;

                    stats.totalUnits += dailyUnits;
                    stats.meanVoltage += d.meanVoltage || 0;
                    stats.meanCurrent += d.meanCurrent || 0;
                    stats.meanPower += d.meanPower || 0;
                    stats.usageMinutes += durationMins;
                    stats.count += 1;
                });

                // Combine monthRows with daily-aggregated data
                const monthKeys = new Set([...monthRows.map(r => {
                    // Normalize DB keys to MM/YY
                    const parts = (r.month || '').split('/');
                    if (parts.length === 2) {
                        const mm = parts[0].padStart(2, '0');
                        const yy = parts[1].length > 2 ? parts[1].slice(-2) : parts[1];
                        return `${mm}/${yy}`;
                    }
                    return r.month;
                }), ...Object.keys(dailyStatsByMonth)]);

                const finalRows: any[] = [];

                monthKeys.forEach(mKey => {
                    const dbRow = monthRows.find(r => {
                        const parts = (r.month || '').split('/');
                        if (parts.length === 2) {
                            const mm = parts[0].padStart(2, '0');
                            const yy = parts[1].length > 2 ? parts[1].slice(-2) : parts[1];
                            return `${mm}/${yy}` === mKey;
                        }
                        return r.month === mKey;
                    });
                    const dayStats = dailyStatsByMonth[mKey];

                    if (dayStats && dayStats.count > 0) {
                        // Prefer daily-aggregated data if available for consistency with weekly view
                        finalRows.push({
                            month: mKey,
                            meanVoltage: dayStats.meanVoltage / dayStats.count,
                            meanCurrent: dayStats.meanCurrent / dayStats.count,
                            meanPower: dayStats.meanPower / dayStats.count,
                            usageMinutes: dayStats.usageMinutes,
                            units: dayStats.totalUnits,
                            isCurrentMonth: mKey === currentMonthKey,
                        });
                    } else if (dbRow) {
                        finalRows.push({
                            ...dbRow,
                            isCurrentMonth: mKey === currentMonthKey,
                        });
                    }
                });

                const parseMonthKey = (m: string) => {
                    if (!m) return 0;
                    const parts = m.split('/');
                    if (parts.length !== 2) return 0;
                    const [mm, yyStr] = parts;
                    let year = parseInt(yyStr);
                    if (year < 100) year += 2000;
                    return new Date(year, parseInt(mm) - 1, 1).getTime();
                };
                // Explicitly sort newest first
                data = finalRows.sort((a: any, b: any) => {
                    return parseMonthKey(b.month) - parseMonthKey(a.month);
                });
            }
            setStats(data);
        } catch (e) {

        }
    }, [currentDeviceId, filter]);

    const fetchMembers = useCallback(async () => {
        if (!currentDeviceId) return;
        try {
            const result = await db.select()
                .from(friends)
                .where(and(
                    eq(friends.deviceId, currentDeviceId),
                    eq(friends.status, 'accepted')
                ));
            setMembers(result);

            if (result.length > 0) {
                const emails = result.map((m: any) => m.friend_email).filter(Boolean);
                const ownerEmails = result.map((m: any) => m.owner_email).filter(Boolean);
                const allEmails = [...new Set([...emails, ...ownerEmails])];

                if (allEmails.length > 0) {
                    const conditions = allEmails.map(e => ilike(usersTable.email, e));
                    const userRows = await db.select({ email: usersTable.email, name: usersTable.name, avatar: usersTable.avatar_url })
                        .from(usersTable)
                        .where(allEmails.length === 1 ? conditions[0] : or(...conditions));
                    const uMap: Record<string, { name: string, avatar: string | null }> = {};
                    userRows.forEach(u => {
                        if (u.email) uMap[u.email.toLowerCase()] = { name: u.name || '', avatar: u.avatar || null };
                    });
                    setUserMap(uMap);
                }

            }
        } catch (e) {

        }
    }, [currentDeviceId]);


    const fetchAlerts = useCallback(async () => {
        if (!currentDeviceId) return;
        try {
            const result = await getDetailedAlertSessions(currentDeviceId);
            setRecentAlerts(result); // Store all sessions; UI slices to 5 by default
        } catch (e) {

        }
    }, [currentDeviceId]);

    const fetchAllData = useCallback(async () => {
        setLoading(true);
        try {
            await Promise.all([
                fetchUsageData(),
                fetchMembers(),
                fetchAlerts()
            ]);
        } catch (error) {

        } finally {
            setLoading(false);
        }
    }, [fetchUsageData, fetchMembers, fetchAlerts]);

    useEffect(() => {
        if (currentDeviceId) {
            reconcileMonthlyBills(currentDeviceId); // Sync monthly bills in background
            fetchAllData();
        }
    }, [currentDeviceId, activeMetric, filter, fetchAllData]);


    const getMetricValue = (item: any) => {
        // Use explicitly calculated units if available (e.g. from our new monthly aggregation), 
        // otherwise calculate on the fly.
        let units = item.units;
        if (units === undefined) {
            // For daily records (weekly filter), default to 24h (1440m) if usageMinutes is missing
            const defaultMins = (filter === 'weekly' ? 1440 : 60);
            const usageHours = (item.usageMinutes || defaultMins) / 60;
            units = ((item.meanPower || 0) * usageHours) / 1000;
        }

        switch (activeMetric) {
            case 'voltage': return `${(item.meanVoltage || 0).toFixed(1)} V`;
            case 'current': return `${(item.meanCurrent || 0).toFixed(2)} A`;
            case 'units': return `${units.toFixed(2)} Units`;
            case 'bill': return `₹${calculateUsageCost(units).toFixed(2)}`;
            default: return '0';
        }
    };

    const getMetricLabelOnly = () => {
        switch (activeMetric) {
            case 'voltage': return 'VOLTAGE';
            case 'current': return 'CURRENT';
            case 'units': return 'UNITS';
            case 'bill': return 'BILL';
        }
    };

    const getLabel = (item: any) => {
        const now = new Date();

        if (filter === 'daily') {
            const date = parseDate(item.date || item.createdAt);

            if (item.hour && (item.hour.includes('am') || item.hour.includes('pm') || item.hour.includes('-'))) {
                return item.hour;
            }

            if (isNaN(date.getTime())) return item.hour || '---';

            let hourValue = date.getHours();
            if (item.hour !== undefined) hourValue = parseInt(item.hour);

            const startDate = new Date(date);
            startDate.setHours(hourValue, 0, 0, 0);
            const startStr = startDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true });
            const endDate = new Date(startDate.getTime() + 60 * 60 * 1000);
            const endStr = endDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true });
            return `${startStr} - ${endStr}`;

        } else if (filter === 'weekly') {
            const date = parseDate(item.date || item.createdAt);
            if (isNaN(date.getTime())) return item.date || '---';
            return date.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' });

        } else {
            const monthVal = item.month || '';
            if (!monthVal) return '---';
            const [mm, yyStr] = monthVal.split('/');
            let year = parseInt(yyStr || '0');
            if (year < 100) year += 2000;
            const monthDate = new Date(year, parseInt(mm || '1') - 1, 1);
            // Show full month name and 4-digit year as requested
            return monthDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
        }
    };

    const groupDataByDate = (data: any[]) => {
        const groups: { [key: string]: any[] } = {};
        data.forEach(item => {
            const dt = parseDate(item.date || item.createdAt || item.month);
            const dateStr = dt.toLocaleDateString('en-GB'); // DD/MM/YYYY
            if (!groups[dateStr]) groups[dateStr] = [];
            groups[dateStr].push(item);
        });

        Object.keys(groups).forEach(date => {
            groups[date].sort((a, b) => {
                const da = parseDate(a.date || a.createdAt).getTime();
                const db = parseDate(b.date || b.createdAt).getTime();
                return db - da; // Newest first
            });
        });

        return groups;
    };

    const parseDate = (val: string) => {
        if (!val) return new Date();

        if (val.match(/^\d{4}-\d{2}-\d{2}/)) return new Date(val);

        const mmYYMatch = val.match(/^(\d{2})\/(\d{2})$/);
        if (mmYYMatch) {
            const m = parseInt(mmYYMatch[1]) - 1;
            let y = parseInt(mmYYMatch[2]);
            if (y < 100) y += 2000;
            return new Date(y, m, 1);
        }

        const parts = val.split(/\s+/);
        const sep = parts[0].includes('/') ? '/' : '-';
        const dateParts = parts[0].split(sep);

        if (parts.length >= 2) {
            const timeParts = parts[1].split(':');

            if (dateParts.length === 3 && timeParts.length >= 2) {
                let d, m, y;
                if (sep === '/') {
                    d = parseInt(dateParts[0]);
                    m = parseInt(dateParts[1]) - 1;
                    y = parseInt(dateParts[2]);
                } else {
                    y = parseInt(dateParts[0]);
                    m = parseInt(dateParts[1]) - 1;
                    d = parseInt(dateParts[2]);
                }

                if (y < 100) y += 2000;

                let h = parseInt(timeParts[0]);
                const mm = parseInt(timeParts[1]);
                const ss = timeParts.length > 2 ? parseInt(timeParts[2]) : 0;

                if (parts.length >= 3) {
                    const ampm = parts[2].toUpperCase();
                    if (ampm.includes('PM') && h < 12) h += 12;
                    else if (ampm.includes('AM') && h === 12) h = 0;
                }

                return new Date(y, m, d, h, mm, ss);
            }
        } else if (dateParts.length === 3) {
            // Handle DD/MM/YY or YYYY-MM-DD without time part
            let d, m, y;
            if (sep === '/') {
                d = parseInt(dateParts[0]);
                m = parseInt(dateParts[1]) - 1;
                y = parseInt(dateParts[2]);
            } else {
                y = parseInt(dateParts[0]);
                m = parseInt(dateParts[1]) - 1;
                d = parseInt(dateParts[2]);
            }
            if (y < 100) y += 2000;
            return new Date(y, m, d);
        }
        return new Date(val);
    };

    const renderDateBlocks = (groupedData: { [key: string]: any[] }, type: 'metric' | 'usage') => {
        return Object.keys(groupedData).map(date => (
            <View key={date} style={styles.dateGroup}>
                <View style={styles.dateHeaderBlock}>
                    <Text style={styles.dateHeaderText}>{date}</Text>
                </View>

                <View style={styles.tableHeader}>
                    <Text style={styles.tableHeaderLabel}>TIME SEGMENT</Text>
                    <Text style={styles.tableHeaderLabel}>
                        {type === 'metric' ? getMetricLabelOnly() : 'ACTIVE (MIN)'}
                    </Text>
                </View>

                {groupedData[date].map((item, idx) => (
                    <View key={idx} style={styles.tableRow}>
                        <Text style={styles.rowTime}>{getLabel(item)}</Text>
                        <Text style={styles.rowValue}>
                            {type === 'metric' ? getMetricValue(item) : `${item.usageMinutes || 0} min`}
                        </Text>
                    </View>
                ))}
            </View>
        ));
    };

    const statBoxWidth = width > 500 ? '23%' : '48%';

    return (
        <View style={styles.mainContainer}>
            {!currentDeviceId ? (
                <View style={styles.emptyStateContainer}>
                    <View style={styles.emptyState}>
                        <BarChart3 size={48} color={Colors.textDim} />
                        <Text style={styles.emptyStateTitle}>No Device Connected</Text>
                        <Text style={styles.emptyStateText}>
                            Please connect a device to see your power consumption and bill
                            details.
                        </Text>
                        <TouchableOpacity
                            style={styles.connectButton}
                            onPress={() => router.push("/(dashboard)/add-device")}
                        >
                            <LinearGradient
                                colors={Colors.gradient}
                                style={styles.buttonGradient}
                            >
                                <Text style={styles.connectButtonText}>Connect Device</Text>
                            </LinearGradient>
                        </TouchableOpacity>
                    </View>
                </View>
            ) : (
                <ScrollView style={styles.container} contentContainerStyle={styles.content}>

                    {/* Device Connectivity Stats */}
                    <View style={styles.statsGrid}>
                        <TouchableOpacity
                            style={[styles.statBox, { width: statBoxWidth }]}
                            onPress={() => setShowOwnedModal(true)}
                        >
                            <Smartphone size={24} color={Colors.primary} />
                            <Text style={styles.statValue}>{ownedDevices.length}</Text>
                            <Text style={styles.statLabel}>Owned</Text>
                            <ChevronDown size={14} color={Colors.primary} style={styles.chevron} />
                        </TouchableOpacity>
                        <TouchableOpacity
                            style={[styles.statBox, { width: statBoxWidth }]}
                            onPress={() => setShowSharedModal(true)}
                        >
                            <Users size={24} color={Colors.secondary} />
                            <Text style={styles.statValue}>{members.length}</Text>
                            <Text style={styles.statLabel}>Shared</Text>
                            <ChevronDown size={14} color={Colors.secondary} style={styles.chevron} />
                        </TouchableOpacity>
                        <TouchableOpacity
                            style={[styles.statBox, styles.membersBox, { width: statBoxWidth }]}
                            onPress={() => setShowMembersModal(true)}
                        >
                            <Users size={24} color={Colors.primary} />
                            <Text style={styles.statValue}>{members.length + 1}</Text>
                            <Text style={styles.statLabel}>Members</Text>
                            <ChevronDown size={14} color={Colors.primary} style={styles.chevron} />
                        </TouchableOpacity>
                        <View style={[styles.statBox, { width: statBoxWidth }]}>
                            <Cpu size={24} color={Colors.secondary} />
                            <Text style={styles.statValue} numberOfLines={1}>{currentDeviceId || 'None'}</Text>
                            <Text style={styles.statLabel}>Active ID</Text>
                        </View>
                    </View>

                    {/* Metric Selector Tabs */}
                    <View style={[styles.metricTabs, { padding: width > 400 ? 6 : 4 }]}>
                        {(['voltage', 'current', 'units', 'bill'] as MetricType[]).map((m) => (
                            <TouchableOpacity
                                key={m}
                                style={[styles.metricTab, activeMetric === m && styles.metricTabActive]}
                                onPress={() => setActiveMetric(m)}
                            >
                                <Text style={[
                                    styles.metricTabText,
                                    activeMetric === m && styles.metricTabTextActive,
                                    { fontSize: width > 350 ? 12 : 10 }
                                ]}>
                                    {m.charAt(0).toUpperCase() + m.slice(1)}
                                </Text>
                            </TouchableOpacity>
                        ))}
                    </View>

                    {/* Filter Selector */}
                    <View style={styles.filterContainer}>
                        {(['daily', 'weekly', 'monthly'] as FilterType[]).map((f) => (
                            <TouchableOpacity
                                key={f}
                                style={[styles.filterBtn, filter === f && styles.filterBtnActive]}
                                onPress={() => setFilter(f)}
                            >
                                <Text style={[
                                    styles.filterBtnText,
                                    filter === f && styles.filterBtnTextActive,
                                    { fontSize: width > 351 ? 12 : 10 }
                                ]}>
                                    {f.charAt(0).toUpperCase() + f.slice(1)}
                                </Text>
                            </TouchableOpacity>
                        ))}
                    </View>

                    {/* 1. Metric Report Card */}
                    <View style={[styles.card, { paddingBottom: 10 }]}>
                        <View style={styles.cardHeader}>
                            <BarChart3 size={20} color={Colors.primary} />
                            <Text style={styles.cardTitle}>{filter.toUpperCase()} AVG {getMetricLabelOnly()}</Text>
                        </View>

                        {loading ? (
                            <ActivityIndicator color={Colors.primary} style={{ marginVertical: 40 }} />
                        ) : stats.length > 0 ? (
                            filter === 'daily' ? (
                                renderDateBlocks(groupDataByDate(stats), 'metric')
                            ) : (
                                (() => {
                                    const seen = new Set<string>();
                                    return stats
                                        .filter(item => {
                                            const label = getLabel(item);
                                            if (seen.has(label)) return false;
                                            seen.add(label);
                                            return true;
                                        })
                                        .map((item, idx) => (
                                            <View key={idx} style={styles.simpleRow}>
                                                <Text style={styles.rowTime}>{getLabel(item)}</Text>
                                                <Text style={styles.rowValue}>{getMetricValue(item)}</Text>
                                            </View>
                                        ));
                                })()
                            )
                        ) : (
                            <Text style={styles.emptyText}>No data logs found for this period.</Text>
                        )}
                    </View>

                    {/* 2. Standalone Chart */}
                    <View style={{ marginVertical: 10 }}>
                        {!loading && stats.length > 0 && (
                            <ReportsChart data={stats} activeMetric={activeMetric} filter={filter} />
                        )}
                    </View>

                    {/* 3. Device Active Usage Card */}
                    <View style={styles.card}>
                        <View style={styles.cardHeader}>
                            <Smartphone size={20} color={Colors.primary} />
                            <Text style={styles.cardTitle}>Device Active Usage</Text>
                        </View>

                        {loading ? (
                            <ActivityIndicator color={Colors.primary} style={{ marginVertical: 40 }} />
                        ) : stats.length > 0 ? (
                            filter === 'daily' ? (
                                renderDateBlocks(groupDataByDate(stats), 'usage')
                            ) : (
                                (() => {
                                    const seen2 = new Set<string>();
                                    return stats
                                        .filter(item => {
                                            const label = getLabel(item);
                                            if (seen2.has(label)) return false;
                                            seen2.add(label);
                                            return true;
                                        })
                                        .map((item, idx) => (
                                            <View key={idx} style={styles.simpleRow}>
                                                <Text style={styles.rowTime}>{getLabel(item)}</Text>
                                                <Text style={styles.rowValue}>
                                                    {item.usageMinutes > 60
                                                        ? `${(item.usageMinutes / 60).toFixed(1)} hrs`
                                                        : `${item.usageMinutes || 0} min`}
                                                </Text>
                                            </View>
                                        ));
                                })()
                            )
                        ) : (
                            <Text style={styles.emptyText}>No usage statistics available.</Text>
                        )}
                    </View>

                    {/* Alert Frequency Header */}
                    <View style={[styles.card, styles.alertsCard]}>
                        <View style={styles.cardHeader}>
                            <AlertTriangle size={20} color={Colors.error} />
                            <Text style={styles.cardTitle}>Recent Alerts & Occurrences</Text>
                        </View>

                        {recentAlerts.length > 0 ? (
                            <>
                                {(showAllAlerts ? recentAlerts : recentAlerts.slice(0, 5)).map((alert, idx) => (
                                    <View key={idx} style={styles.alertItem}>
                                        <View style={[styles.alertDot, { backgroundColor: Colors.error }]} />
                                        <View style={styles.alertContent}>
                                            <Text style={styles.alertTime}>{alert.origStart}</Text>
                                            <View style={styles.alertMeta}>
                                                <Text style={styles.alertDuration}>Duration: {alert.durationMinutes} mins</Text>
                                                <Text style={styles.alertCount}>{alert.count} hits</Text>
                                            </View>
                                            <Text style={styles.alertDetails}>
                                                Avg: {alert.avgVoltage}V | {alert.avgCurrent}A | {alert.avgPower}W
                                            </Text>
                                        </View>
                                    </View>
                                ))}
                                {recentAlerts.length > 5 && (
                                    <TouchableOpacity
                                        style={styles.showMoreBtn}
                                        onPress={() => setShowAllAlerts(prev => !prev)}
                                    >
                                        <Text style={styles.showMoreText}>
                                            {showAllAlerts ? 'Show Less ▲' : `Show More (${recentAlerts.length - 5} more) ▼`}
                                        </Text>
                                    </TouchableOpacity>
                                )}
                            </>
                        ) : (
                            <Text style={styles.emptyText}>Great! No critical alerts detected recently.</Text>
                        )}
                    </View>
                </ScrollView>
            )}

            {/* Members Modal - shows owner on top + all members */}
            <Modal visible={showMembersModal} transparent={true} animationType="fade" onRequestClose={() => setShowMembersModal(false)}>
                <View style={styles.modalOverlay}>
                    <View style={styles.modalContent}>
                        <View style={styles.modalHeader}>
                            <Text style={styles.modalTitle}>Device Members</Text>
                            <TouchableOpacity onPress={() => setShowMembersModal(false)}>
                                <Text style={styles.closeBtn}>Close</Text>
                            </TouchableOpacity>
                        </View>
                        <Text style={styles.modalSub}>All users with access to: {currentDeviceId}</Text>
                        <ScrollView style={styles.membersList}>
                            {/* Owner always first */}
                            <View style={[styles.memberItem, { borderColor: Colors.primary + '66' }]}>
                                {isOwned && user?.imageUrl ? (
                                    <Image source={{ uri: user.imageUrl }} style={styles.avatarImage} />
                                ) : !isOwned && getUserAvatar(sharedRecord?.owner_email) ? (
                                    <Image source={{ uri: getUserAvatar(sharedRecord?.owner_email)! }} style={styles.avatarImage} />
                                ) : (
                                    <Users size={18} color={Colors.primary} />
                                )}
                                <Text style={styles.memberEmail}>
                                    {isOwned
                                        ? getDisplayName(currentUserEmail, ' (You)')
                                        : getDisplayName(sharedRecord?.owner_email)}
                                </Text>
                                <View style={[styles.badge, { backgroundColor: Colors.primary + '22' }]}>
                                    <Text style={[styles.badgeText, { color: Colors.primary }]}>Owner</Text>
                                </View>
                            </View>

                            {members.length > 0 ? (
                                members.map((m, idx) => (
                                    <View key={idx} style={styles.memberItem}>
                                        {getUserAvatar(m.friend_email) ? (
                                            <Image source={{ uri: getUserAvatar(m.friend_email)! }} style={styles.avatarImage} />
                                        ) : (
                                            <Users size={18} color={Colors.textDim} />
                                        )}
                                        <Text style={styles.memberEmail}>{getDisplayName(m.friend_email)}</Text>
                                        <View style={styles.badge}><Text style={styles.badgeText}>Member</Text></View>
                                    </View>
                                ))

                            ) : (
                                <Text style={styles.emptyText}>No other members added yet.</Text>
                            )}
                        </ScrollView>
                    </View>
                </View>
            </Modal>

            {/* Owned Devices Modal */}
            <Modal visible={showOwnedModal} transparent={true} animationType="fade" onRequestClose={() => setShowOwnedModal(false)}>
                <View style={styles.modalOverlay}>
                    <View style={styles.modalContent}>
                        <View style={styles.modalHeader}>
                            <Text style={styles.modalTitle}>Owned Devices</Text>
                            <TouchableOpacity onPress={() => setShowOwnedModal(false)}>
                                <Text style={styles.closeBtn}>Close</Text>
                            </TouchableOpacity>
                        </View>
                        <Text style={styles.modalSub}>Devices registered under your account</Text>
                        <ScrollView style={styles.membersList}>
                            {ownedDevices.length > 0 ? (
                                ownedDevices.map((d: any, idx: number) => (
                                    <View key={idx} style={[styles.memberItem, d.deviceId === currentDeviceId && { borderColor: Colors.primary + '88' }]}>
                                        <Smartphone size={18} color={d.deviceId === currentDeviceId ? Colors.primary : Colors.textDim} />
                                        <Text style={styles.memberEmail} numberOfLines={1}>{d.deviceId || d.device_id}</Text>
                                        {d.deviceId === currentDeviceId && (
                                            <View style={[styles.badge, { backgroundColor: Colors.primary + '22' }]}>
                                                <Text style={[styles.badgeText, { color: Colors.primary }]}>Active</Text>
                                            </View>
                                        )}
                                    </View>
                                ))
                            ) : (
                                <Text style={styles.emptyText}>No owned devices found.</Text>
                            )}
                        </ScrollView>
                    </View>
                </View>
            </Modal>

            {/* Shared With Me Modal */}
            <Modal visible={showSharedModal} transparent={true} animationType="fade" onRequestClose={() => setShowSharedModal(false)}>
                <View style={styles.modalOverlay}>
                    <View style={styles.modalContent}>
                        <View style={styles.modalHeader}>
                            <Text style={styles.modalTitle}>Shared With</Text>
                            <TouchableOpacity onPress={() => setShowSharedModal(false)}>
                                <Text style={styles.closeBtn}>Close</Text>
                            </TouchableOpacity>
                        </View>
                        <Text style={styles.modalSub}>Users you&apos;ve shared this device with</Text>
                        <ScrollView style={styles.membersList}>
                            {members.length > 0 ? (
                                members.map((m: any, idx: number) => (
                                    <View key={idx} style={styles.memberItem}>
                                        {getUserAvatar(m.friend_email) ? (
                                            <Image source={{ uri: getUserAvatar(m.friend_email)! }} style={styles.avatarImage} />
                                        ) : (
                                            <Users size={18} color={Colors.secondary} />
                                        )}
                                        <Text style={styles.memberEmail} numberOfLines={1}>{getDisplayName(m.friend_email)}</Text>
                                        <View style={[styles.badge, { backgroundColor: Colors.secondary + '22' }]}>
                                            <Text style={[styles.badgeText, { color: Colors.secondary }]}>Shared</Text>
                                        </View>
                                    </View>
                                ))
                            ) : (
                                <Text style={styles.emptyText}>You haven&apos;t shared this device with anyone.</Text>
                            )}
                        </ScrollView>
                    </View>
                </View>
            </Modal>
        </View>
    );
}

const styles = StyleSheet.create({
    mainContainer: {
        flex: 1,
        backgroundColor: Colors.background,
    },
    emptyStateContainer: {
        flex: 1,
        justifyContent: 'center',
        paddingHorizontal: 15,
    },
    emptyState: {
        backgroundColor: Colors.surface,
        borderRadius: 24,
        padding: 40,
        alignItems: "center",
        justifyContent: "center",
        borderWidth: 1,
        borderColor: Colors.border,
    },
    emptyStateTitle: {
        fontSize: 20,
        fontWeight: "800",
        color: Colors.text,
        marginTop: 20,
        marginBottom: 10,
    },
    emptyStateText: {
        fontSize: 14,
        color: Colors.textDim,
        textAlign: "center",
        lineHeight: 20,
        marginBottom: 25,
    },
    connectButton: {
        width: "100%",
        height: 56,
        borderRadius: 16,
        overflow: "hidden",
    },
    buttonGradient: {
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
    },
    connectButtonText: {
        color: "#000",
        fontWeight: "900",
        fontSize: 16,
        letterSpacing: 1,
    },
    container: {
        flex: 1,
    },
    content: {
        padding: 15,
    },
    statsGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'space-between',
        marginBottom: 20,
    },
    statBox: {
        backgroundColor: Colors.surface,
        borderRadius: 20,
        padding: 16,
        alignItems: 'center',
        marginBottom: 12,
        borderWidth: 1,
        borderColor: Colors.border,
    },
    membersBox: {
        borderColor: Colors.primary + '44',
    },
    statValue: {
        fontSize: 18,
        fontWeight: '900',
        color: Colors.text,
        marginTop: 8,
    },
    statLabel: {
        fontSize: 12,
        color: Colors.textDim,
        marginTop: 2,
        fontWeight: '600',
    },
    chevron: {
        position: 'absolute',
        top: 10,
        right: 10,
    },
    metricTabs: {
        flexDirection: 'row',
        backgroundColor: Colors.surface,
        borderRadius: 14,
        marginBottom: 15,
        borderWidth: 1,
        borderColor: Colors.border,
    },
    metricTab: {
        flex: 1,
        paddingVertical: 12,
        alignItems: 'center',
        borderRadius: 10,
    },
    metricTabActive: {
        backgroundColor: Colors.surfaceLight,
    },
    metricTabText: {
        fontWeight: '700',
        color: Colors.textDim,
    },
    metricTabTextActive: {
        color: Colors.primary,
    },
    filterContainer: {
        flexDirection: 'row',
        backgroundColor: Colors.surface,
        borderRadius: 14,
        padding: 4,
        marginBottom: 20,
        borderWidth: 1,
        borderColor: Colors.border,
    },
    filterBtn: {
        flex: 1,
        paddingVertical: 10,
        alignItems: 'center',
        borderRadius: 10,
    },
    filterBtnActive: {
        backgroundColor: Colors.primary,
    },
    filterBtnText: {
        color: Colors.textDim,
        fontWeight: '700',
    },
    filterBtnTextActive: {
        color: '#000',
    },
    card: {
        backgroundColor: Colors.surface,
        borderRadius: 20,
        padding: 24,
        marginBottom: 20,
        borderWidth: 1,
        borderColor: Colors.border,
    },
    cardHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 20,
        paddingBottom: 15,
        borderBottomWidth: 1,
        borderBottomColor: Colors.border,
    },
    cardTitle: {
        fontSize: 16,
        fontWeight: '800',
        color: Colors.text,
        marginLeft: 10,
    },
    dateGroup: {
        marginBottom: 25,
    },
    dateHeaderBlock: {
        backgroundColor: Colors.surfaceLight,
        paddingVertical: 10,
        borderRadius: 12,
        alignItems: 'center',
        marginBottom: 15,
        borderWidth: 1,
        borderColor: Colors.border,
    },
    dateHeaderText: {
        color: Colors.text,
        fontSize: 14,
        fontWeight: '800',
        letterSpacing: 1,
    },
    tableHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        paddingHorizontal: 5,
        marginBottom: 10,
        borderBottomWidth: 1,
        borderBottomColor: 'rgba(255,255,255,0.05)',
        paddingBottom: 8,
    },
    tableHeaderLabel: {
        color: Colors.primary,
        fontSize: 10,
        fontWeight: '800',
        letterSpacing: 0.5,
    },
    tableRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        paddingVertical: 12,
        paddingHorizontal: 5,
        borderBottomWidth: 1,
        borderBottomColor: 'rgba(255,255,255,0.03)',
    },
    rowTime: {
        color: Colors.textDim,
        fontSize: 13,
        fontWeight: '600',
    },
    rowValue: {
        color: Colors.text,
        fontSize: 13,
        fontWeight: '800',
    },
    simpleRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        paddingVertical: 15,
        borderBottomWidth: 1,
        borderBottomColor: 'rgba(255,255,255,0.05)',
    },
    emptyText: {
        textAlign: 'center',
        color: Colors.textDim,
        marginVertical: 20,
        fontSize: 14,
    },
    alertsCard: {
        borderColor: Colors.border,
    },
    alertItem: {
        flexDirection: 'row',
        marginBottom: 20,
        backgroundColor: 'rgba(255,255,255,0.02)',
        padding: 12,
        borderRadius: 15,
    },
    alertDot: {
        width: 10,
        height: 10,
        borderRadius: 5,
        marginTop: 6,
        marginRight: 12,
    },
    alertContent: {
        flex: 1,
    },
    alertTime: {
        fontSize: 14,
        fontWeight: '800',
        color: Colors.text,
        marginBottom: 4,
    },
    alertMeta: {
        flexDirection: 'row',
        marginBottom: 4,
    },
    alertDuration: {
        fontSize: 12,
        color: Colors.error,
        fontWeight: '600',
        marginRight: 15,
    },
    alertCount: {
        fontSize: 12,
        color: Colors.textDim,
    },
    alertDetails: {
        fontSize: 12,
        color: Colors.textDim,
        fontFamily: 'monospace',
    },
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.85)',
        justifyContent: 'flex-end',
    },
    modalContent: {
        backgroundColor: Colors.surface,
        borderTopLeftRadius: 30,
        borderTopRightRadius: 30,
        padding: 24,
        maxHeight: '75%',
        borderTopWidth: 1,
        borderTopColor: Colors.border,
    },
    modalHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 10,
    },
    modalTitle: {
        fontSize: 22,
        fontWeight: '900',
        color: Colors.text,
    },
    modalSub: {
        fontSize: 14,
        color: Colors.textDim,
        marginBottom: 24,
    },
    closeBtn: {
        color: Colors.primary,
        fontWeight: '800',
        fontSize: 16,
    },
    membersList: {
        marginTop: 10,
    },
    memberItem: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: Colors.surfaceLight,
        padding: 16,
        borderRadius: 16,
        marginBottom: 12,
        borderWidth: 1,
        borderColor: Colors.border,
    },
    memberEmail: {
        flex: 1,
        marginLeft: 12,
        fontSize: 14,
        color: Colors.text,
        fontWeight: '600',
    },
    badge: {
        backgroundColor: Colors.success + '22',
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 8,
    },
    badgeText: {
        color: Colors.success,
        fontSize: 11,
        fontWeight: '800',
    },
    showMoreBtn: {
        marginTop: 12,
        paddingVertical: 10,
        alignItems: 'center',
        borderRadius: 10,
        borderWidth: 1,
        borderColor: Colors.primary + '66',
        backgroundColor: Colors.surfaceLight,
    },
    showMoreText: {
        color: Colors.primary,
        fontSize: 13,
        fontWeight: '700',
        letterSpacing: 0.5,
    },
    avatarImage: {
        width: 24,
        height: 24,
        borderRadius: 12,
    },
});
