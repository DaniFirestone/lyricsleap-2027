import { FeedbackForm } from '@/components/lyricsleap/FeedbackForm';
import { FlatLink } from '@/components/lyricsleap/FlatLink';
import { PromoVideoFold } from '@/components/lyricsleap/PromoVideoFold';
import { PrintedSheetPreview } from '@/components/lyricsleap/PrintedSheetPreview';
import { WHATS_NEW } from '@/data/whats-new';

const headingClass = 'font-headline text-2xl font-bold';

export function AboutPageContent() {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <main className="container mx-auto max-w-3xl flex-grow space-y-14 px-6 py-10 sm:py-14">
        <section className="space-y-5">
          <h1 className="font-headline text-3xl font-bold sm:text-4xl">Learn a language from the songs you love</h1>
          <p className="leading-relaxed text-foreground/90">
            Pick a song or paste your own. Tap any line to see what it means, with the slang and cultural references
            explained. Tap a word to look closer, and save the ones you want to remember.
          </p>
          <div className="flex flex-wrap gap-3">
            <FlatLink href="/" solid>Try a song</FlatLink>
            <FlatLink href="/video">Go to the video page</FlatLink>
          </div>
          <PromoVideoFold />
        </section>

        <section className="grid items-center gap-8 sm:grid-cols-2" aria-labelledby="offline-heading">
          <div className="space-y-4">
            <h2 id="offline-heading" className={headingClass}>Then take it offline</h2>
            <p className="leading-relaxed text-foreground/90">
              Print a song with the English beside every line, or save it as a PDF to read where there&apos;s no signal.
              The slang notes and the words you saved from it come along too.
            </p>
            <p className="leading-relaxed text-foreground/90">
              Want to test yourself? Fold the page down the middle to hide the English, or add a practice sheet with
              your saved words left blank and the answers at the end.
            </p>
            <p className="text-sm text-muted-foreground">Open a song and choose Print.</p>
          </div>
          <PrintedSheetPreview />
        </section>

        <section className="space-y-4">
          <h2 className={headingClass}>Hi, I&apos;m Dani</h2>
          <p className="leading-relaxed text-foreground/90">
            I built LyricsLeap because I wanted a better way to understand the slang and cultural nuances in Spanish
            songs. Music can teach you so much more than vocabulary. I love printing a song with its translation
            and taking it with me.
          </p>
          <p className="text-sm text-muted-foreground">
            The translations and notes are written by AI, so some will be wrong. If you spot one, please tell me below.
          </p>
        </section>

        <div id="feedback" className="scroll-mt-4">
          <FeedbackForm />
        </div>

        <section className="space-y-4">
          <h2 className={headingClass}>What&apos;s new</h2>
          <p className="text-sm text-muted-foreground">{WHATS_NEW.date}</p>
          <ul className="list-disc space-y-2 pl-5 text-sm text-foreground/90">
            {WHATS_NEW.items.map((item) => <li key={item}>{item}</li>)}
          </ul>
        </section>
      </main>

      <footer className="border-t p-4 text-center text-sm text-muted-foreground">LyricsLeap by Dani F.</footer>
    </div>
  );
}
