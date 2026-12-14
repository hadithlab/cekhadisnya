import { guard } from '@/lib/admin';
import { json } from '@/lib/http';

export const dynamic = 'force-dynamic';
export async function GET(req: Request) {
  const u = await guard(req); if (u instanceof Response) return u;
  return json({ user: u });
}
