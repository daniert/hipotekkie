import { test, expect, choose, type Page } from './fixtures';

const open = async (page: Page, title: string) => {
  await page.getByRole('heading', { name: title, exact: true }).click();
};

test('«¿Cómo se calcula?» explica la cuota, la TAE y lo que no incluye', async ({ page }) => {
  const body = page.locator('#como-se-calcula');
  await expect(body.getByRole('heading', { name: 'TAE estimada' })).toBeHidden();
  await open(page, '¿Cómo se calcula?');
  await expect(body.getByRole('heading', { name: 'TAE estimada' })).toBeVisible();
  await expect(body.getByRole('heading', { name: 'Qué no incluye' })).toBeVisible();
  await expect(body.getByRole('listitem').first()).toContainText('Tipos reducidos');
});

test('«Fuentes de los impuestos» lista cada comunidad con su fuente', async ({ page }) => {
  await open(page, 'Fuentes de los impuestos');
  const table = page.getByRole('table', { name: 'Impuestos aplicados y su fuente, por comunidad' });
  await expect(table).toBeVisible();
  const options = await page.getByLabel('Comunidad autónoma de la vivienda').locator('option').count();
  await expect(table.locator('tbody tr')).toHaveCount(options);
  for (const link of await table.getByRole('link').all()) {
    await expect(link).toHaveAttribute('href', /^https:\/\//);
  }
});

test('«Privacidad» explica dónde se guardan los datos y el enlace de compartir', async ({ page }) => {
  await open(page, 'Privacidad');
  const body = page.locator('#privacidad');
  await expect(body).toContainText('No usamos cookies, analítica ni servicios de terceros.');
  await expect(body).toContainText('codificados, no cifrados');
  await expect(body.getByRole('link', { name: 'declaración de privacidad' })).toHaveAttribute('href', /^https:/);
});

test('el pie dice a qué fecha son los datos', async ({ page }) => {
  await expect(page.getByRole('contentinfo')).toContainText(/Impuestos revisados en \w+ de \d{4}\. Euríbor: media de \w+ de \d{4}\./);
});

test('la página no hace peticiones a terceros', async ({ page, baseURL }) => {
  const external: string[] = [];
  page.on('request', r => {
    const url = new URL(r.url());
    if (!['data:', 'blob:'].includes(url.protocol) && url.origin !== new URL(baseURL!).origin) external.push(r.url());
  });
  await page.reload();
  await page.waitForLoadState('networkidle');
  await choose(page, 'Variable');
  await open(page, 'Privacidad');
  expect(external).toEqual([]);
});
