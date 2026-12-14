import { sql } from '@/lib/db';
import { guard, cleanInput } from '@/lib/admin';
import { json, fail } from '@/lib/http';

/** Kembalikan kolom-kolom yang diubah oleh satu revisi ke nilai sebelum revisi itu. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const u = await guard(req); if (u instanceof Response) return u;
  const { id } = await ctx.params;
  const { revisionId } = await req.json().catch(() => ({}));
  const [rev] = await sql`select before, after from hadith_revisions where id = ${String(revisionId)} and hadith_id = ${id}`;
  if (!rev || !rev.before) return fail('Revisi ini tidak bisa dikembalikan.', 400);
  const data = cleanInput(rev.before, true);
  if (typeof data === 'string') return fail(data);
  const [cur] = await sql`select * from hadiths where id = ${id}`;
  const curVals: Record<string, unknown> = {};
  for (const k of Object.keys(rev.before)) curVals[k] = cur[k] ?? null;
  await sql`update hadiths set ${sql({ ...data, updated_by: u.id } as never)}, updated_at = now() where id = ${id}`;
  await sql`insert into hadith_revisions (hadith_id, user_id, action, before, after)
    values (${id}, ${u.id}, 'revert', ${sql.json(curVals as never)}, ${sql.json(rev.before)})`;
  return json({ ok: true });
}
