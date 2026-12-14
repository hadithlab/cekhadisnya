import { redirect } from 'next/navigation';
import { currentUser } from '@/lib/auth';
import AdminShell from '@/components/admin/AdminShell';

export const dynamic = 'force-dynamic';

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser();
  if (!user) redirect('/admin/masuk');
  return <AdminShell user={user}>{children}</AdminShell>;
}
