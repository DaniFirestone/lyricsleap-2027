import { Button } from '@/components/ui/button';

/** Full-page note on a print tab, when there is nothing to print (yet). */
export function PrintMessage({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-white p-6 text-center text-black">
      {children}
    </div>
  );
}

export function NothingToPrint({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <PrintMessage>
      <h1 className="mb-2 text-xl font-semibold">{title}</h1>
      <p className="mb-6 text-base text-slate-700">{children}</p>
      <Button asChild className="shadow-none hover:shadow-none">
        <a href="/">Go to LyricsLeap</a>
      </Button>
    </PrintMessage>
  );
}
