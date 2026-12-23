/** Opening of José Martí's "Cultivo una rosa blanca" (1891, public domain), with our own translation. */
const SAMPLE_LINES = [
  ['Cultivo una rosa blanca', 'I grow a white rose'],
  ['en junio como en enero', 'in June as in January'],
  ['para el amigo sincero', 'for the sincere friend'],
  ['que me da su mano franca.', 'who gives me an open hand.'],
] as const;

/** A small picture of what Print gives you: the original with the English beside each line. */
export function PrintedSheetPreview() {
  return (
    <figure>
      <div className="rounded-sm bg-white px-5 py-7 text-slate-900 sm:px-7" style={{ fontFamily: 'Georgia, "Times New Roman", serif' }}>
        <p className="text-center text-lg">Cultivo una rosa blanca</p>
        <p className="mb-5 text-center text-sm text-slate-600">by José Martí</p>
        <div className="space-y-2 text-sm">
          {SAMPLE_LINES.map(([original, english]) => (
            <div key={original} className="grid grid-cols-2 gap-4">
              <p lang="es">{original}</p>
              <p className="italic text-slate-600">{english}</p>
            </div>
          ))}
        </div>
      </div>
      <figcaption className="mt-2 text-xs text-muted-foreground">Example of a printed page</figcaption>
    </figure>
  );
}
