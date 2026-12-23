'use server';

import { revalidatePath } from 'next/cache';
import { requireAdmin } from '@/lib/admin-auth';
import { grantBetaAccess, removeBetaAccess } from '@/lib/cita-beta';
import { checkAccountRequest } from '@/lib/cita-beta-rules';

/** Gives or takes away a palabra cita beta account. Admin only. */
export async function setCitaBetaAccess(email: string, access: boolean): Promise<{ ok: true } | { error: string }> {
  let admin;
  try {
    admin = await requireAdmin();
  } catch {
    return { error: 'Not signed in as admin.' };
  }
  const checked = checkAccountRequest({ email });
  if (!checked.ok) return { error: checked.error };
  try {
    if (access) await grantBetaAccess(checked.value.email, admin.email);
    else await removeBetaAccess(checked.value.email);
    revalidatePath('/admin/feedback');
    return { ok: true };
  } catch (err) {
    console.error('[admin] could not change beta access:', err);
    return { error: 'Could not save. Try again.' };
  }
}
