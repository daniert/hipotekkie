// Runs only in the mobile project (see playwright.config.ts).
import { test, expect, fill } from './fixtures';

test('la barra inferior resume la cuota y lleva a los resultados', async ({ page }) => {
  const bar = page.getByRole('link', { name: 'Ver resultados' });
  await expect(bar).toBeVisible();
  await expect(bar).toContainText('832,46 €');
  await expect(bar).toContainText('Viable');
  await bar.click();
  await expect(page.locator('#resultados')).toBeInViewport();
  await expect(bar).toBeHidden();
});

test('con datos no válidos la barra lleva al primer campo con error', async ({ page }) => {
  await fill(page, 'Plazo', '0');
  await page.getByRole('button', { name: 'Revisar' }).click();
  await expect(page.getByLabel('Plazo', { exact: true })).toBeFocused();
});

test('enfocar un campo lo deja a la vista, sin taparlo la barra inferior', async ({ page }) => {
  const field = page.getByLabel('Tipo de interés (TIN)', { exact: true });
  await field.click();
  const box = (await field.boundingBox())!;
  const barTop = (await page.getByRole('link', { name: 'Ver resultados' }).boundingBox())!.y;
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.y + box.height).toBeLessThanOrEqual(barTop);
});

test('sin scroll horizontal con la venta y todos los consejos abiertos', async ({ page }) => {
  await page.getByRole('heading', { name: 'Venta de tu vivienda actual' }).click();
  await page.getByRole('switch', { name: /Vendo una vivienda/ }).check();
  await fill(page, 'Comisión de apertura', '1');
  await page.getByRole('button', { name: /^Ver todos/ }).click();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});
