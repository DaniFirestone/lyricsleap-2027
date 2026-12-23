import { NextResponse } from 'next/server';
import { loadWidgetSummary } from '@/lib/admin-widget';

export const dynamic = 'force-dynamic';

/**
 * Counts for the admin's phone widget. The one /api/admin route with no sign-in
 * check, because a widget can't sign in: it returns numbers and dates only.
 */
export async function GET() {
  try {
    return NextResponse.json(await loadWidgetSummary(), { headers: { 'Cache-Control': 'no-store' } });
  } catch (err) {
    console.error('[admin] could not build the widget summary:', err);
    return NextResponse.json({ error: 'Could not read the counts.' }, { status: 503 });
  }
}
