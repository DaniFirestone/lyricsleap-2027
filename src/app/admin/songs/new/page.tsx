import { getAdmin } from '@/lib/admin-auth';
import { AdminSignIn } from '@/components/admin/AdminSignIn';
import { AdminShell } from '@/components/admin/AdminShell';
import { SongEditor } from '@/components/admin/SongEditor';

export const dynamic = 'force-dynamic';

export default async function NewSongPage() {
  const admin = await getAdmin();
  if (!admin) return <AdminSignIn />;
  return (
    <AdminShell admin={admin}>
      <main className="container mx-auto max-w-3xl flex-grow p-4 sm:p-8">
        <SongEditor />
      </main>
    </AdminShell>
  );
}
