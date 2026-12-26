import { adminFirestore, getAdmin } from '@/lib/admin-auth';
import { AdminSignIn } from '@/components/admin/AdminSignIn';
import { AdminShell } from '@/components/admin/AdminShell';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { listPublishedSongs } from '@/lib/library/library-store';
import { SAMPLE_SONGS_BY_SLUG } from '@/lib/sample-song-slugs';
import { topUsageRows, USAGE_EVENT_NAMES, USAGE_EVENTS, usageRows, type UsageDay, type UsageRow } from '@/lib/usage-counts';
import { loadUsage } from '@/lib/usage-store';

export const dynamic = 'force-dynamic';

function CountTable({ title, rows, label }: { title: string; rows: UsageRow[]; label: (key: string) => string }) {
  return (
    <section>
      <h2 className="mb-2 text-xl font-headline">{title}</h2>
      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nothing counted yet.</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead><span className="sr-only">{title}</span></TableHead>
              <TableHead className="text-right">Today</TableHead>
              <TableHead className="text-right">7 days</TableHead>
              <TableHead className="text-right">28 days</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.key}>
                <TableCell>{label(row.key)}</TableCell>
                {[row.today, row.week, row.month].map((n, i) => (
                  <TableCell key={i} className={`text-right tabular-nums ${n === 0 ? 'text-muted-foreground' : ''}`}>
                    {n.toLocaleString('en')}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </section>
  );
}

export default async function AdminUsagePage() {
  const admin = await getAdmin();
  if (!admin) return <AdminSignIn />;

  let days: UsageDay[] | null = null;
  try {
    days = await loadUsage(adminFirestore());
  } catch (err) {
    console.error('[admin] could not read the counts:', err);
  }
  const titles = new Map((await listPublishedSongs()).map((song) => [song.slug, song.title]));
  const songTitle = (slug: string) => SAMPLE_SONGS_BY_SLUG[slug]?.title ?? titles.get(slug) ?? slug;

  return (
    <AdminShell admin={admin}>
      <main className="container mx-auto max-w-3xl flex-grow p-4 sm:p-8">
        <h1 className="mb-2 text-3xl font-bold font-headline">Counts</h1>
        <p className="mb-6 text-sm text-muted-foreground">
          What people use in LyricsLeap, your own visits included. Visits, pages and countries are in{' '}
          <a
            href="https://dash.cloudflare.com/?to=/:account/web-analytics"
            target="_blank"
            rel="noreferrer"
            className="text-primary hover:underline"
          >
            Cloudflare
          </a>
          .
        </p>
        {!days ? (
          <p className="text-sm text-destructive">Could not read the counts from Firestore.</p>
        ) : (
          <div className="flex flex-col gap-10">
            <CountTable
              title="Features"
              rows={usageRows(days.map((d) => d.events), USAGE_EVENT_NAMES)}
              label={(key) => USAGE_EVENTS[key as keyof typeof USAGE_EVENTS]}
            />
            <CountTable title="Songs" rows={topUsageRows(days.map((d) => d.songs))} label={songTitle} />
            <CountTable title="Languages" rows={topUsageRows(days.map((d) => d.languages))} label={(key) => key} />
          </div>
        )}
      </main>
    </AdminShell>
  );
}
