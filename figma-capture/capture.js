#!/usr/bin/env node
/**
 * capture.js — Playwright screenshot pipeline
 *
 * Usage:
 *   node capture.js config/lyricsleap.config.js
 *
 * Outputs:
 *   output/<app-name>/screenshots/<viewport>-<route-name>.png
 *   output/<app-name>/manifest.json
 */

require('dotenv').config();
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

// ─── Helpers ──────────────────────────────────────────────────────────────────

function slugify(str) {
  return str.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function log(msg) {
  process.stdout.write(msg + '\n');
}

// ─── Auth ─────────────────────────────────────────────────────────────────────

/**
 * Authenticate a browser context. Supported auth types:
 *
 *   { type: 'form', loginUrl: '/login',
 *     fields: { '#email': 'user@example.com', '#password': 'secret' },
 *     submitSelector: '[type="submit"]',          // optional, falls back to Enter
 *     successUrl: '/dashboard'                    // optional, URL to wait for after login
 *   }
 *
 *   { type: 'cookies', cookies: [{ name, value, domain, path }] }
 *
 *   { type: 'localStorage', items: { key: 'value', ... } }
 */
async function authenticate(context, baseUrl, auth) {
  if (!auth) return;

  if (auth.type === 'form') {
    const page = await context.newPage();
    log(`  🔑 Logging in via form at ${auth.loginUrl}…`);

    await page.goto(`${baseUrl}${auth.loginUrl}`, { waitUntil: 'domcontentloaded' });

    for (const [selector, value] of Object.entries(auth.fields)) {
      await page.locator(selector).fill(value);
    }

    if (auth.submitSelector) {
      await page.locator(auth.submitSelector).click();
    } else {
      await page.keyboard.press('Enter');
    }

    if (auth.successUrl) {
      await page.waitForURL(`**${auth.successUrl}**`, { timeout: 15000 });
    } else {
      await page.waitForLoadState('networkidle', { timeout: 15000 });
    }

    log(`  ✅ Login successful`);
    await page.close();

  } else if (auth.type === 'cookies') {
    await context.addCookies(auth.cookies);
    log(`  🍪 Injected ${auth.cookies.length} cookies`);

  } else if (auth.type === 'localStorage') {
    const page = await context.newPage();
    await page.goto(baseUrl, { waitUntil: 'domcontentloaded' });
    for (const [key, value] of Object.entries(auth.items)) {
      await page.evaluate(([k, v]) => localStorage.setItem(k, v), [key, value]);
    }
    await page.close();
    log(`  📦 Set ${Object.keys(auth.items).length} localStorage items`);
  }
}

// ─── Route-level actions ───────────────────────────────────────────────────────

/**
 * Execute pre-screenshot actions on a page. Each action:
 *   { type: 'click',              selector: '...' }
 *   { type: 'fill',               selector: '...', value: '...' }
 *   { type: 'wait',               ms: 1000 }
 *   { type: 'waitForSelector',    selector: '...' }
 *   { type: 'scroll',             y: 500 }
 *   { type: 'hover',              selector: '...' }
 *   { type: 'dismiss',            selector: '...' }     // click if visible, ignore if not
 *   { type: 'localStorage',       items: { key: 'val' } } // set keys then reload
 *   { type: 'capturePopupUrl',    selector: '...' }     // intercept window.open → navigate there
 */
async function runActions(page, actions = [], baseUrl = '') {
  for (const action of actions) {
    switch (action.type) {
      case 'click':
        await page.locator(action.selector).click();
        break;
      case 'fill':
        await page.locator(action.selector).fill(action.value);
        break;
      case 'wait':
        await page.waitForTimeout(action.ms ?? 1000);
        break;
      case 'waitForSelector':
        await page.locator(action.selector).waitFor({ state: 'visible' });
        break;
      case 'scroll':
        await page.evaluate((y) => window.scrollTo(0, y), action.y ?? 0);
        break;
      case 'hover':
        await page.locator(action.selector).hover();
        break;
      case 'dismiss':
        // Click to close an overlay if it exists, silently skip if not
        try {
          const el = page.locator(action.selector);
          if (await el.isVisible({ timeout: 2000 })) await el.click();
        } catch { /* ignore */ }
        break;
      case 'localStorage':
        // Seed localStorage keys then reload so the page reads them on mount
        await page.evaluate((items) => {
          for (const [key, value] of Object.entries(items)) {
            localStorage.setItem(key, typeof value === 'string' ? value : JSON.stringify(value));
          }
        }, action.items);
        await page.reload({ waitUntil: 'networkidle' });
        break;
      case 'capturePopupUrl':
        // For pages that call window.open() (like print views):
        // Override window.open to capture the URL instead of opening a popup,
        // then navigate this page there so we can screenshot the print view directly.
        await page.evaluate(() => {
          window.__capturedPopupUrl = null;
          const orig = window.open;
          window.open = (url) => { window.__capturedPopupUrl = url; window.open = orig; return null; };
        });
        await page.locator(action.selector).click();
        await page.waitForTimeout(600);
        const popupUrl = await page.evaluate(() => window.__capturedPopupUrl);
        if (popupUrl) {
          const fullUrl = popupUrl.startsWith('http') ? popupUrl : `${baseUrl}${popupUrl}`;
          await page.goto(fullUrl, { waitUntil: 'networkidle' });
          log(`     → followed popup to: ${fullUrl}`);
        } else {
          log(`     ⚠ capturePopupUrl: no popup URL was captured — button may not call window.open`);
        }
        break;
    }
  }
}

// ─── Main ─────────────────────────────────────────────────────────────────────

async function capture(configPath) {
  const config = require(path.resolve(configPath));
  const appSlug = slugify(config.name);
  const outputDir = path.join('output', appSlug);
  const screenshotsDir = path.join(outputDir, 'screenshots');
  const delay = parseInt(process.env.CAPTURE_DELAY ?? config.captureDelay ?? 800, 10);

  fs.mkdirSync(screenshotsDir, { recursive: true });

  log(`\n🎬 Capturing: ${config.name}`);
  log(`   Base URL : ${config.baseUrl}`);
  log(`   Viewports: ${config.viewports.map(v => v.name).join(', ')}`);
  log(`   Routes   : ${config.routes.length}`);
  log(`   Output   : ${outputDir}\n`);

  const browser = await chromium.launch({ headless: true });

  const manifest = {
    name: config.name,
    figmaFileName: config.figmaFileName ?? `${config.name} — Source of Truth`,
    baseUrl: config.baseUrl,
    capturedAt: new Date().toISOString(),
    screens: [],
  };

  for (const viewport of config.viewports) {
    log(`📐 Viewport: ${viewport.name} (${viewport.width}×${viewport.height})`);

    const context = await browser.newContext({
      viewport: { width: viewport.width, height: viewport.height },
      deviceScaleFactor: viewport.deviceScaleFactor ?? 2, // retina for crisp captures
      userAgent: viewport.userAgent,                      // optional override
    });

    // Authenticate once per context (session carries across pages)
    await authenticate(context, config.baseUrl, config.auth ?? null);

    const page = await context.newPage();

    for (const route of config.routes) {
      const routeSlug = slugify(route.name);
      const filename = `${slugify(viewport.name)}-${routeSlug}.png`;
      const filepath = path.join(screenshotsDir, filename);

      const url = route.fullUrl ?? `${config.baseUrl}${route.path}`;

      try {
        await page.goto(url, { waitUntil: 'networkidle', timeout: 30000 });

        // Extra delay for animated/lazy-loaded content
        if (delay > 0) await page.waitForTimeout(delay);

        // Run any pre-screenshot actions
        await runActions(page, route.actions ?? [], config.baseUrl);

        // Take screenshot
        const screenshotOptions = {
          path: filepath,
          fullPage: route.fullPage !== false,
        };

        if (route.clip) {
          screenshotOptions.fullPage = false;
          screenshotOptions.clip = route.clip;
        }

        await page.screenshot(screenshotOptions);

        // Record in manifest
        manifest.screens.push({
          name: route.name,
          group: route.group ?? 'Screens',
          route: route.path ?? url,
          viewport: viewport.name,
          viewportWidth: viewport.width,
          viewportHeight: viewport.height,
          filename,
          filepath,
          auth: !!config.auth,
        });

        log(`   ✓ ${route.name}`);

      } catch (err) {
        log(`   ✗ ${route.name} — ${err.message}`);
        manifest.screens.push({
          name: route.name,
          group: route.group ?? 'Screens',
          route: route.path ?? url,
          viewport: viewport.name,
          viewportWidth: viewport.width,
          viewportHeight: viewport.height,
          filename,
          filepath,
          auth: !!config.auth,
          error: err.message,
        });
      }
    }

    await page.close();
    await context.close();
  }

  await browser.close();

  // Write manifest
  const manifestPath = path.join(outputDir, 'manifest.json');
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));

  const successful = manifest.screens.filter(s => !s.error).length;
  const failed = manifest.screens.filter(s => s.error).length;

  log(`\n✅ Done — ${successful} captured${failed > 0 ? `, ${failed} failed` : ''}`);
  log(`📋 Manifest: ${manifestPath}`);
  log(`\nNext step: node push-to-figma.js ${manifestPath}\n`);

  return manifest;
}

// ─── CLI ──────────────────────────────────────────────────────────────────────

const configPath = process.argv[2];
if (!configPath) {
  console.error('Usage: node capture.js <config-file>\nExample: node capture.js config/lyricsleap.config.js');
  process.exit(1);
}

capture(configPath).catch((err) => {
  console.error('Fatal error:', err);
  process.exit(1);
});
