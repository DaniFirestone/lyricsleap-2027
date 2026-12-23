import { notFound } from 'next/navigation';
import { adminFirestore, getAdmin } from '@/lib/admin-auth';
import { getSong } from '@/lib/library/library-store';
import { AdminSignIn } from '@/components/admin/AdminSignIn';
import { AdminShell } from '@/components/admin/AdminShell';
import { SongEditor } from '@/components/admin/SongEditor';

export const dynamic = 'force-dynamic';

export default async function EditSongPage({ params, searchParams }: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ saved?: string }>;
}) {
  const admin = await getAdmin();
  if (!admin) return <AdminSignIn />;
  const [{ slug }, { saved }] = await Promise.all([params, searchParams]);
  const song = await getSong(adminFirestore(), slug);
  if (!song) notFound();
  return (
    <AdminShell admin={admin}>
      <main className="container mx-auto max-w-3xl flex-grow p-4 sm:p-8">
        <SongEditor key={song.slug} song={song} justSaved={saved === '1'} />
      </main>
    </AdminShell>
  );
}
