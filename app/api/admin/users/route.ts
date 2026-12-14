import { sql } from '@/lib/db';
import { guard } from '@/lib/admin';
import { hashPassword } from '@/lib/auth';
import { json, fail } from '@/lib/http';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const u = await guard(req, { admin: true }); if (u instanceof Response) return u;
  const users = await sql`
    select u.id, u.email, u.name, u.role, u.active, u.last_login, u.created_at,
      (select count(*)::int from hadith_revisions r where r.user_id = u.id) as edits
    from users u order by u.created_at`;
  return json({ users });
}

export async function POST(req: Request) {
  const u = await guard(req, { admin: true }); if (u instanceof Response) return u;
  const b = await req.json().catch(() => ({}));
  const email = String(b.email || '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail('Email tidak valid.');
  if (!String(b.name || '').trim()) return fail('Nama wajib diisi.');
  if (String(b.password || '').length < 10) return fail('Sandi minimal 10 karakter.');
  const role = b.role === 'admin' ? 'admin' : 'editor';
  try {
    await sql`insert into users (email, name, role, password_hash) values (${email}, ${String(b.name).trim()}, ${role}, ${hashPassword(String(b.password))})`;
  } catch (e) {
    if ((e as { code?: string }).code === '23505') return fail('Email itu sudah terdaftar.', 409);
    throw e;
  }
  return json({ ok: true }, 201);
}
