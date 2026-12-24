'use client';

const KEYS = ['á', 'é', 'í', 'ó', 'ú', 'ñ'];

/** Accent shortcuts above the phone keyboard, for English keyboards. */
export function AccentRow({ onInsert }: { onInsert: (char: string) => void }) {
  return (
    <div className="flex justify-between gap-1.5">
      {KEYS.map(k => (
        <button
          key={k}
          type="button"
          aria-label={`Insert ${k}`}
          onMouseDown={e => {
            e.preventDefault();
            onInsert(k);
          }}
          className="min-h-11 flex-1 rounded-lg border border-cita-rule bg-cita-paper-2 text-center font-cita-serif text-[19px] text-cita-ink hover:border-cita-rule-2"
        >
          {k}
        </button>
      ))}
    </div>
  );
}
