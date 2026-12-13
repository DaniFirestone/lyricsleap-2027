import Link from 'next/link';
import { LyricsLeapHeader } from '@/components/lyricsleap/Header';
import { AdminSignOut } from '@/components/admin/AdminSignIn';
import type { AdminUser } from '@/lib/admin-auth';

/** Page frame for signed-in admin pages. Callers must check the admin first. */
export function AdminShell({ admin, children }: { admin: AdminUser; children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <LyricsLeapHeader />
      <div className="border-b">
        <div className="container mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-2 text-sm sm:px-8">
          <nav className="flex items-center gap-4">
            <Link href="/admin" className="font-semibold text-primary">Admin</Link>
            <Link href="/admin/audit" className="text-muted-foreground hover:text-foreground">AI audit log</Link>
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
