import Link from 'next/link';
import { ScrollText } from 'lucide-react';
import { getAdmin } from '@/lib/admin-auth';
import { AdminSignIn } from '@/components/admin/AdminSignIn';
import { AdminShell } from '@/components/admin/AdminShell';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export const dynamic = 'force-dynamic';

export default async function AdminPage() {
  const admin = await getAdmin();
  if (!admin) return <AdminSignIn />;

  return (
    <AdminShell admin={admin}>
      <main className="container mx-auto max-w-7xl flex-grow p-4 sm:p-8">
        <h1 className="mb-6 text-3xl font-bold font-headline">Admin</h1>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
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
