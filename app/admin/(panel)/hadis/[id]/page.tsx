import HadithEditor from '@/components/admin/HadithEditor';

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <HadithEditor id={id} />;
}
