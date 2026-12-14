import postgres from 'postgres';

declare global { var __sql: ReturnType<typeof postgres> | undefined }

export const sql =
  globalThis.__sql ??
  postgres(process.env.DATABASE_URL || 'postgres://localhost/inihadisnya', {
    prepare: false, // aman untuk pooler (Supabase/Neon)
    max: Number(process.env.DB_POOL_MAX || 5),
    idle_timeout: 20,
    onnotice: () => {},
  });

if (process.env.NODE_ENV !== 'production') globalThis.__sql = sql;
