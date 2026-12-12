/**
 * figma-capture-import — Plugin main thread (code.js)
 *
 * Receives a figma-payload.json from the UI, then:
 *   1. Creates one Figma page per group (e.g. "Marketing", "Core")
 *   2. Creates frames per viewport within each page
 *   3. Fills each frame with the corresponding image hash
 *   4. Arranges frames in a clean grid with labels
 */

figma.showUI(__html__, { width: 480, height: 560, title: 'figma-capture-import' });

figma.ui.onmessage = async (msg) => {
  if (msg.type === 'import') {
    await importScreenshots(msg.payload);
  }
};

async function importScreenshots(payload) {
  const { screens, layout, appName } = payload;

  const frameSpacing  = layout?.frameSpacing  ?? 80;
  const groupSpacing  = layout?.groupSpacing   ?? 200;

  // ── Gather unique groups ─────────────────────────────────────────────────
  const groups    = [...new Set(screens.map(s => s.group))];
  const viewports = [...new Set(screens.map(s => s.viewport))];

  let totalFrames = 0;

  // ── Process each group on its own Figma page ─────────────────────────────
  for (const group of groups) {
    const groupScreens = screens.filter(s => s.group === group);

    // Create or reuse a page for this group
    let page = figma.root.children.find(p => p.name === group);
    if (!page) {
      page = figma.createPage();
      page.name = group;
    }

    figma.currentPage = page;

    // ── Within the page, arrange viewports in columns ──────────────────────
    let xOffset = 0;

    for (const viewport of viewports) {
      const vpScreens = groupScreens.filter(s => s.viewport === viewport);
      if (vpScreens.length === 0) continue;

      // Viewport section label
      const vpLabel = figma.createText();
      await figma.loadFontAsync({ family: 'Inter', style: 'Bold' });
      vpLabel.fontName = { family: 'Inter', style: 'Bold' };
      vpLabel.characters = `${viewport}`;
      vpLabel.fontSize = 24;
      vpLabel.fills = [{ type: 'SOLID', color: { r: 0.4, g: 0.4, b: 0.4 } }];
      vpLabel.x = xOffset;
      vpLabel.y = -60;

      let yOffset = 0;
      let columnWidth = 0;

      for (const screen of vpScreens) {
        const frameW = screen.viewportWidth;
        const frameH = estimateHeight(screen);

        // Create frame
        const frame = figma.createFrame();
        frame.name = screen.name;
        frame.resize(frameW, frameH);
        frame.x = xOffset;
        frame.y = yOffset;
        frame.clipsContent = true;

        // Fill with uploaded image
        if (screen.imageHash) {
          const imageFill = {
            type: 'IMAGE',
            scaleMode: 'FILL',
            imageHash: screen.imageHash,
          };
          frame.fills = [imageFill];
        } else {
          // Placeholder fill for failed uploads
          frame.fills = [{
            type: 'SOLID',
            color: { r: 0.95, g: 0.95, b: 0.95 },
          }];

          // Error label inside placeholder
          const errorText = figma.createText();
          await figma.loadFontAsync({ family: 'Inter', style: 'Regular' });
          errorText.fontName = { family: 'Inter', style: 'Regular' };
          errorText.characters = `⚠️ ${screen.name}\n(image upload failed)`;
          errorText.fontSize = 14;
          errorText.fills = [{ type: 'SOLID', color: { r: 0.6, g: 0.6, b: 0.6 } }];
          errorText.x = 20;
          errorText.y = 20;
          frame.appendChild(errorText);
        }

        // Frame label below
        const label = figma.createText();
        await figma.loadFontAsync({ family: 'Inter', style: 'Regular' });
        label.fontName = { family: 'Inter', style: 'Regular' };
        label.characters = screen.name;
        label.fontSize = 14;
        label.fills = [{ type: 'SOLID', color: { r: 0.3, g: 0.3, b: 0.3 } }];
        label.x = xOffset;
        label.y = yOffset + frameH + 12;

        yOffset += frameH + frameSpacing + 30; // 30 for label
        columnWidth = Math.max(columnWidth, frameW);
        totalFrames++;
      }

      xOffset += columnWidth + groupSpacing;
    }
  }

  // ── Remove the default empty page Figma creates ───────────────────────────
  const emptyPage = figma.root.children.find(p => p.name === 'Page 1' && p.children.length === 0);
  if (emptyPage && figma.root.children.length > 1) {
    emptyPage.remove();
  }

  // ── Navigate to first page ────────────────────────────────────────────────
  figma.currentPage = figma.root.children[0];

  figma.ui.postMessage({
    type: 'done',
    message: `✅ Imported ${totalFrames} frames across ${groups.length} pages.`,
  });

  figma.closePlugin(`Imported ${totalFrames} frames for ${appName}`);
}

/**
 * Estimate frame height from the screenshot.
 * We don't have the actual pixel height here (it depends on full-page length),
 * so we use a reasonable default based on viewport aspect ratio.
 * The image fill will scale to fit regardless.
 */
function estimateHeight(screen) {
  // Use the actual viewport height as the frame height.
  // The image fill (FILL mode) will display correctly.
  // For full-page screens, this means the frame shows the top portion;
  // switch to FIT mode in Figma if you want the full scroll height visible.
  return screen.viewportHeight ?? Math.round(screen.viewportWidth * 0.625);
}
