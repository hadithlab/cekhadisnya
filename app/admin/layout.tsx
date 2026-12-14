import './admin.css';
import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Dashboard — cekhadisnya', robots: { index: false, follow: false } };

export default function AdminRoot({ children }: { children: React.ReactNode }) {
  return children;
}
