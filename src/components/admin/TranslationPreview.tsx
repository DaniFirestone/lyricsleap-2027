"use client";

import { forwardRef } from 'react';
import { Skeleton } from '@/components/ui/skeleton';

interface TranslationPreviewProps {
  /** The saved song, line by line; empty lines separate verses. */
  lines: string[];
  /** Translations so far, by line text (choruses repeat). */
  translations: ReadonlyMap<string, string>;
  /** Set while translations are still coming in. */
  progress: string | null;
  /** The form has edits this preview doesn't include. */
  outdated: boolean;
}

/** Each lyric line with its translation under it, filled in as answers arrive. */
export const TranslationPreview = forwardRef<HTMLElement, TranslationPreviewProps>(
  function TranslationPreview({ lines, translations, progress, outdated }, ref) {
    return (
      <section ref={ref} aria-labelledby="translation-preview" className="scroll-mt-4 space-y-3 rounded-lg border border-border/50 p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h2 id="translation-preview" className="text-lg font-semibold">Translation preview</h2>
          <p className="text-xs text-muted-foreground">{progress ?? (outdated ? 'Save to update this preview.' : '')}</p>
        </div>
        <div className="space-y-2">
          {lines.map((line, i) => {
            if (!line.trim()) return <div key={i} className="h-2" />;
            const translation = translations.get(line.trim());
            return (
              <div key={i}>
                <p className="text-base leading-relaxed">{line}</p>
                {translation
                  ? <p className="text-sm italic text-primary/90">{translation}</p>
                  : progress
                    ? <Skeleton className="my-1 h-3.5 w-2/3" />
                    : <p className="text-sm text-muted-foreground">Not translated yet</p>}
              </div>
            );
          })}
        </div>
      </section>
    );
  },
);
