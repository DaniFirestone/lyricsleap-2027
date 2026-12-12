/**
 * LyricsLeap — lyricsleap.com
 * Language learning via song lyrics. No auth required.
 *
 * UI structure (from live inspection):
 *   - / is the whole app, two-panel layout once a song is loaded:
 *       Left  — lyrics with interlinear translations + Hide Translation / Expand / Print buttons
 *       Right — "Context & Insights" panel (appears when a lyric line is clicked):
 *                 WORD BY WORD section, CULTURAL CONTEXT accordion
 *   - Nav: Home | About | refresh icon
 *   - /print-song and /print-flashcards open via window.open() with URL params
 *     (localStorage is empty — no state stored there)
 *   - /about — static page
 *
 * Capture strategy:
 *   Home is split into 4–5 entries to capture each major UI state.
 *   Print views use the capturePopupUrl action to intercept window.open(),
 *   grab the URL (with all its params), and navigate there directly.
 */
module.exports = {
  name: 'LyricsLeap',
  figmaFileName: 'LyricsLeap — Source of Truth',
  baseUrl: 'https://lyricsleap.com',

  auth: null,

  // React app needs time to hydrate + fetch song data
  captureDelay: 1500,

  viewports: [
    { name: 'Desktop', width: 1440, height: 900, deviceScaleFactor: 2 },
    { name: 'Mobile',  width: 390,  height: 844, deviceScaleFactor: 3 },
  ],

  routes: [

    // ── 1. Song Selection (empty/initial state) ──────────────────────────────
    // The app before any song is chosen — shows the song picker UI.
    {
      path: '/',
      name: 'Home — Song Selection',
      group: 'Home',
      fullPage: false,
    },

    // ── 2. Lyrics View ───────────────────────────────────────────────────────
    // Click the first song to load lyrics in the left panel.
    // Translation is visible, right panel is closed.
    {
      path: '/',
      name: 'Home — Lyrics View',
      group: 'Home',
      fullPage: false,
      actions: [
        // Wait for song cards to render
        { type: 'waitForSelector', selector: 'button, li, [role="listitem"]' },
        // Click the first song entry (adjust selector if capture fails)
        { type: 'click', selector: 'ul li:first-child, ol li:first-child, [role="list"] > *:first-child, button:first-of-type' },
        { type: 'wait', ms: 2000 },
        // Confirm lyrics panel is visible before shooting
        { type: 'waitForSelector', selector: 'button:has-text("Hide Translation"), button:has-text("Show Translation"), button:has-text("Print")' },
      ],
    },

    // ── 3. Context & Insights Panel ──────────────────────────────────────────
    // Load a song, then click a lyric line to open the right-hand panel.
    // Shows: WORD BY WORD breakdown + CULTURAL CONTEXT accordion.
    {
      path: '/',
      name: 'Home — Context & Insights',
      group: 'Home',
      fullPage: false,
      actions: [
        { type: 'waitForSelector', selector: 'ul li:first-child, ol li:first-child, [role="list"] > *:first-child' },
        { type: 'click', selector: 'ul li:first-child, ol li:first-child, [role="list"] > *:first-child' },
        { type: 'wait', ms: 2000 },
        { type: 'waitForSelector', selector: 'button:has-text("Print")' },
        // Click the first lyric line to open Context & Insights on the right
        { type: 'click', selector: 'p:first-of-type, [class*="line"]:first-child, [class*="lyric"]:first-child' },
        { type: 'wait', ms: 1500 },
        // Confirm the panel opened
        { type: 'waitForSelector', selector: 'text=Context & Insights, text=WORD BY WORD, [class*="insight"], [class*="context"]' },
      ],
    },

    // ── 4. Lyrics — Translation Hidden ──────────────────────────────────────
    // Same lyrics view but with translation toggled off ("Hide Translation" clicked).
    {
      path: '/',
      name: 'Home — Translation Hidden',
      group: 'Home',
      fullPage: false,
      actions: [
        { type: 'waitForSelector', selector: 'ul li:first-child, ol li:first-child, [role="list"] > *:first-child' },
        { type: 'click', selector: 'ul li:first-child, ol li:first-child, [role="list"] > *:first-child' },
        { type: 'wait', ms: 2000 },
        { type: 'waitForSelector', selector: 'button:has-text("Hide Translation")' },
        { type: 'click', selector: 'button:has-text("Hide Translation")' },
        { type: 'wait', ms: 500 },
      ],
    },

    // ── 5. Expanded View ─────────────────────────────────────────────────────
    // Click the "Expand" button to see the expanded lyrics/panel layout.
    {
      path: '/',
      name: 'Home — Expanded',
      group: 'Home',
      fullPage: false,
      actions: [
        { type: 'waitForSelector', selector: 'ul li:first-child, ol li:first-child, [role="list"] > *:first-child' },
        { type: 'click', selector: 'ul li:first-child, ol li:first-child, [role="list"] > *:first-child' },
        { type: 'wait', ms: 2000 },
        { type: 'waitForSelector', selector: 'button:has-text("Expand")' },
        { type: 'click', selector: 'button:has-text("Expand")' },
        { type: 'wait', ms: 500 },
      ],
    },

    // ── About ─────────────────────────────────────────────────────────────────
    {
      path: '/about',
      name: 'About',
      group: 'Static',
      fullPage: true,
    },

    // ── Print — Song / Lyrics ─────────────────────────────────────────────────
    // The Print button calls window.open('/print-song?...') with URL params.
    // capturePopupUrl intercepts window.open, grabs the full URL (with params),
    // and navigates this page there so we can screenshot the rendered print view.
    {
      path: '/',
      name: 'Print — Song / Lyrics',
      group: 'Print',
      fullPage: true,
      actions: [
        // Load a song so the Print button has data to pass
        { type: 'waitForSelector', selector: 'ul li:first-child, ol li:first-child, [role="list"] > *:first-child' },
        { type: 'click', selector: 'ul li:first-child, ol li:first-child, [role="list"] > *:first-child' },
        { type: 'wait', ms: 2000 },
        { type: 'waitForSelector', selector: 'button:has-text("Print")' },
        // Intercept window.open → navigate to the print URL directly
        { type: 'capturePopupUrl', selector: 'button:has-text("Print")' },
        { type: 'wait', ms: 1000 },
      ],
    },

    // ── Print — Flashcard Deck ────────────────────────────────────────────────
    // Same approach — find the flashcard print trigger and intercept its popup.
    // If flashcard printing lives behind a different button or panel, adjust the
    // selector to match (e.g. a "Print Flashcards" button in the flashcard panel).
    {
      path: '/',
      name: 'Print — Flashcard Deck',
      group: 'Print',
      fullPage: true,
      actions: [
        { type: 'waitForSelector', selector: 'ul li:first-child, ol li:first-child, [role="list"] > *:first-child' },
        { type: 'click', selector: 'ul li:first-child, ol li:first-child, [role="list"] > *:first-child' },
        { type: 'wait', ms: 2000 },
        // Open the flashcard panel first if it's behind a button
        { type: 'dismiss', selector: 'button:has-text("Flashcards"), button:has-text("flashcard"), [aria-label*="Flashcard"]' },
        { type: 'wait', ms: 800 },
        // Then intercept the print-flashcards popup
        { type: 'capturePopupUrl', selector: 'button:has-text("Print Flashcards"), button:has-text("Print flashcards"), a[href*="print-flashcard"]' },
        { type: 'wait', ms: 1000 },
      ],
    },

  ],
};
