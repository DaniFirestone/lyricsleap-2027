import Link from 'next/link';
import { adminFirestore, getAdmin } from '@/lib/admin-auth';
import { listSongs } from '@/lib/library/library-store';
import { STATUS_LABELS, type LibrarySong } from '@/lib/library/library-song';
import { AdminSignIn } from '@/components/admin/AdminSignIn';
import { AdminShell } from '@/components/admin/AdminShell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

export const dynamic = 'force-dynamic';

function SongRows({ songs }: { songs: LibrarySong[] }) {
  return (
    <ul className="divide-y divide-border/50">
      {songs.map((song) => (
        <li key={song.slug}>
          <Link href={`/admin/songs/${song.slug}`} className="flex min-h-12 items-center gap-3 py-3 hover:text-primary">
            <span className="min-w-0 flex-1">
              <span className="block truncate text-base">{song.title}</span>
              <span className="block truncate text-sm text-muted-foreground">
                {song.status === 'waiting' && (song.cleared ? 'Marked as cleared · ' : 'Request only · ')}
                {song.artist} · {song.language}
                {song.requests > 1 && ` · suggested ${song.requests} times`}
              </span>
            </span>
            <Badge variant={song.status === 'published' ? 'default' : 'secondary'}>{STATUS_LABELS[song.status]}</Badge>
          </Link>
        </li>
      ))}
    </ul>
  );
}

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

  const waiting = songs.filter((s) => s.status === 'waiting');
  const library = songs.filter((s) => s.status === 'published' || s.status === 'draft');
  const declined = songs.filter((s) => s.status === 'declined');

  return (
    <AdminShell admin={admin}>
      <main className="container mx-auto max-w-3xl flex-grow p-4 sm:p-8">
        <div className="mb-6 flex items-center justify-between gap-4">
          <h1 className="text-3xl font-bold font-headline">Songs</h1>
          <Button asChild><Link href="/admin/songs/new">Add a song</Link></Button>
        </div>
        {error && <p className="text-sm text-destructive">{error}</p>}
        {waiting.length > 0 && (
          <section className="mb-8">
            <h2 className="mb-1 text-lg font-semibold">Waiting for you</h2>
            <SongRows songs={waiting} />
          </section>
        )}
        {!error && (
          <section>
            {waiting.length > 0 && <h2 className="mb-1 text-lg font-semibold">Library</h2>}
            {library.length > 0
              ? <SongRows songs={library} />
              : <p className="text-muted-foreground">No songs yet. The built-in songs aren&apos;t listed here.</p>}
          </section>
        )}
        {declined.length > 0 && (
          <details className="mt-8">
            <summary className="cursor-pointer text-sm text-muted-foreground">Declined ({declined.length})</summary>
            <SongRows songs={declined} />
          </details>
        )}
      </main>
    </AdminShell>
  );
}
