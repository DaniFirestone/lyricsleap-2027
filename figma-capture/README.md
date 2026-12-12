# figma-capture

Playwright screenshot pipeline → Figma REST API push → Figma Plugin import.

Captures every screen of a React/Next.js app at multiple viewports and builds a structured Figma source-of-truth file, fully automated after a one-time plugin install.

---

## How it works

```
node capture.js config/lyricsleap.config.js
  └─ Playwright screenshots → output/lyricsleap/screenshots/*.png
                             → output/lyricsleap/manifest.json

node push-to-figma.js output/lyricsleap/manifest.json
  └─ Creates Figma file via REST API
  └─ Uploads images → gets image hashes
  └─ output/lyricsleap/figma-payload.json

Figma Plugin: figma-capture-import
  └─ Paste figma-payload.json contents
  └─ Creates pages + frames + image fills in Figma
```

---

## Setup

### 1. Install dependencies

```bash
npm install
npx playwright install chromium
```

### 2. Get a Figma Personal Access Token

1. Go to **figma.com → Settings → Security**
2. Under **Personal access tokens**, click **Generate new token**
3. Name it (e.g. `figma-capture`), set expiry, enable **File content** scope (read + write)
4. Copy the token — you won't see it again

### 3. Configure environment

```bash
cp .env.example .env
# Edit .env and set FIGMA_TOKEN=your_token_here
```

Optionally set `FIGMA_TEAM_ID` (found in the Figma URL when you're inside a team: `figma.com/files/team/TEAM_ID/...`) to land new files inside "Connected Firestone Team". Leave blank to create in your personal Drafts.

### 4. Install the Figma plugin (one-time)

**In Figma Desktop:**
1. Go to **Plugins → Development → Import plugin from manifest**
2. Select `figma-plugin/manifest.json` from this folder
3. Plugin is now available as **figma-capture-import** under your Development plugins

**In Figma Web:**
1. Right-click the canvas → **Plugins → Development → Import plugin from manifest**
2. Same steps as above

---

## Running the pilot (LyricsLeap)

```bash
# Step 1 — capture screenshots
node capture.js config/lyricsleap.config.js

# Step 2 — upload to Figma, generate payload
node push-to-figma.js output/lyricsleap/manifest.json

# Step 3 — import into Figma
# Open the file URL printed by step 2
# Run Plugins → Development → figma-capture-import
# Paste the contents of output/lyricsleap/figma-payload.json
# Click "Import Frames →"
```

Or run both steps together:

```bash
npm run pilot
```

---

## Adding a new app

1. Copy `config/template.config.js` → `config/<appname>.config.js`
2. Fill in `name`, `baseUrl`, `auth`, `routes`
3. Run:

```bash
node capture.js config/<appname>.config.js
node push-to-figma.js output/<appname>/manifest.json
```

### Auth examples

**Email/password form:**
```js
auth: {
  type: 'form',
  loginUrl: '/login',
  fields: {
    'input[name="email"]':    'you@example.com',
    'input[name="password"]': 'your-password',
  },
  submitSelector: 'button[type="submit"]',
  successUrl: '/dashboard',
},
```

**Inject a session cookie:**
```js
auth: {
  type: 'cookies',
  cookies: [
    { name: 'session', value: 'abc123', domain: 'myapp.com', path: '/' },
  ],
},
```

**localStorage JWT:**
```js
auth: {
  type: 'localStorage',
  items: { authToken: 'eyJhbGci...' },
},
```

### Pre-screenshot actions

Add an `actions` array to any route to interact with the page before capturing:

```js
{
  path: '/dashboard',
  name: 'Dashboard — Search Open',
  group: 'App',
  actions: [
    { type: 'click',           selector: '[data-testid="search-btn"]' },
    { type: 'waitForSelector', selector: '[data-testid="search-modal"]' },
    { type: 'fill',            selector: '#search-input', value: 'test query' },
    { type: 'wait',            ms: 500 },
  ],
}
```

Supported action types: `click`, `fill`, `wait`, `waitForSelector`, `scroll`, `hover`, `dismiss`

---

## Reusing an existing Figma file

By default, `push-to-figma.js` creates a new Figma file on every run. To push into an existing file (e.g. to refresh screenshots after a design update):

```bash
FIGMA_FILE_KEY=AbCdEfGhIjKl node push-to-figma.js output/lyricsleap/manifest.json
```

Or add `FIGMA_FILE_KEY=...` to your `.env`. The file key is in the Figma URL:
`figma.com/file/FILEKEY/File-Name`

---

## Output structure

```
output/
  lyricsleap/
    screenshots/
      desktop-home.png
      desktop-song-list.png
      mobile-home.png
      mobile-song-list.png
    manifest.json        ← route/viewport metadata
    figma-payload.json   ← image hashes + Figma file key for the plugin
```

---

## Planned apps

| App | Config | Auth |
|-----|--------|------|
| LyricsLeap | `config/lyricsleap.config.js` | None |
| Write Away Atelier | `config/blogeditor.config.js` | TBD |
| apps.daniellefirestone.com | `config/apps.config.js` | Email/password |

---

## Troubleshooting

**`FIGMA_TOKEN not set`** → Make sure `.env` exists and contains `FIGMA_TOKEN=...`

**`File creation failed`** → Create a blank file manually in Figma, copy the key from the URL, and set `FIGMA_FILE_KEY=<key>` in `.env`

**Screenshot is blank/loading spinner** → Increase `captureDelay` in the config (try 2000–3000ms)

**Auth fails** → Check your selectors with browser DevTools. The login URL must match exactly.

**Plugin doesn't appear** → In Figma, go to Plugins → Development and confirm the manifest was imported
