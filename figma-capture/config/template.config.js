/**
 * Template config — copy this for each new app
 *
 * Copy to: config/<app-name>.config.js
 * Run:     node capture.js config/<app-name>.config.js
 */
module.exports = {
  // ── Identity ───────────────────────────────────────────────────────────────
  name: 'My App',                               // used for output folder + Figma file name
  figmaFileName: 'My App — Source of Truth',   // exact Figma file title
  baseUrl: 'https://myapp.example.com',

  // ── Auth ───────────────────────────────────────────────────────────────────
  // Set to null if the app has no auth.
  //
  // Option A — Form login (most common):
  auth: {
    type: 'form',
    loginUrl: '/login',
    fields: {
      // CSS selectors → values
      'input[name="email"]':    'testuser@example.com',
      'input[name="password"]': 'supersecret',
    },
    submitSelector: 'button[type="submit"]',   // or omit to press Enter
    successUrl: '/dashboard',                  // URL fragment to wait for after login
  },

  // Option B — Inject cookies (if you have a session token):
  // auth: {
  //   type: 'cookies',
  //   cookies: [
  //     { name: 'session', value: 'abc123', domain: 'myapp.example.com', path: '/' },
  //   ],
  // },

  // Option C — localStorage token (e.g. JWT stored by the app):
  // auth: {
  //   type: 'localStorage',
  //   items: {
  //     'authToken': 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
  //   },
  // },

  // ── Timing ─────────────────────────────────────────────────────────────────
  captureDelay: 800,  // ms to wait after networkidle before screenshotting

  // ── Viewports ──────────────────────────────────────────────────────────────
  viewports: [
    { name: 'Desktop', width: 1440, height: 900, deviceScaleFactor: 2 },
    { name: 'Tablet',  width: 768,  height: 1024, deviceScaleFactor: 2 },
    { name: 'Mobile',  width: 390,  height: 844,  deviceScaleFactor: 3 },
  ],

  // ── Routes ─────────────────────────────────────────────────────────────────
  routes: [
    // Public pages
    {
      path: '/',
      name: 'Home',
      group: 'Marketing',
    },
    {
      path: '/about',
      name: 'About',
      group: 'Marketing',
    },

    // Auth-gated pages (captured after login above)
    {
      path: '/dashboard',
      name: 'Dashboard',
      group: 'App',
    },
    {
      path: '/settings',
      name: 'Settings — General',
      group: 'App',
    },

    // Example: viewport-only capture (no full scroll)
    {
      path: '/dashboard',
      name: 'Dashboard — Above Fold',
      group: 'App',
      fullPage: false,
    },

    // Example: capture with pre-actions (open a modal, fill a search, etc.)
    {
      path: '/dashboard',
      name: 'Dashboard — Search Open',
      group: 'App',
      fullPage: false,
      actions: [
        { type: 'click',           selector: '[data-testid="search-button"]' },
        { type: 'waitForSelector', selector: '[data-testid="search-modal"]' },
        { type: 'wait',            ms: 400 },
      ],
    },

    // Example: dismiss a cookie banner before capturing
    {
      path: '/blog',
      name: 'Blog Index',
      group: 'Marketing',
      actions: [
        { type: 'dismiss', selector: '#cookie-banner button' },
      ],
    },

    // Example: seed localStorage then reload (for print/export views that read from storage)
    // Find the real key names in DevTools: Object.entries(localStorage).forEach(([k,v]) => console.log(k))
    {
      path: '/print-view',
      name: 'Print View — Seeded',
      group: 'Print',
      fullPage: true,
      actions: [
        {
          type: 'localStorage',
          items: {
            'myapp_print_data': JSON.stringify({ title: 'Sample', lines: ['one', 'two'] }),
          },
        },
        { type: 'wait', ms: 800 },
      ],
    },

    // Example: external full URL (overrides baseUrl)
    // {
    //   fullUrl: 'https://other.domain.com/page',
    //   name: 'External Page',
    //   group: 'Misc',
    // },
  ],
};
