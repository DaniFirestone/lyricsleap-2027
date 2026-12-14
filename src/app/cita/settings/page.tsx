'use client';

import Link from 'next/link';
import { useRef, useState } from 'react';
import { PageMark } from '@/components/cita/PageMark';
import { usePreferences, type ViewMode } from '@/contexts/PreferencesContext';
import { clearCitas, useCitas } from '@/hooks/use-citas';
import { syncCitasNow, useCitaSync } from '@/hooks/use-cita-sync';
import { agoLabel } from '@/lib/cita/format';
import { mergeCitaImport, parseCitaImport } from '@/lib/cita/import';
import { updateSettings } from '@/lib/cita/collection';
import type { CitaSettings } from '@/lib/cita/types';
import { cn } from '@/lib/utils';

export default function CitaSettingsPage() {
  const { data, update } = useCitas();
  const { viewMode, setViewMode } = usePreferences();
  const [confirming, setConfirming] = useState(false);
  const [importNote, setImportNote] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const sync = useCitaSync();
  const account = sync.account;
  const set = (patch: Partial<CitaSettings>) => update(d => updateSettings(d, patch));
  const seen = data.cards.filter(c => c.firstSeen).length;

  const exportData = () => {
    const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), ...data }, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `palabra-cita-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const importFile = async (file: File) => {
    const parsed = parseCitaImport(await file.text());
    if (!parsed) {
      setImportNote('No citas or review history found in that file.');
      return;
    }
    let result = { added: 0, updated: 0 };
    update(d => {
      const r = mergeCitaImport(d, parsed.data);
      result = r;
      return r.data;
    });
    const parts = [
      result.added && `${result.added} added`,
      result.updated && `${result.updated} updated with newer reviews`,
    ].filter(Boolean);
    setImportNote(parts.length ? `Imported: ${parts.join(', ')}.` : 'Everything in that file was already here.');
  };

  return (
    <main className="flex min-h-[80vh] flex-col">
      <header className="flex items-center justify-between border-b border-cita-rule pb-3.5 text-[12px] tracking-[0.06em] text-cita-ink-3">
        <Link href="/cita" aria-label="palabra cita home">
          <PageMark size="sm" />
        </Link>
        <span>settings</span>
        <Link href="/cita" className="text-[18px] leading-none opacity-50 hover:opacity-100" aria-label="Close">
          ×
        </Link>
      </header>

      <div className="mx-auto w-full max-w-[460px] space-y-9 pt-10">
        <Setting
          label="Accent and typo handling"
          help={
            data.settings.inputStrictness === 'forgiving'
              ? 'A missing tilde or a small typo still counts, with a note.'
              : 'Only the exact word counts.'
          }
          value={data.settings.inputStrictness}
          options={[
            ['forgiving', 'Forgiving'],
            ['strict', 'Strict'],
          ]}
          onChange={v => set({ inputStrictness: v })}
        />
        <Setting
          label="Audio"
          value={data.settings.audioMode}
          options={[
            ['on-demand', 'On demand'],
            ['auto', 'Auto on reveal'],
          ]}
          onChange={v => set({ audioMode: v })}
        />
        <Setting<ViewMode>
          label="View"
          help="Detailed adds parts of speech, strength dots and word stats. Shared with LyricsLeap."
          value={viewMode}
          options={[
            ['simple', 'Simple'],
            ['detailed', 'Detailed'],
          ]}
          onChange={setViewMode}
        />
        {viewMode === 'detailed' && (
          <Setting<string>
            label="New words per day"
            value={String(data.settings.newPerDay)}
            options={[
              ['5', '5'],
              ['12', '12'],
              ['20', '20'],
            ]}
            onChange={v => set({ newPerDay: Number(v) })}
          />
        )}

        <div className="space-y-2 border-t border-cita-rule pt-8 text-[13px] tracking-[0.02em] text-cita-ink-2">
          <p className="text-[11px] tracking-[0.06em] text-cita-ink-3">
            {account
              ? `Saved on this device and to ${account.email}`
              : 'Your citas are saved on this device'}
            {seen ? ` · ${seen} sentence${seen === 1 ? '' : 's'} reviewed` : ''}.
          </p>
          {account && (
            <p className="text-[11px] tracking-[0.06em] text-cita-ink-3" aria-live="polite">
              {sync.phase === 'syncing'
                ? 'Syncing…'
                : sync.phase === 'error'
                  ? `Not synced: ${sync.error}`
                  : sync.lastSyncedAt
                    ? `Synced ${agoLabel(new Date(sync.lastSyncedAt).toISOString())}.`
                    : ''}{' '}
              {sync.phase !== 'syncing' && (
                <button type="button" onClick={() => void syncCitasNow()} className="underline hover:text-cita-ink">
                  Sync now
                </button>
              )}
            </p>
          )}
          <button type="button" onClick={exportData} className="block hover:text-cita-ink">
            Export your data
          </button>
          <button type="button" onClick={() => fileRef.current?.click()} className="block hover:text-cita-ink">
            Import a file
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={e => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (file) void importFile(file);
            }}
          />
          {importNote && (
            <p className="text-[12px] text-cita-ink" aria-live="polite">
              {importNote}
            </p>
          )}
          {!confirming ? (
            <button type="button" onClick={() => setConfirming(true)} className="block hover:text-cita-ink">
              Forget my citas
            </button>
          ) : (
            <div className="rounded-md border border-cita-error-border p-3">
              <p className="text-[12px] text-cita-ink">
                {account
                  ? 'This removes every saved cita and all review history from this device and from your account. It can\u2019t be undone.'
                  : 'This removes every saved cita and all review history from this device. It can\u2019t be undone.'}
              </p>
              <div className="mt-3 flex gap-4 text-[12px]">
                <button
                  type="button"
                  onClick={() => {
                    clearCitas();
                    setConfirming(false);
                  }}
                  className="text-cita-error"
                >
                  Forget them
                </button>
                <button type="button" onClick={() => setConfirming(false)} className="hover:text-cita-ink">
                  Keep them
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}

function Setting<T extends string>({
  label,
  help,
  value,
  options,
  onChange,
}: {
  label: string;
  help?: string;
  value: T;
  options: [T, string][];
  onChange: (v: T) => void;
}) {
  return (
    <fieldset>
      <legend className="text-[11px] tracking-[0.06em] text-cita-ink-3">{label}</legend>
      <div className="mt-2 flex gap-5">
        {options.map(([v, text]) => (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={value === v}
            onClick={() => onChange(v)}
            className={cn(
              'font-cita-serif text-[16px] underline-offset-4',
              value === v ? 'text-cita-ink underline decoration-cita-ink-3' : 'text-cita-ink-3 hover:text-cita-ink-2',
            )}
          >
            {text}
          </button>
        ))}
      </div>
      {help && <p className="mt-1.5 text-[11px] leading-snug text-cita-ink-3">{help}</p>}
    </fieldset>
  );
}
