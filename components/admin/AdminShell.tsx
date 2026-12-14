'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { User } from '@/lib/auth';

const NAV = [
  { href: '/admin', label: 'Ringkasan', exact: true },
  { href: '/admin/hadis', label: 'Data hadis' },
  { href: '/admin/kitab', label: 'Kitab & bab' },
  { href: '/admin/riwayat', label: 'Riwayat perubahan' },
  { href: '/admin/pengguna', label: 'Pengguna', admin: true },
  { href: '/admin/akun', label: 'Akun saya' },
];

export default function AdminShell({ user, children }: { user: User; children: React.ReactNode }) {
  const path = usePathname();
  const items = NAV.filter((n) => !n.admin || user.role === 'admin');
  const active = (n: (typeof NAV)[number]) => (n.exact ? path === n.href : path.startsWith(n.href));
  const logout = async () => { await fetch('/api/admin/logout', { method: 'POST' }); window.location.href = '/admin/masuk'; };
  return (
    <div className="adm">
      <aside className="adm-side">
        <Link href="/admin" className="adm-brand"><img src="/brand/logo-mark.svg" alt="" width={34} height={34} /><span>cekhadisnya<small>DASHBOARD DATA</small></span></Link>
        <nav className="adm-nav">
          {items.map((n) => <Link key={n.href} href={n.href} aria-current={active(n) ? 'page' : undefined}>{n.label}</Link>)}
        </nav>
        <div className="adm-user">
          <b>{user.name}</b>{user.role === 'admin' ? 'Admin' : 'Editor'}<br />
          <a href="/" target="_blank" rel="noopener">Buka situs</a> <button onClick={logout}>Keluar</button>
        </div>
      </aside>
      <div className="adm-top">
        <div className="r1"><b>cekhadisnya · Dashboard</b><button onClick={logout}>Keluar</button></div>
        <nav>{items.map((n) => <Link key={n.href} href={n.href} aria-current={active(n) ? 'page' : undefined}>{n.label}</Link>)}</nav>
      </div>
      <main className="adm-main">{children}</main>
    </div>
  );
}
