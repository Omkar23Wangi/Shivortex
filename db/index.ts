import { neon } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-http';
import * as schema from './schema';

const databaseUrl = process.env.EXPO_PUBLIC_NEON_DB_KEY;

if (!databaseUrl) {
    console.warn('EXPO_PUBLIC_NEON_DB_KEY is not defined. Database operations will fail.');
}

// Use a placeholder if databaseUrl is missing to avoid crashing during build/bundling
const sql = neon(databaseUrl || 'postgresql://placeholder:placeholder@localhost:5432/placeholder');

// @ts-ignore
export const db = drizzle(sql, { schema, disableWarningInBrowsers: true, logger: false });
