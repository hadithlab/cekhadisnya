import PublicApp from '@/components/PublicApp';

// Halaman khusus satu kitab: buka hadis lewat nomor, atau cari teks Arab/Indonesia hanya di kitab ini.
export default async function KitabPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return <PublicApp key={code} scope={code.toLowerCase().replace(/[^a-z0-9_-]/g, '')} />;
}
