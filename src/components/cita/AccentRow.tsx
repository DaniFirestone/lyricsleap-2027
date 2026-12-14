'use client';

const KEYS = ['á', 'é', 'í', 'ó', 'ú', 'ñ'];

/** Accent shortcuts above the phone keyboard, for English keyboards. */
export function AccentRow({ onInsert }: { onInsert: (char: string) => void }) {
  return (
    <div className="flex justify-between gap-1 border-y border-cita-rule py-1.5">
      {KEYS.map(k => (
        <button
          key={k}
          type="button"
          onMouseDown={e => {
            e.preventDefault();
            onInsert(k);
          }}
          className="flex-1 py-1 text-center font-cita-serif text-[15px] text-cita-ink hover:text-cita-ink-2"
        >
          {k}
        </button>
      ))}
    </div>
  );
}
