import { format } from 'date-fns';
import { getAdmin } from '@/lib/admin-auth';
import { feedbackSeenAt, loadFeedback, markFeedbackSeen, type FeedbackItem } from '@/lib/admin-feedback';
import { AdminSignIn } from '@/components/admin/AdminSignIn';
import { AdminShell } from '@/components/admin/AdminShell';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { BetaAccessButton } from '@/components/admin/BetaAccessButton';
import { loadBetaEmails } from '@/lib/cita-beta';
import { ACCOUNT_REQUEST_KIND } from '@/lib/cita-beta-rules';

export const dynamic = 'force-dynamic';

export default async function AdminFeedbackPage() {
  const admin = await getAdmin();
  if (!admin) return <AdminSignIn />;

  let items: FeedbackItem[] = [];
  let seen = 0;
  let beta = new Set<string>();
  let error: string | undefined;
  try {
    [items, seen, beta] = await Promise.all([loadFeedback(), feedbackSeenAt(admin.uid), loadBetaEmails()]);
    // Opening this page clears the badge; items newer than `seen` stay marked "New" for this view.
    await markFeedbackSeen(admin.uid);
  } catch (err) {
    console.error('[admin] could not read feedback:', err);
    error = 'Could not read feedback from Firestore.';
  }

  return (
    <AdminShell admin={admin} newFeedback={0}>
      <main className="container mx-auto max-w-3xl flex-grow p-4 sm:p-8">
        <h1 className="mb-6 text-3xl font-bold font-headline">Feedback</h1>
        {error && <p className="text-sm text-destructive">{error}</p>}
        {!error && items.length === 0 && (
          <p className="text-muted-foreground">No feedback yet.</p>
        )}
        <div className="flex flex-col gap-4">
          {items.map((item) => (
            <Card key={item.id}>
              <CardHeader className="pb-2">
                <CardTitle className="flex flex-wrap items-center gap-2 text-base font-medium">
                  <span>{item.name || 'Anonymous'}</span>
                  {item.email && (
                    <a href={`mailto:${item.email}`} className="text-sm text-primary hover:underline">
                      {item.email}
                    </a>
                  )}
                  {item.kind === ACCOUNT_REQUEST_KIND && <Badge variant="secondary">Account request</Badge>}
                  {item.submittedAt > seen && <Badge>New</Badge>}
                  <span className="ml-auto text-sm font-normal text-muted-foreground">
                    {item.submittedAt ? format(item.submittedAt, 'd MMM yyyy, HH:mm') : 'Unknown time'}
                  </span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="whitespace-pre-wrap text-sm">{item.message}</p>
                {item.kind === ACCOUNT_REQUEST_KIND && item.email && (
                  <BetaAccessButton email={item.email} hasAccess={beta.has(item.email.toLowerCase())} />
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      </main>
    </AdminShell>
  );
}
