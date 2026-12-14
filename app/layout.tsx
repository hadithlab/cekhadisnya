import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  // alamat situs untuk gambar pratinjau tautan (WhatsApp, dsb.); di Vercel terisi otomatis
  ...(process.env.SITE_URL ? { metadataBase: new URL(process.env.SITE_URL) } : {}),
  title: 'cekhadisnya — Hadis ini ada di kitab apa?',
  description: 'Unggah screenshot atau ketik teks hadis (Arab/Indonesia), lalu temukan kitab, nomor, bab, dan derajatnya di 10 koleksi hadis.',
  applicationName: 'cekhadisnya',
  openGraph: { siteName: 'cekhadisnya', title: 'cekhadisnya — Hadis ini ada di kitab apa?', description: 'Unggah screenshot atau ketik teks hadis, temukan kitab, nomor, bab, dan derajatnya.', locale: 'id_ID', type: 'website' },
  twitter: { card: 'summary_large_image' },
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#4D7854' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <head>
        <link rel="preload" href="/fonts/KFGQPC-Uthmanic-Script-HAFS.otf" as="font" type="font/otf" crossOrigin="" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link href="https://fonts.googleapis.com/css2?family=Amiri:wght@400;700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
      </head>
      <body>{children}</body>
    </html>
  );
}
