// README and PWA screenshots from a running app: `node scripts/screenshots.mjs http://localhost:5173/`.
// Writes docs/screenshots/*.png and public/screenshots/*.png (convert those to .webp with cwebp).
import { chromium } from '@playwright/test';

const url = process.argv[2] ?? 'http://localhost:5173/';
const browser = await chromium.launch();

const open = async (options) => {
  const page = await browser.newPage(options);
  await page.goto(url);
  await page.getByRole('heading', { name: 'Resultados' }).waitFor({ state: 'attached' });
  await page.waitForTimeout(500);
  return page;
};

const desktop = await open({ viewport: { width: 1440, height: 900 }, colorScheme: 'light' });
await desktop.screenshot({ path: 'docs/screenshots/desktop.png' });
await desktop.screenshot({ path: 'public/screenshots/wide.png' });

const dark = await open({ viewport: { width: 1440, height: 900 }, colorScheme: 'dark' });
await dark.screenshot({ path: 'docs/screenshots/desktop-dark.png' });

const mobile = await open({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: 'light' });
await mobile.screenshot({ path: 'docs/screenshots/mobile.png' });
await mobile.screenshot({ path: 'public/screenshots/narrow.png' });

// Result sections, as they look on a phone (tips live in the «Consejos» tab).
for (const [file, title] of [
  ['cash-needed', 'Dinero que necesitas al comprar'],
  ['bank-ratios', 'Lo que mira el banco'],
  ['affordability', '¿Cuánto me puedo permitir?'],
  ['tips', 'Consejos para negociar'],
]) {
  if (file === 'tips') await mobile.getByRole('tab', { name: 'Consejos' }).click();
  const section = mobile.locator('section', { has: mobile.getByRole('heading', { name: title, exact: true }) }).last();
  // Centred, so the sticky tab bar doesn't cover it; then let the tab transition finish.
  await section.evaluate(el => el.scrollIntoView({ block: 'center' }));
  await mobile.waitForTimeout(400);
  await section.screenshot({ path: `docs/screenshots/${file}.png` });
}

await browser.close();
console.log('Screenshots written.');
