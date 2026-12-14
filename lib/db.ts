import postgres from 'postgres';
import { resolveDbUrl } from './dburl.mjs';

declare global { var __sql: ReturnType<typeof postgres> | undefined }

export const hasDbUrl = () => !!resolveDbUrl();

export const sql =
  globalThis.__sql ??
  postgres(resolveDbUrl() || 'postgres://localhost/inihadisnya', {
    prepare: false, // aman untuk pooler (Supabase/Neon)
    max: Number(process.env.DB_POOL_MAX || (process.env.VERCEL ? 1 : 5)),
    idle_timeout: 20,
    connect_timeout: 15,
    onnotice: () => {},
  });

if (process.env.NODE_ENV !== 'production') globalThis.__sql = sql;
