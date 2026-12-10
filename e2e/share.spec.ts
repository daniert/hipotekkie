import { test, expect, choose, fill, resetAll } from './fixtures';

test('compartir genera un enlace que reproduce la simulación', async ({ page, context, browser }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await fill(page, 'Plazo', '22');
  await page.getByLabel('Comunidad autónoma de la vivienda').selectOption('galicia');
  await choose(page, 'Mixta');
  await page.getByRole('button', { name: 'Compartir simulación' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Enlace copiado' })).toContainText('Incluye tus datos');
  const url = await page.evaluate(() => navigator.clipboard.readText());
  expect(url).toMatch(/#s=.+/);

  // Someone else, with no saved data, opens the link.
  const otherContext = await browser.newContext();
  const other = await otherContext.newPage();
  await other.goto(url);
  await expect(other.getByLabel('Plazo', { exact: true })).toHaveValue('22');
  await expect(other.getByLabel('Comunidad autónoma de la vivienda')).toHaveValue('galicia');
  await expect(other.getByRole('radio', { name: 'Mixta' })).toBeChecked();
  expect(new URL(other.url()).hash).toBe('');
  await otherContext.close();

  // Pasted into a tab that already has the app open (only the #fragment changes).
  await resetAll(page);
  await expect(page.getByLabel('Plazo', { exact: true })).toHaveValue('30');
  await page.goto(url);
  await expect(page.getByLabel('Plazo', { exact: true })).toHaveValue('22');
});

test('un enlace roto se ignora y carga el ejemplo', async ({ page }) => {
  await page.goto('/#s=esto-no-es-base64');
  await expect(page.getByLabel('Plazo', { exact: true })).toHaveValue('30');
});
