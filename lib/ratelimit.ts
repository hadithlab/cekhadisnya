import { sql } from './db';

/** Pembatas laju berbasis basis data (bekerja juga di serverless). true = boleh lanjut. */
export async function rateLimit(key: string, limit: number, windowSec: number) {
  const [row] = await sql<{ count: number }[]>`
    insert into rate_limits (key, count, reset_at) values (${key}, 1, now() + make_interval(secs => ${windowSec}))
    on conflict (key) do update set
      count = case when rate_limits.reset_at < now() then 1 else rate_limits.count + 1 end,
      reset_at = case when rate_limits.reset_at < now() then now() + make_interval(secs => ${windowSec}) else rate_limits.reset_at end
    returning count`;
  if (Math.random() < 0.01) await sql`delete from rate_limits where reset_at < now() - interval '1 day'`;
  return row.count <= limit;
}
