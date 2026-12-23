import Link from 'next/link';
import { cn } from '@/lib/utils';

/** A flat, square-cornered button that goes to another page: no shadow, no rounding, no movement. */
export function FlatLink({ href, solid = false, children }: { href: string; solid?: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className={cn(
        'inline-flex min-h-11 items-center border px-5 text-sm font-semibold underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
        solid ? 'border-primary bg-primary text-primary-foreground' : 'border-primary text-primary',
      )}
    >
      {children}
    </Link>
  );
}
