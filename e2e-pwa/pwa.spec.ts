import { test, expect } from '@playwright/test';

interface Manifest {
  short_name: string;
  display: string;
  lang: string;
  icons: { src: string; sizes: string; purpose?: string }[];
  screenshots: { form_factor: string }[];
  shortcuts: unknown[];
}

test('manifest instalable: nombre, iconos (incluido maskable), capturas y atajos', async ({ page, request }) => {
  await page.goto('/');
  const href = await page.locator('link[rel="manifest"]').getAttribute('href');
  expect(href).toBeTruthy();
  const manifest = await (await request.get(new URL(href ?? '', page.url()).toString())).json() as Manifest;
  expect(manifest.short_name).toBe('Hipotekkie');
  expect(manifest.display).toBe('standalone');
  expect(manifest.lang).toBe('es-ES');
  const sizes = manifest.icons.map(i => i.sizes);
  expect(sizes).toEqual(expect.arrayContaining(['192x192', '512x512']));
  expect(manifest.icons.some(i => i.purpose === 'maskable')).toBe(true);
  expect(manifest.screenshots.map(sc => sc.form_factor).sort()).toEqual(['narrow', 'wide']);
  expect(manifest.shortcuts.length).toBeGreaterThan(0);
  for (const icon of manifest.icons) expect((await request.get(new URL(icon.src, page.url()).toString())).ok()).toBe(true);
});

test('funciona sin conexión tras la primera visita', async ({ page, context }) => {
  await page.goto('/');
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  // The page is controlled after a reload once the worker is active.
  await page.reload();
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.locator('#resultados')).toContainText('€');
  await context.setOffline(false);
});

test('metas para iOS', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveAttribute('href', /apple-touch-icon-180x180\.png/);
  await expect(page.locator('meta[name="apple-mobile-web-app-title"]')).toHaveAttribute('content', 'Hipotekkie');
});

test('la FEIN se lee en el build y sin conexión', async ({ page, context }) => {
  await page.goto('/');
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.reload();
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await context.setOffline(true);
  await page.getByLabel('FEIN en PDF').setInputFiles(new URL('../e2e/files/fein-sample.pdf', import.meta.url).pathname);
  await expect(page.getByTestId('fein-review')).toContainText('Banco Ficticio');
});

test('la política de seguridad (CSP) no bloquea nada de la app', async ({ page }) => {
  const violations: string[] = [];
  page.on('console', msg => { if (/Content Security Policy/i.test(msg.text())) violations.push(msg.text()); });
  await page.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', e => console.error(`Content Security Policy: ${e.violatedDirective} ${e.blockedURI}`));
  });
  await page.goto('/');
  await expect(page.locator('meta[http-equiv="Content-Security-Policy"]')).toHaveAttribute('content', /default-src 'self'/);
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.getByLabel('FEIN en PDF').setInputFiles(new URL('../e2e/files/fein-sample.pdf', import.meta.url).pathname);
  await expect(page.getByTestId('fein-review')).toContainText('Banco Ficticio');
  await expect(page.locator('#resultados')).toContainText('€');
  expect(violations).toEqual([]);
});

test('no se deja meter dentro de otra web (clickjacking)', async ({ page, baseURL, request }) => {
  // Another origin on loopback (IPv4 or IPv6, whichever the server listens on) serves a page that frames the app.
  const candidates = ['127.0.0.1', '[::1]'].map(host => `${(baseURL ?? '').replace('localhost', host)}/404.html`);
  let other = '';
  for (const url of candidates) if (!other && (await request.get(url).then(r => r.ok(), () => false))) other = url;
  expect(other).not.toBe('');
  await page.goto(other);
  await page.evaluate(url => {
    document.body.innerHTML = `<iframe src="${url}/" width="800" height="600"></iframe>`;
  }, baseURL ?? '');
  const frame = page.frameLocator('iframe');
  await expect(frame.getByRole('link', { name: 'Abrir Hipotekkie en su propia página' })).toBeVisible();
  await expect(frame.locator('#resultados')).toHaveCount(0);
});
