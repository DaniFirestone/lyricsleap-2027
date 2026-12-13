# About Page + Feedback Form — Portable Template

A reusable recipe for building an About page with a bio card, "How to Help" card, feedback form, "Other Apps & Tools" card, release notes, and footer. Drop this file into the new app's repo (root or `.claude/`) so its assistant can rebuild the composition **in that app's own visual language**.

This doc describes **structure, data shapes, and behavior only**. Every color, font, and radius is yours to define — use your app's design tokens, not LyricsLeap's.

---

## What you're building

A single `/about` route that tells the story of the project, asks for feedback, cross-links sibling projects, and shows a release-notes log. One scrollable page, no tabs, no routing.

---

## Page composition

Render in this order, top to bottom:

1. **Header** — the app's standard top nav (not covered here; use your existing header).
2. **Title block** — centered `h1` with the app name and a version badge pulled from `RELEASES[0].version`.
3. **Bio card** — first-person "Hi, I'm X" narrative. Why you built it, how long you've spent on it, any honest caveats.
4. **How to Help card** — visually distinct (e.g., tinted background in your primary tone). One-paragraph intro + a 3-item bulleted list of concrete asks: share it, submit feedback, leave praise.
5. **Feedback form** — the `Praise & Suggestions` card. Dynamically imported client-side (`ssr: false`) so the form hydrates cleanly.
6. **Other Apps & Tools card** — 2-column grid of tiles linking to sibling projects. Supports a `coming-soon` status for unpublished entries (render as non-clickable).
7. **Release Notes card** — accordion of `RELEASES`, newest first. Initially shows the top 2; a "Show Previous Releases" button reveals the rest.
8. **Footer** — one line: `AppName © {year} by Author`. Year is computed in `useEffect` to avoid hydration mismatch.

---

## File layout (Next.js App Router)

```
src/
  app/
    about/
      page.tsx                  ← server component wrapper (~20 lines)
    actions.ts                  ← server actions incl. submitFeedback
  components/
    <app>/
      AboutPageClient.tsx       ← all client-side composition logic
      FeedbackForm.tsx          ← self-contained form
    ui/                         ← shadcn/ui primitives
  data/
    release-notes.ts            ← RELEASES array
    related-apps.ts             ← RELATED_APPS array
  lib/
    firebase.ts                 ← Firestore db export (if using Firebase)
```

`page.tsx` is a thin server component that sets `metadata` and renders `<Header />` + `<AboutPageClient />`. All state lives in the client component.

---

## Data modules

### `src/data/release-notes.ts`

```ts
export interface Release {
  version: string;
  date: string;                 // human-readable, e.g. "February 15, 2026"
  features?: string[];
  improvements?: string[];
  bugFixes?: string[];
}

export const RELEASES: Release[] = [
  {
    version: "1.0.0",
    date: "…",
    features: ["…"],
  },
  // newest first
];
```

Order is newest-first. `RELEASES[0]` is treated as "Latest" and gets a badge. Empty arrays or missing fields render nothing — no empty headers.

### `src/data/related-apps.ts`

```ts
export interface RelatedApp {
  name: string;
  description: string;
  url?: string;                 // omit for unpublished
  status?: "live" | "coming-soon";
}

export const RELATED_APPS: RelatedApp[] = [
  { name: "…", description: "…", status: "coming-soon" },
  { name: "…", description: "…", url: "https://…", status: "live" },
];
```

Tile without `url` renders as non-clickable. Tile with `status === "coming-soon"` shows a secondary badge.

---

## Feedback form

### Validation schema (zod)

```ts
const formSchema = z.object({
  message: z.string()
    .min(10, { message: "Feedback must be at least 10 characters." })
    .max(1000, { message: "Feedback must not be longer than 1000 characters." }),
  name: z.string().optional(),
  email: z.string().email({ message: "Please enter a valid email address." }).optional().or(z.literal("")),
});
```

- `message` required, 10–1000 chars.
- `name` and `email` optional. Blank email is accepted (hence `.or(z.literal(""))`).

### States

- **Form state** — react-hook-form with shadcn `Form`/`FormField`/`FormItem` wrappers. Message is a `<Textarea>` (`resize-y min-h-[100px]`); name + email share a `grid sm:grid-cols-2 gap-4` row.
- **Submitting** — submit button disabled, `Loader2` spinner inline.
- **Submitted** — replace the form body with a success block (party-popper icon, thank-you text, "Submit More Feedback" button that resets to the form state).
- **Error** — surface via toast (`useToast`); keep the form populated so the user can retry.

### Wrapper card

```
Card
  CardHeader
    CardTitle: "Praise & Suggestions" + icon (CheckCircle2 or similar)
    CardDescription: "Share what you love or ideas for the future.
                      Positive feedback is especially helpful in
                      demonstrating the community value of this project!"
  CardContent: form OR success block
```

Copy is a *suggestion* — tailor the voice to your app, but keep the bias toward inviting *praise*, not just complaints. That framing noticeably improves response quality.

### Client hydration note

Import the form dynamically from `AboutPageClient.tsx`:

```tsx
const FeedbackForm = dynamic(
  () => import('@/components/<app>/FeedbackForm').then(m => m.FeedbackForm),
  { loading: () => <Skeleton className="h-48 w-full" />, ssr: false }
);
```

`ssr: false` avoids form-state hydration noise; the Skeleton is what SSR renders.

---

## Server action — `submitFeedback`

Place in `src/app/actions.ts`. Pattern:

```ts
"use server";

import { collection, addDoc, serverTimestamp } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { Resend } from "resend";

interface FeedbackData {
  message: string;
  name?: string;
  email?: string;
}

export async function submitFeedback(
  data: FeedbackData
): Promise<{ success: boolean; error?: string }> {
  try {
    // 1. Persist to Firestore (authoritative).
    await addDoc(collection(db, "feedback"), {
      ...data,
      submittedAt: serverTimestamp(),
    });

    // 2. Fire-and-forget email notification (non-blocking on failure).
    if (process.env.RESEND_API_KEY && process.env.FEEDBACK_EMAIL_TO) {
      try {
        const resend = new Resend(process.env.RESEND_API_KEY);
        await resend.emails.send({
          from: "feedback@yourdomain.com",
          to: process.env.FEEDBACK_EMAIL_TO,
          subject: "New Feedback from <AppName>!",
          html: `
            <h1>New Feedback Received</h1>
            <p><strong>Name:</strong> ${data.name || "Not provided"}</p>
            <p><strong>Email:</strong> ${data.email || "Not provided"}</p>
            <hr>
            <p><strong>Message:</strong></p>
            <p>${data.message}</p>
          `,
        });
      } catch (emailError) {
        console.error("Resend email failed:", emailError);
        // swallow — the DB write already succeeded
      }
    }

    return { success: true };
  } catch (error) {
    console.error("Firestore write failed:", error);
    const message = error instanceof Error ? error.message : "Unknown error saving to the database.";
    return { success: false, error: message };
  }
}
```

**Key invariants:**

- Firestore write is the source of truth. If it fails, return `{ success: false }`.
- Email is optional and must not surface errors to the user. Log and move on.
- Return type is stable: `{ success: true }` on happy path, `{ success: false, error: string }` on failure. The client toasts `error`.

**Alternatives:** If the sibling app doesn't use Firebase, swap the write destination (Supabase, Turso, Airtable, a Slack webhook, plain SMTP) — the contract with the form stays the same. Keep the "primary persistence + optional notification" split.

---

## Component skeleton (style-guide-agnostic)

Use **semantic tokens** from your Tailwind/shadcn theme (`text-primary`, `bg-card`, `border-border`, `text-muted-foreground`, `font-headline`). **Do not paste raw hex values.** The substitution happens in your `globals.css` / `tailwind.config.ts`, not in the component.

### `AboutPageClient.tsx` skeleton

```tsx
"use client";

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Sparkles, Zap, HelpCircle, User, AppWindow } from "lucide-react";
import { RELEASES } from "@/data/release-notes";
import { RELATED_APPS } from "@/data/related-apps";
import { useEffect, useState } from "react";
import dynamic from "next/dynamic";

const FeedbackForm = dynamic(
  () => import("@/components/<app>/FeedbackForm").then(m => m.FeedbackForm),
  { loading: () => <Skeleton className="h-48 w-full" />, ssr: false }
);

export function AboutPageClient() {
  const [showAllReleases, setShowAllReleases] = useState(false);
  const [year, setYear] = useState<number | null>(null);
  const [isClient, setIsClient] = useState(false);

  useEffect(() => {
    setYear(new Date().getFullYear());
    setIsClient(true);
  }, []);

  const latestRelease = RELEASES[0];
  const releasesToShow = showAllReleases ? RELEASES : RELEASES.slice(0, 2);

  return (
    <div className="flex flex-col min-h-screen bg-background">
      <main className="flex-grow container mx-auto p-4 sm:p-6 max-w-4xl">
        {/* Title */}
        <div className="text-center mb-12">
          <h1 className="text-4xl font-headline font-bold text-primary mb-2">About <AppName></h1>
          {latestRelease && (
            <div className="text-muted-foreground">
              Version <Badge variant="secondary">{latestRelease.version}</Badge>
            </div>
          )}
        </div>

        <div className="space-y-8">
          {/* Bio */}
          <Card>
            <CardHeader>
              <CardTitle className="font-headline text-2xl flex items-center gap-2">
                <User className="h-6 w-6 text-primary" />
                Hi there! 👋 I'm <Name>.
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-foreground/90">
              {/* 2-4 first-person paragraphs */}
            </CardContent>
          </Card>

          {/* How to Help (tinted) */}
          <Card className="border-primary/20 bg-primary/5">
            <CardHeader>
              <CardTitle className="font-headline text-2xl flex items-center gap-2">
                <HelpCircle className="h-6 w-6 text-primary" />
                How to Help
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-foreground/90">
              <p>{/* one sentence framing */}</p>
              <ul className="list-disc list-inside space-y-2 text-sm">
                <li>Share it with people who'd find it useful.</li>
                <li>Submit bug reports or feature ideas through the feedback form.</li>
                <li><strong>Leave praise!</strong> Positive feedback helps keep the project alive.</li>
              </ul>
            </CardContent>
          </Card>

          {/* Feedback */}
          {isClient && <FeedbackForm />}

          {/* Other Apps & Tools */}
          {RELATED_APPS.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="font-headline text-2xl flex items-center gap-2">
                  <AppWindow className="h-6 w-6 text-primary" />
                  Other Apps & Tools
                </CardTitle>
                <CardDescription>Other projects I'm building.</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid sm:grid-cols-2 gap-4">
                  {RELATED_APPS.map((app) => {
                    const tileInner = (
                      <div className="flex flex-col gap-2 h-full">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="font-semibold text-foreground">{app.name}</h3>
                          {app.status === "coming-soon" && (
                            <Badge variant="secondary">Coming soon</Badge>
                          )}
                        </div>
                        <p className="text-sm text-muted-foreground">{app.description}</p>
                      </div>
                    );
                    const hasLink = app.url && app.url !== "#";
                    const tileClasses = "border border-border/50 rounded-lg p-4 h-full";
                    return hasLink ? (
                      <a
                        key={app.name}
                        href={app.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`${tileClasses} block hover:border-border transition-colors`}
                      >
                        {tileInner}
                      </a>
                    ) : (
                      <div key={app.name} className={tileClasses}>{tileInner}</div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Release Notes */}
          <Card>
            <CardHeader>
              <CardTitle className="font-headline text-2xl flex items-center gap-2">
                <Sparkles className="h-6 w-6 text-primary" />
                Release Notes
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <Accordion type="multiple" className="w-full">
                {releasesToShow.map((release, index) => (
                  <AccordionItem value={`v${release.version}`} key={release.version}>
                    <AccordionTrigger>
                      <div>
                        <h3 className="text-xl font-semibold flex items-center gap-2">
                          <span>v{release.version}</span>
                          {index === 0 && <Badge>Latest</Badge>}
                        </h3>
                        <p className="text-sm text-muted-foreground text-left">{release.date}</p>
                      </div>
                    </AccordionTrigger>
                    <AccordionContent>
                      <div className="space-y-4 pl-2">
                        {release.features?.length ? (
                          <div>
                            <h4 className="font-semibold text-sm text-primary mb-2 flex items-center gap-2">
                              <Zap className="h-4 w-4" /> New Features
                            </h4>
                            <ul className="list-disc list-inside space-y-1 text-sm text-foreground/80">
                              {release.features.map((f, i) => <li key={i}>{f}</li>)}
                            </ul>
                          </div>
                        ) : null}
                        {release.improvements?.length ? (
                          <div>
                            <h4 className="font-semibold text-sm text-accent mb-2 flex items-center gap-2">
                              <Sparkles className="h-4 w-4" /> Improvements
                            </h4>
                            <ul className="list-disc list-inside space-y-1 text-sm text-foreground/80">
                              {release.improvements.map((x, i) => <li key={i}>{x}</li>)}
                            </ul>
                          </div>
                        ) : null}
                        {release.bugFixes?.length ? (
                          <div>
                            <h4 className="font-semibold text-sm text-muted-foreground mb-2">Bug Fixes</h4>
                            <ul className="list-disc list-inside space-y-1 text-sm text-foreground/80">
                              {release.bugFixes.map((x, i) => <li key={i}>{x}</li>)}
                            </ul>
                          </div>
                        ) : null}
                      </div>
                    </AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
              {!showAllReleases && RELEASES.length > 2 && (
                <div className="text-center pt-4">
                  <Button variant="link" onClick={() => setShowAllReleases(true)}>
                    Show Previous Releases
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </main>

      <footer className="text-center p-4 border-t text-sm text-muted-foreground">
        <p><AppName> &copy; {year} by <Author></p>
      </footer>
    </div>
  );
}
```

---

## Style-guide swap points

The skeleton references semantic tokens. For your app to *look* like yours, define these in your theme (typically `src/app/globals.css` + `tailwind.config.ts`):

1. **CSS variables** — `--background`, `--foreground`, `--card`, `--primary`, `--primary-foreground`, `--accent`, `--muted-foreground`, `--border`. These power every class the skeleton uses.
2. **Font stack** — whatever `font-headline` and the default body font resolve to. LyricsLeap pairs Space Grotesk + Inter; pick your own pair.
3. **Card defaults** — border radius, border color, background. Your shadcn `Card` primitive may already set these; don't override per-instance unless your guide calls for it.
4. **"How to Help" tint** — `border-primary/20 bg-primary/5`. These use the `primary` token, so they'll follow your palette automatically.
5. **Icon color** — `text-primary`. Same story.
6. **Accent vs primary distinction** — the "Improvements" release-notes heading uses `text-accent`. Ensure you have a distinct accent token.

**Do not carry over** LyricsLeap's specific aesthetic rules (no-shadow, no-gradient, navy-only palette) unless they match your design language. That's a LyricsLeap constraint, not a universal one.

---

## Dependencies

- **Next.js 15+** app router
- **React 18+**
- **Tailwind CSS** with shadcn/ui primitives: `card`, `accordion`, `form`, `input`, `textarea`, `button`, `badge`, `skeleton`, `toast`
- **lucide-react** for icons
- **react-hook-form** + **@hookform/resolvers** + **zod** for the feedback form
- **firebase** (firestore) for feedback persistence — or swap per "Alternatives" above
- **resend** for email notifications (optional)

### Environment variables

```
RESEND_API_KEY=...            # optional; skip block if not set
FEEDBACK_EMAIL_TO=you@...     # optional; skip block if not set
# Plus whatever Firebase / your chosen persistence layer needs
```

---

## Copy tone notes

These shape *how* the content reads, not the literal wording:

- **Bio**: first person, warm, a little self-deprecating. Acknowledge the time you've put in without bragging. A small honest caveat (e.g., "written with AI help, rewrite coming") signals humility.
- **How to Help**: treat it like asking a favor from a friend. Three concrete asks — one social, one utilitarian, one emotional. End with a specific framing that *positive* feedback matters.
- **Feedback form title**: "Praise & Suggestions" (not "Contact Us" or "Feedback") primes the right kind of input.
- **Release notes entries**: active voice, user-visible outcomes ("Added X", "Fixed Y"), not implementation details. The reader cares what changed for them, not which file.
- **Footer**: one line, under-stated.

---

## Accessibility & behavior checklist

- Dynamic year via `useEffect` (not `new Date()` in render) to avoid SSR hydration mismatch.
- `target="_blank"` links always paired with `rel="noopener noreferrer"`.
- Submit button shows a spinner while in flight and is `disabled` to prevent double-submits.
- Error messages surface via toast, not inline alerts that could be missed.
- Tiles in the "Other Apps" grid are either full-link or non-interactive — no "link inside a link" traps.
- Click targets on tile links comfortably exceed 40×40px at default padding.

---

## When adapting this

1. Stand up the data files first (`release-notes.ts`, `related-apps.ts`) — even empty, they unblock the component.
2. Wire the feedback server action and confirm the Firestore write path before touching UI.
3. Build `AboutPageClient.tsx` top-down; verify each card renders before adding the next.
4. Swap tokens in your theme, not in components. If a color looks wrong, fix it in `globals.css` — don't patch it inline.
5. Run your app's type-checker; this skeleton is typed and will surface missing imports or mismatched schemas.
