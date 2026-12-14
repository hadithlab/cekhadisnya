import HadithEditor from '@/components/admin/HadithEditor';

export default async function Page({ searchParams }: { searchParams: Promise<{ book?: string }> }) {
  const { book } = await searchParams;
  return <HadithEditor initialBook={book} />;
}
