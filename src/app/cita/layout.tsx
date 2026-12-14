import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'palabra cita',
  description:
    'Your daily cita with Spanish: real sentences, one missing word, and an algorithm that knows what you are about to forget.',
};

/** palabra cita's own space: paper theme, narrow column, nothing from LyricsLeap's chrome. */
export default function CitaLayout({ children }: { children: ReactNode }) {
  return (
    <div className="cita-theme flex-1">
      <div className="mx-auto max-w-[920px] px-6 py-8 md:px-8 md:py-12">{children}</div>
    </div>
  );
}
