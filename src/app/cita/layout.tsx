import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { CitaFrame } from '@/components/cita/CitaFrame';

export const metadata: Metadata = {
  title: 'palabra cita',
  description:
    'Your daily cita with Spanish: real sentences, one missing word, and an algorithm that knows what you are about to forget.',
};

/** palabra cita's pages: a cream sheet on LyricsLeap's navy, under LyricsLeap's header. */
export default function CitaLayout({ children }: { children: ReactNode }) {
  return <CitaFrame>{children}</CitaFrame>;
}
