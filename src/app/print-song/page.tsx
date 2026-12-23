"use client";

import Link from 'next/link';
import { useEffect, useState } from 'react';
import './print-song.css';
import { Printer } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { readPrintHash } from '@/lib/url-state';
import { PRINT_PREPARING_HASH, printDocumentTitle, toPractice, toVerses, type SongPrintData } from '@/lib/print-song';

/** Keeps the sheet across a reload once the data is out of the address. */
const STORAGE_KEY = 'lyricsleap:print-song';

/** Longer verses may split across pages, so they don't leave half a page empty. */
const KEEP_TOGETHER_LINES = 10;

const TEXT_SIZES = { small: '9.5pt', medium: '11pt', large: '14pt' } as const;
type TextSize = keyof typeof TEXT_SIZES;

type SheetState = SongPrintData | 'loading' | 'preparing' | 'missing';

/**
 * The song arrives in the URL hash. Move it to session storage and clean the
 * address, because browsers print the address at the foot of the page.
 */
function readSheet(): SheetState {
  const { hash, pathname } = window.location;
  if (hash === PRINT_PREPARING_HASH) return 'preparing';
  const fromHash = readPrintHash<SongPrintData>(hash);
  if (fromHash) {
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(fromHash));
      window.history.replaceState(null, '', pathname);
    } catch {
      // No storage: keep the data in the address so a reload still works.
    }
    return fromHash;
  }
  if (hash) return 'missing';
  try {
    const saved = sessionStorage.getItem(STORAGE_KEY);
    return saved ? (JSON.parse(saved) as SongPrintData) : 'missing';
  } catch {
    return 'missing';
  }
}

export default function PrintSongPage() {
  const [sheet, setSheet] = useState<SheetState>('loading');
  const [textSize, setTextSize] = useState<TextSize>('medium');
  const [showExtras, setShowExtras] = useState(true);
  const [showPractice, setShowPractice] = useState(false);

  useEffect(() => {
    const load = () => setSheet(readSheet());
    load();
    // The app opens this tab right away and fills in the hash once the translation is ready.
    window.addEventListener('hashchange', load);
    return () => window.removeEventListener('hashchange', load);
  }, []);

  useEffect(() => {
    if (typeof sheet !== 'object') return;
    const title = printDocumentTitle(sheet);
    const apply = () => {
      if (document.title !== title) document.title = title;
    };
    apply();
    // Next.js puts the site's own title back once the page has loaded.
    const observer = new MutationObserver(apply);
    observer.observe(document.head, { childList: true, subtree: true, characterData: true });
    return () => observer.disconnect();
  }, [sheet]);

  if (sheet === 'loading' || sheet === 'preparing') {
    return (
      <Message>
        <p role="status" className="text-base">
          {sheet === 'preparing' ? 'Getting your translation ready to print…' : 'Loading…'}
        </p>
      </Message>
    );
  }

  const verses = sheet === 'missing' ? [] : toVerses(sheet.originalLines, sheet.translatedLines);
  if (sheet === 'missing' || verses.length === 0) {
    return (
      <Message>
        <h1 className="mb-2 text-xl font-semibold">There&apos;s no song here to print</h1>
        <p className="mb-6 text-base text-slate-700">Open a song in LyricsLeap, then press Print above the lyrics.</p>
        <Button asChild className="shadow-none hover:shadow-none">
          <Link href="/">Go to LyricsLeap</Link>
        </Button>
      </Message>
    );
  }

  const notes = sheet.notes ?? [];
  const words = sheet.words ?? [];
  const practice = toPractice(verses, sheet.practiceWords ?? []);
  const hasExtras = notes.length > 0 || words.length > 0;
  const extrasLabel = [notes.length > 0 && 'slang notes', words.length > 0 && 'saved words'].filter(Boolean).join(' and ');

  return (
    <div className="song-sheet-page flex-1 bg-slate-100 text-black">
      <header className="no-print border-b border-slate-300 bg-white">
        <div className="mx-auto flex max-w-[8.5in] flex-wrap items-center justify-between gap-x-6 gap-y-3 px-4 py-3">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <ToggleGroup
              type="single"
              value={textSize}
              onValueChange={(value: string) => value && setTextSize(value as TextSize)}
              aria-label="Text size"
            >
              {(['small', 'medium', 'large'] as const).map((size, i) => (
                <ToggleGroupItem
                  key={size}
                  value={size}
                  aria-label={`${size[0].toUpperCase()}${size.slice(1)} text`}
                  className="h-11 w-11 text-black hover:bg-slate-100 hover:text-black data-[state=on]:bg-slate-200 data-[state=on]:text-black"
                >
                  <span style={{ fontSize: 13 + i * 4 }}>A</span>
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
            {hasExtras && (
              <Option checked={showExtras} onChange={setShowExtras}>{extrasLabel[0].toUpperCase() + extrasLabel.slice(1)}</Option>
            )}
            {practice && (
              <Option checked={showPractice} onChange={setShowPractice}>Practice sheet</Option>
            )}
          </div>
          <Button onClick={() => window.print()} className="w-full shadow-none hover:shadow-none sm:w-auto">
            <Printer className="mr-2 h-4 w-4" /> Print or save as PDF
          </Button>
          {sheet.translatedLines && (
            <p className="w-full text-sm text-slate-700">
              Test yourself: fold the printed page down the middle to hide the English.
            </p>
          )}
        </div>
      </header>

      <main className="song-sheet" style={{ fontSize: TEXT_SIZES[textSize] }}>
        <h1 className="song-sheet-title" dir="auto">{sheet.title || 'Song lyrics'}</h1>
        {sheet.artist && <p className="song-sheet-artist" dir="auto">{sheet.artist}</p>}

        {sheet.translatedLines && (
          <div className="song-sheet-pair song-sheet-languages">
            <p>{sheet.sourceLanguage}</p>
            <p>English</p>
          </div>
        )}

        {verses.map((verse) => (
          <section
            key={verse[0].number}
            className={verse.length <= KEEP_TOGETHER_LINES ? 'song-sheet-verse song-sheet-keep' : 'song-sheet-verse'}
          >
            {verse.map((line) => (
              <div key={line.number} className={sheet.translatedLines ? 'song-sheet-pair' : 'song-sheet-single'}>
                <p dir="auto">
                  {line.number % 5 === 0 && <span className="song-sheet-number" aria-hidden="true">{line.number}</span>}
                  {line.original}
                </p>
                {sheet.translatedLines && <p className="song-sheet-english">{line.translation}</p>}
              </div>
            ))}
          </section>
        ))}

        {showExtras && notes.length > 0 && (
          <section className="song-sheet-extras">
            <h2>Slang and references</h2>
            <dl>
              {notes.map((note) => (
                <div key={note.term} className="song-sheet-keep">
                  <dt><span dir="auto">{note.term}</span> <small>line {note.line}</small></dt>
                  <dd>{note.explanation}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}

        {showExtras && words.length > 0 && (
          <section className="song-sheet-extras">
            <h2>Words you saved</h2>
            <dl className="song-sheet-words">
              {words.map((word) => (
                <div key={word.term} className="song-sheet-keep">
                  <dt dir="auto">{word.term}</dt>
                  <dd>{word.translation}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}

        {practice && showPractice && (
          <section className="song-sheet-practice">
            <h2 className="song-sheet-title" dir="auto">{sheet.title || 'Song lyrics'}</h2>
            <p className="song-sheet-artist">Practice: write in the missing words</p>
            {practice.verses.map((verse) => (
              <div
                key={verse[0].line.number}
                className={verse.length <= KEEP_TOGETHER_LINES ? 'song-sheet-verse song-sheet-keep' : 'song-sheet-verse'}
              >
                {verse.map(({ line, parts }) => (
                  <div key={line.number} className={sheet.translatedLines ? 'song-sheet-pair' : 'song-sheet-single'}>
                    <p dir="auto">
                      {parts.map((part, i) =>
                        typeof part === 'string' ? part : (
                          <span key={i} className="song-sheet-blank">
                            <small>{part.blank}</small>
                            <span style={{ width: `${Math.min(10 + part.wordCount * 14, 45)}mm` }} />
                          </span>
                        ),
                      )}
                    </p>
                    {sheet.translatedLines && <p className="song-sheet-english">{line.translation}</p>}
                  </div>
                ))}
              </div>
            ))}
            <div className="song-sheet-extras">
              <h2>Answers</h2>
              <dl className="song-sheet-words">
                {practice.answers.map(({ answer, translation }, i) => (
                  <div key={i} className="song-sheet-keep">
                    <dt dir="auto">{i + 1}. {answer}</dt>
                    <dd>{translation}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </section>
        )}

        <p className="song-sheet-credit">
          {sheet.translatedLines && 'Translated with AI, so it may not be perfect. '}Made with lyricsleap.com
        </p>
      </main>
    </div>
  );
}

function Option({ checked, onChange, children }: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  children: React.ReactNode;
}) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="h-4 w-4" />
      <span>{children}</span>
    </label>
  );
}

function Message({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-white p-6 text-center text-black">
      {children}
    </div>
  );
}
