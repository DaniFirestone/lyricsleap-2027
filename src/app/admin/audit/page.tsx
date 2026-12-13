import { getAdmin, adminFirestore } from '@/lib/admin-auth';
import { AdminSignIn } from '@/components/admin/AdminSignIn';
import { AdminShell } from '@/components/admin/AdminShell';
import { AuditLogView, type AuditLog } from '@/components/admin/AuditLogView';

export const dynamic = 'force-dynamic';

async function loadLogs(): Promise<{ logs: AuditLog[]; error?: string }> {
  try {
    const snap = await adminFirestore()
      .collection('ai_audit_logs')
      .orderBy('timestamp', 'desc')
      .limit(100)
      .get();
    // Round-trip through JSON so only plain data reaches the client component.
    const logs = snap.docs.map((d) => JSON.parse(JSON.stringify({ id: d.id, ...d.data() })) as AuditLog);
    return { logs };
  } catch (err) {
    console.error('[admin] could not read ai_audit_logs:', err);
    return { logs: [], error: 'Could not read the audit log from Firestore.' };
  }
}

export default async function AdminAuditPage() {
  const admin = await getAdmin();
  if (!admin) return <AdminSignIn />;

  const { logs, error } = await loadLogs();
  return (
    <AdminShell admin={admin}>
      <AuditLogView logs={logs} error={error} />
    </AdminShell>
  );
}
