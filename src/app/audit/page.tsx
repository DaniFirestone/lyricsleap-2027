import { redirect } from 'next/navigation';

/** The audit log moved behind the admin sign-in. */
export default function OldAuditPage() {
  redirect('/admin/audit');
}
