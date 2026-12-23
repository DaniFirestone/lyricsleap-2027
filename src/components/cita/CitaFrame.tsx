'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { LyricsLeapHeader } from '@/components/lyricsleap/Header';
import { cn } from '@/lib/utils';
import { CitaAccountStatus } from './CitaAccountStatus';

const TABS = [
  { href: '/cita', label: 'Today' },
  { href: '/cita/library', label: 'Library' },
  { href: '/cita/settings', label: 'Settings' },
] as const;

/**
 * LyricsLeap's header above the palabra cita sheet. A review keeps only its own
 * slim bar on the sheet, and on phones the site header steps aside for the keyboard.
 */
export function CitaFrame({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? '';
  const reviewing = pathname.startsWith('/cita/review');
  return (
    <div className="flex flex-1 flex-col">
      <div className={cn(reviewing && 'hidden sm:block')}>
        <LyricsLeapHeader />
      </div>
      <div className="flex flex-1 flex-col px-2.5 py-3 sm:px-4 sm:py-7">
        <div className="cita-theme mx-auto flex w-full max-w-[1040px] flex-1 flex-col rounded-2xl">
          <div className="mx-auto flex w-full max-w-[920px] flex-1 flex-col px-5 py-5 md:px-8 md:py-6">
            {!reviewing && <SectionNav pathname={pathname} />}
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}

function SectionNav({ pathname }: { pathname: string }) {
  return (
    <div className="mb-4 flex flex-wrap items-center gap-x-9">
      <span className="cita-mark whitespace-nowrap text-[21px] text-cita-ink" lang="es">
        palabra cita
      </span>
      <nav aria-label="Flashcards" className="order-last flex w-full gap-6 sm:order-none sm:w-auto">
        {TABS.map(({ href, label }) => {
          const active = href === '/cita' ? pathname === href : pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'inline-flex min-h-10 items-center text-sm font-semibold decoration-2 underline-offset-8 transition-colors',
                active ? 'text-cita-link underline' : 'text-cita-ink-2 hover:text-cita-link',
              )}
            >
              {label}
            </Link>
          );
        })}
      </nav>
      <span className="ml-auto">
        <CitaAccountStatus />
      </span>
    </div>
  );
}
