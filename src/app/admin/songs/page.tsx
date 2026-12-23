import Link from 'next/link';
import { adminFirestore, getAdmin } from '@/lib/admin-auth';
import { listSongs } from '@/lib/library/library-store';
import type { LibrarySong } from '@/lib/library/library-song';
import { AdminSignIn } from '@/components/admin/AdminSignIn';
import { AdminShell } from '@/components/admin/AdminShell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

export const dynamic = 'force-dynamic';

export default async function AdminSongsPage() {
  const admin = await getAdmin();
  if (!admin) return <AdminSignIn />;

  let songs: LibrarySong[] = [];
  let error: string | undefined;
  try {
    songs = await listSongs(adminFirestore());
  } catch (err) {
    console.error('[admin] could not read songs:', err);
    error = 'Could not read songs from Firestore.';
  }

  return (
    <AdminShell admin={admin}>
      <main className="container mx-auto max-w-3xl flex-grow p-4 sm:p-8">
        <div className="mb-6 flex items-center justify-between gap-4">
          <h1 className="text-3xl font-bold font-headline">Songs</h1>
          <Button asChild><Link href="/admin/songs/new">Add a song</Link></Button>
        </div>
        {error && <p className="text-sm text-destructive">{error}</p>}
        {!error && songs.length === 0 && (
          <p className="text-muted-foreground">No songs yet. The built-in songs aren&apos;t listed here.</p>
        )}
        <ul className="divide-y divide-border/50">
          {songs.map((song) => (
            <li key={song.slug}>
              <Link href={`/admin/songs/${song.slug}`} className="flex min-h-12 items-center gap-3 py-3 hover:text-primary">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-base">{song.title}</span>
                  <span className="block truncate text-sm text-muted-foreground">{song.artist} · {song.language}</span>
                </span>
                <Badge variant={song.status === 'published' ? 'default' : 'secondary'}>
                  {song.status === 'published' ? 'Published' : 'Draft'}
                </Badge>
              </Link>
            </li>
          ))}
        </ul>
      </main>
    </AdminShell>
  );
}
