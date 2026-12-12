#!/usr/bin/env node
/**
 * push-to-figma.js — Upload screenshots to Figma via REST API
 *
 * Usage:
 *   node push-to-figma.js output/lyricsleap/manifest.json
 *
 * What it does:
 *   1. Creates a new Figma file (or uses FIGMA_FILE_KEY env var to reuse one)
 *   2. Uploads each screenshot image → gets Figma image hash
 *   3. Writes output/<app>/figma-payload.json with file key + all image hashes
 *
 * Then you load figma-payload.json into the companion Figma plugin,
 * which creates the actual frames using the Plugin API.
 */

require('dotenv').config();
const fs   = require('fs');
const path = require('path');
const axios = require('axios');

const TOKEN   = process.env.FIGMA_TOKEN;
const TEAM_ID = process.env.FIGMA_TEAM_ID ?? '';

if (!TOKEN) {
  console.error('❌ FIGMA_TOKEN not set. Copy .env.example → .env and add your token.');
  process.exit(1);
}

const figma = axios.create({
  baseURL: 'https://api.figma.com/v1',
  headers: { 'X-Figma-Token': TOKEN },
});

// ─── Figma API helpers ────────────────────────────────────────────────────────

async function getUser() {
  const { data } = await figma.get('/me');
  return data;
}

async function createFile(name, teamId) {
  // Creates a minimal Figma file. If teamId is provided the file lands in that
  // team's drafts; otherwise it goes to the authenticated user's drafts.
  const payload = { name };
  if (teamId) payload.team_id = teamId;

  const { data } = await figma.post('/files', payload);
  return data; // { key, name, ... }
}

/**
 * Upload an image file to a Figma file and return the image hash.
 * The hash can be used as an imageFill in the Figma plugin.
 *
 * Endpoint: POST /images/:file_key
 * Returns: { error: false, meta: { images: { <hash>: <s3_url> } } }
 */
async function uploadImage(fileKey, imagePath) {
  const imageData = fs.readFileSync(imagePath);
  const ext = path.extname(imagePath).slice(1).toLowerCase();
  const contentType = ext === 'jpg' ? 'image/jpeg' : `image/${ext}`;

  // Step 1: request an upload URL from Figma
  const { data: uploadMeta } = await figma.post(
    `/images/${fileKey}`,
    imageData,
    {
      headers: {
        'Content-Type': contentType,
        'Content-Length': imageData.length,
      },
    }
  );

  // Figma returns { error: false, meta: { images: { HASH: 'https://...' } } }
  if (uploadMeta.error) {
    throw new Error(`Figma image upload error: ${JSON.stringify(uploadMeta)}`);
  }

  const hash = Object.keys(uploadMeta.meta.images)[0];
  return hash;
}

// ─── Main ─────────────────────────────────────────────────────────────────────

async function push(manifestPath) {
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const outputDir = path.dirname(manifestPath);

  log(`\n🚀 Pushing to Figma: ${manifest.name}`);
  log(`   ${manifest.screens.length} screens to upload\n`);

  // Verify token
  try {
    const user = await getUser();
    log(`   Authenticated as: ${user.email}`);
  } catch (err) {
    log(`❌ Token check failed: ${err.response?.data?.err ?? err.message}`);
    process.exit(1);
  }

  // Create or reuse a Figma file
  let fileKey = process.env.FIGMA_FILE_KEY ?? '';
  if (fileKey) {
    log(`   Reusing existing file: ${fileKey}`);
  } else {
    log(`   Creating Figma file: "${manifest.figmaFileName}"…`);
    try {
      const file = await createFile(manifest.figmaFileName, TEAM_ID);
      fileKey = file.key;
      log(`   ✅ File created: https://www.figma.com/file/${fileKey}`);
    } catch (err) {
      log(`❌ File creation failed: ${err.response?.data?.err ?? err.message}`);
      log(`   You can create a blank file manually in Figma, copy its key from`);
      log(`   the URL (figma.com/file/KEY/...), and set FIGMA_FILE_KEY=KEY in .env`);
      process.exit(1);
    }
  }

  // Upload all screenshots
  log(`\n📤 Uploading screenshots…`);
  const screens = [];
  let ok = 0, fail = 0;

  for (const screen of manifest.screens) {
    if (screen.error) {
      log(`   ⚠️  Skipping ${screen.name} (${screen.viewport}) — capture error`);
      fail++;
      continue;
    }

    const screenshotPath = screen.filepath;
    if (!fs.existsSync(screenshotPath)) {
      log(`   ⚠️  Skipping ${screen.name} — file not found: ${screenshotPath}`);
      fail++;
      continue;
    }

    try {
      const imageHash = await uploadImage(fileKey, screenshotPath);
      screens.push({ ...screen, imageHash });
      log(`   ✓ ${screen.viewport} / ${screen.name}`);
      ok++;
    } catch (err) {
      log(`   ✗ ${screen.viewport} / ${screen.name} — ${err.message}`);
      fail++;
    }
  }

  // Write Figma payload for the plugin
  const payload = {
    figmaFileKey: fileKey,
    figmaFileUrl: `https://www.figma.com/file/${fileKey}`,
    appName: manifest.name,
    capturedAt: manifest.capturedAt,
    screens,
    layout: {
      frameSpacing: 80,        // px gap between frames
      groupSpacing: 200,       // px gap between viewport groups
      framePadding: 0,         // padding inside frames (leave 0 for full-bleed)
    },
  };

  const payloadPath = path.join(outputDir, 'figma-payload.json');
  fs.writeFileSync(payloadPath, JSON.stringify(payload, null, 2));

  log(`\n✅ Upload complete — ${ok} images uploaded${fail > 0 ? `, ${fail} skipped` : ''}`);
  log(`📦 Plugin payload: ${payloadPath}`);
  log(`\nNext step:`);
  log(`  1. Open Figma (desktop or web)`);
  log(`  2. Open the file: ${payload.figmaFileUrl}`);
  log(`  3. Run Plugins → figma-capture-import`);
  log(`  4. Paste the contents of figma-payload.json into the plugin\n`);

  return payload;
}

function log(msg) { process.stdout.write(msg + '\n'); }

// ─── CLI ──────────────────────────────────────────────────────────────────────

const manifestPath = process.argv[2];
if (!manifestPath) {
  console.error('Usage: node push-to-figma.js <manifest.json>');
  console.error('Example: node push-to-figma.js output/lyricsleap/manifest.json');
  process.exit(1);
}

push(manifestPath).catch((err) => {
  console.error('Fatal error:', err);
  process.exit(1);
});
