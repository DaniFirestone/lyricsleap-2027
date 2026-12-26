import { adminFirestore } from '@/lib/admin-auth';
import { hasFirestoreAccess } from '@/lib/ai-cache';
import { findPublishedSong } from '@/lib/library/library-store';
import { SAMPLE_SONGS_BY_SLUG } from '@/lib/sample-song-slugs';
import { toUsageDay, UsageBatchSchema } from '@/lib/usage-counts';
import { addUsage } from '@/lib/usage-store';

/**
 * Adds a few seconds of one browser's counts to today's totals. Nothing about
 * the visitor is read or kept. Public, so it accepts only known names.
 */
export async function POST(request: Request) {
  const from = request.headers.get('sec-fetch-site');
  if (from && from !== 'same-origin') return new Response(null, { status: 403 });

  const parsed = UsageBatchSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return new Response(null, { status: 400 });
  if (!hasFirestoreAccess) return new Response(null, { status: 204 });

  try {
    const { events } = parsed.data;
    const known = new Set<string>();
    for (const slug of new Set(events.flatMap((e) => (e.song ? [e.song] : [])))) {
      if (Object.hasOwn(SAMPLE_SONGS_BY_SLUG, slug) || (await findPublishedSong(slug))) known.add(slug);
    }
    await addUsage(adminFirestore(), toUsageDay(events, (slug) => known.has(slug)));
  } catch (err) {
    console.error('[usage] could not save counts:', err);
  }
  return new Response(null, { status: 204 });
}
