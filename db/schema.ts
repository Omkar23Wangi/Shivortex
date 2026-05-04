import { boolean, doublePrecision, integer, pgTable, serial, text } from 'drizzle-orm/pg-core';

export const sensorData = pgTable("sensor_data", {
    id: serial("id").primaryKey(),
    deviceId: text("device_id").notNull(),
    voltage: doublePrecision("voltage").notNull(),
    current: doublePrecision("current").notNull(),
    power: doublePrecision("power").notNull(),
    alert: boolean("alert").default(false).notNull(),
    date: text("date").notNull(),
    time: text("time").notNull(),
    createdAt: text("created_at").notNull(),
});

export const powerCptHoursData = pgTable("power_cpt_hours_data", {
    id: serial("id").primaryKey(),
    deviceId: text("device_id").notNull(),
    meanVoltage: doublePrecision("mean_voltage").notNull(),
    meanCurrent: doublePrecision("mean_current").notNull(),
    meanPower: doublePrecision("mean_power").notNull(),
    alertCount: integer("alert_count").default(0).notNull(), // Number of alerts in that hour
    usageMinutes: integer("usage_minutes").default(60),
    date: text("date").notNull(),
    hour: text("hour").notNull(), // Format "HH"
    createdAt: text("created_at").notNull(),
});

export const powerCptDayData = pgTable("power_cpt_day_data", {
    id: serial("id").primaryKey(),
    deviceId: text("device_id").notNull(),
    meanVoltage: doublePrecision("mean_voltage").notNull(),
    meanCurrent: doublePrecision("mean_current").notNull(),
    meanPower: doublePrecision("mean_power").notNull(),
    usageMinutes: integer("usage_minutes").default(1440),
    date: text("date").notNull(),
    createdAt: text("created_at").notNull(),
});

export const powerCptMonthData = pgTable("power_cpt_month_data", {
    id: serial("id").primaryKey(),
    deviceId: text("device_id").notNull(),
    meanVoltage: doublePrecision("mean_voltage").notNull(),
    meanCurrent: doublePrecision("mean_current").notNull(),
    meanPower: doublePrecision("mean_power").notNull(),
    usageMinutes: integer("usage_minutes"), // Added for accurate unit calculation
    month: text("month").notNull(), // Format "MM/YY"
    createdAt: text("created_at").notNull(),
});

export const alerts = pgTable("alerts", {
    id: serial("id").primaryKey(),
    deviceId: text("device_id").notNull(),
    voltage: doublePrecision("voltage").notNull(),
    current: doublePrecision("current").notNull(),
    power: doublePrecision("power").notNull(),
    date: text("date").notNull(),
    time: text("time").notNull(),
    createdAt: text("created_at").notNull(),
});

export const deviceId = pgTable("device_id", {
    id: serial("id").primaryKey(),
    deviceId: text("device_id").notNull(),
    owner: text("owner"), // Stores Clerk User ID, nullable when unclaimed
    email: text("email"), // Nullable when unclaimed
    isOwned: boolean("is_owned").default(false),
    createdAt: text("created_at").notNull(),
});



// New Tables
export const users = pgTable('users', {
    id: serial('id').primaryKey(),
    clerk_id: text('clerk_id').unique(),
    email: text('email').unique(),
    name: text('name'),
    avatar_url: text('avatar_url'),
});

export const friends = pgTable('friends', {
    id: serial('id').primaryKey(),
    deviceId: text('device_id'),
    owner_email: text('owner_email'),
    friend_email: text('friend_email'),
    status: text('status').default('pending'), // pending, accepted
});

export const invitations = pgTable('invitations', {
    id: serial('id').primaryKey(),
    device_id: text('device_id'),
    from_email: text('from_email'),
    to_email: text('to_email'),
    status: text('status').default('pending'), // pending, accepted, rejected
});

export const bills = pgTable('bills', {
    id: serial('id').primaryKey(),
    device_id: text('device_id'),
    amount: doublePrecision('amount'),
    units: doublePrecision('units'),
    month: text('month'),
    year: integer('year'),
    createdAt: text('created_at').notNull(),
});

export const predictions = pgTable('predictions', {
    id: serial('id').primaryKey(),
    device_id: text('device_id'),
    predicted_consumption: doublePrecision('predicted_consumption'),
    predicted_at: text('predicted_at').notNull(),
    reduction_tips: text('reduction_tips'),
    bill_reduction_tips: text('bill_reduction_tips'),
    createdAt: text('created_at').notNull(),
});
