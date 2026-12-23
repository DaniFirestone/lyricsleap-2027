/** Our own sample lyrics, so they are safe to show in public. */
const SAMPLE_LINES = [
  ['Ey, la luna está bajando por la calle', 'Hey, the moon is coming down the street'],
  ['Y mi abuela me llama pa’ cenar', 'And my grandma is calling me to dinner'],
  ['Tengo arena en los zapato’, sal en el pelo', 'I’ve got sand in my shoes, salt in my hair'],
  ['Y ninguna prisa por llegar', 'And no hurry to get there'],
] as const;

/** A small picture of the sheet from /print-song: both languages, slang notes and saved words. Keep it in step with that page. */
export function PrintedSheetPreview() {
  return (
    <figure>
      <div className="rounded-sm bg-white px-5 py-6 text-slate-900 sm:px-6" style={{ fontFamily: 'Georgia, "Times New Roman", serif' }}>
        <p className="text-lg font-bold">Un ratito más</p>
        <div className="mt-3 grid grid-cols-2 gap-4 border-b border-slate-400 pb-1 text-xs text-slate-600">
          <p>Spanish</p>
          <p>English</p>
        </div>
        <div className="mt-3 space-y-2 text-sm">
          {SAMPLE_LINES.map(([original, english]) => (
            <div key={original} className="grid grid-cols-2 gap-4">
              <p lang="es">{original}</p>
              <p className="text-slate-600">{english}</p>
            </div>
          ))}
        </div>
        <div className="mt-4 grid grid-cols-2 gap-4 border-t border-slate-400 pt-3 text-xs">
          <div>
            <p className="mb-1 font-bold">Slang and references</p>
            <p><span lang="es" className="font-bold">pa’</span> Short for “para” (for, to).</p>
          </div>
          <div>
            <p className="mb-1 font-bold">Words you saved</p>
            <p><span lang="es" className="font-bold">prisa</span> hurry</p>
          </div>
        </div>
      </div>
      <figcaption className="mt-2 text-xs text-muted-foreground">A shortened example of a printed song</figcaption>
    </figure>
  );
}
