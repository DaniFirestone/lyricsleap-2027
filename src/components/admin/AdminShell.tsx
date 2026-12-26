import Link from 'next/link';
import { LyricsLeapHeader } from '@/components/lyricsleap/Header';
import { AdminSignOut } from '@/components/admin/AdminSignIn';
import { FeedbackCountBadge } from '@/components/admin/FeedbackCountBadge';
import { adminFirestore, type AdminUser } from '@/lib/admin-auth';
import { countWaitingSongs } from '@/lib/library/library-store';
import { countNewFeedback } from '@/lib/admin-feedback';

/**
 * Page frame for signed-in admin pages. Callers must check the admin first.
 * `newFeedback` overrides the badge count (the feedback page passes 0 because
 * opening it marks everything seen); otherwise it is read from Firestore.
 */
export async function AdminShell({
  admin,
  newFeedback,
  children,
}: {
  admin: AdminUser;
  newFeedback?: number;
  children: React.ReactNode;
}) {
  const [count, waiting] = await Promise.all([
    newFeedback ?? countNewFeedback(admin.uid),
    countWaitingSongs(adminFirestore()),
  ]);
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <LyricsLeapHeader />
      <div className="border-b">
        <div className="container mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-2 text-sm sm:px-8">
          <nav className="flex items-center gap-4">
            <Link href="/admin" className="font-semibold text-primary">Admin</Link>
            <Link href="/admin/songs" className="flex items-center gap-1.5 text-muted-foreground hover:text-foreground">
              Songs <FeedbackCountBadge count={waiting} what="songs waiting" />
            </Link>
            <Link href="/admin/feedback" className="flex items-center gap-1.5 text-muted-foreground hover:text-foreground">
              Feedback <FeedbackCountBadge count={count} />
            </Link>
            <Link href="/admin/usage" className="text-muted-foreground hover:text-foreground">Counts</Link>
            <Link href="/admin/audit" className="text-muted-foreground hover:text-foreground">AI log</Link>
          </nav>
          <div className="flex items-center gap-2 text-muted-foreground">
            <span className="hidden sm:inline">{admin.email}</span>
            <AdminSignOut />
          </div>
        </div>
      </div>
      {children}
    </div>
  );
}
