// Captures the hand-in screenshots from the real game in Chromium: each scene is opened
// through the game's own URL scenes (which stage it with the real rules engine and bot
// policy), waited out so no transient banner sits on top, and saved at 1280x720.
// Usage: node tools/take-screenshots.mjs <outdir> [name=query ...]

import pw from '/home/hatch/workspace/token-radar-01-fresh/node_modules/playwright-core/index.js';
import { mkdirSync } from 'node:fs';

const { chromium } = pw;
const [outDir, ...scenes] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(String(e)));
for (const spec of scenes) {
  const at = spec.indexOf('=');
  const name = spec.slice(0, at);
  const query = spec.slice(at + 1);
  await page.goto(`http://localhost:8080/${query ? `?${query}` : ''}`, { waitUntil: 'load' });
  // Long enough for the opening banner to fade and every staged animation to settle.
  await page.waitForTimeout(3400);
  await page.screenshot({ path: `${outDir}/${name}.png` });
  console.log('shot', name);
}
console.log('ERRORS:', errors.length ? JSON.stringify(errors) : 'none');
await browser.close();
