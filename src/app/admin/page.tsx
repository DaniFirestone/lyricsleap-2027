import Link from 'next/link';
import { BarChart3, MessageSquare, Music, ScrollText } from 'lucide-react';
import { adminFirestore, getAdmin } from '@/lib/admin-auth';
import { countWaitingSongs } from '@/lib/library/library-store';
import { AdminSignIn } from '@/components/admin/AdminSignIn';
import { AdminShell } from '@/components/admin/AdminShell';
import { FeedbackCountBadge } from '@/components/admin/FeedbackCountBadge';
import { countNewFeedback } from '@/lib/admin-feedback';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export const dynamic = 'force-dynamic';

export default async function AdminPage() {
  const admin = await getAdmin();
  if (!admin) return <AdminSignIn />;

  const [newFeedback, waiting] = await Promise.all([countNewFeedback(admin.uid), countWaitingSongs(adminFirestore())]);
  return (
    <AdminShell admin={admin} newFeedback={newFeedback}>
      <main className="container mx-auto max-w-7xl flex-grow p-4 sm:p-8">
        <h1 className="mb-6 text-3xl font-bold font-headline">Admin</h1>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Link href="/admin/songs">
            <Card className="h-full transition-colors hover:border-primary/40">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Music className="h-5 w-5 text-primary" /> Songs
                  <FeedbackCountBadge count={waiting} what="songs waiting" />
                </CardTitle>
                <CardDescription>
                  {waiting > 0
                    ? `${waiting} waiting for your decision.`
                    : 'Add songs to the start screen, edit them, or take them down.'}
                </CardDescription>
              </CardHeader>
            </Card>
          </Link>
          <Link href="/admin/feedback">
            <Card className="h-full transition-colors hover:border-primary/40">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <MessageSquare className="h-5 w-5 text-primary" /> Feedback
                  <FeedbackCountBadge count={newFeedback} />
                </CardTitle>
                <CardDescription>
                  {newFeedback > 0
                    ? `${newFeedback} new since you last looked.`
                    : 'Messages visitors send from the About page.'}
                </CardDescription>
              </CardHeader>
            </Card>
          </Link>
          <Link href="/admin/usage">
            <Card className="h-full transition-colors hover:border-primary/40">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <BarChart3 className="h-5 w-5 text-primary" /> Counts
                </CardTitle>
                <CardDescription>Songs opened and features used, per day, week and month.</CardDescription>
              </CardHeader>
            </Card>
          </Link>
          <Link href="/admin/audit">
            <Card className="h-full transition-colors hover:border-primary/40">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <ScrollText className="h-5 w-5 text-primary" /> AI audit log
                </CardTitle>
                <CardDescription>The last 100 AI calls with their inputs, outputs, time and cost.</CardDescription>
              </CardHeader>
            </Card>
          </Link>
        </div>
      </main>
    </AdminShell>
  );
}
