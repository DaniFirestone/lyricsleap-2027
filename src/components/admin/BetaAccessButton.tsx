'use client';

import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { setCitaBetaAccess } from '@/app/admin/feedback/actions';

/** On a palabra cita account request: give access, or take it away again. */
export function BetaAccessButton({ email, hasAccess }: { email: string; hasAccess: boolean }) {
  const [access, setAccess] = useState(hasAccess);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const change = (next: boolean) =>
    start(async () => {
      setError(null);
      const res = await setCitaBetaAccess(email, next);
      if ('error' in res) setError(res.error);
      else setAccess(next);
    });

  return (
    <div className="mt-3 flex flex-wrap items-center gap-3">
      {access ? (
        <>
          <span className="text-sm text-muted-foreground">Has a palabra cita account. They can sign in now.</span>
          <Button variant="ghost" size="sm" disabled={pending} onClick={() => change(false)}>
            Remove access
          </Button>
        </>
      ) : (
        <Button size="sm" disabled={pending} onClick={() => change(true)}>
          {pending ? 'Saving…' : 'Give palabra cita access'}
        </Button>
      )}
      {error && <span className="text-sm text-destructive">{error}</span>}
    </div>
  );
}
