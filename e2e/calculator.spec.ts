import { test, expect, choose, fill, results, liveSummary } from './fixtures';

const region = (page: import('@playwright/test').Page) => page.getByLabel('Comunidad autónoma de la vivienda');

test('muestra resultados con los valores de ejemplo', async ({ page }) => {
  await expect(liveSummary(page)).toHaveText('Cuota mensual 832,46 €. TAE estimada 3,35 %. ¿Te la darían? Viable.');
  await expect(results(page).getByText('Cumple los criterios habituales de los bancos.')).toBeVisible();
  await expect(page.getByText(/\b(NaN|undefined|Infinity)\b/)).toHaveCount(0);
});

test('escribir sustituye el valor y se formatea al salir', async ({ page }) => {
  await fill(page, 'Precio de la vivienda', '320000');
  await expect(page.getByLabel('Precio de la vivienda', { exact: true })).toHaveValue('320.000');
  await fill(page, 'Importe del préstamo', '256000');
  await expect(liveSummary(page)).toContainText('Cuota mensual 1.065,55 €');
});

test('ITP por tramos según la comunidad', async ({ page }) => {
  await fill(page, 'Precio de la vivienda', '400000');
  await fill(page, 'Importe del préstamo', '320000');
  await region(page).selectOption('catalunya');
  const itp = results(page).locator('dt', { hasText: 'ITP (10,00 %)' });
  await expect(itp.locator('xpath=following-sibling::dd[1]')).toHaveText('40.000 €');
  await expect(results(page).getByText(/Impuestos de Cataluña, vivienda usada/)).toBeVisible();
});

test('obra nueva en Canarias paga IGIC y AJD en lugar de ITP', async ({ page }) => {
  await region(page).selectOption('canarias');
  await choose(page, 'Obra nueva');
  await expect(results(page).locator('dt', { hasText: 'IGIC (7,0 %)' })).toHaveCount(1);
  await expect(results(page).locator('dt', { hasText: /^ITP/ })).toHaveCount(0);
});

test('vivienda protegida (VPO) aplica el IVA reducido solo en obra nueva', async ({ page }) => {
  const vpo = page.getByRole('checkbox', { name: /Vivienda protegida \(VPO\)/ });
  await expect(vpo).toHaveCount(0);
  await choose(page, 'Obra nueva');
  await expect(results(page).locator('dt', { hasText: 'IVA (10,0 %)' })).toHaveCount(1);
  await vpo.check();
  const vat = results(page).locator('dt', { hasText: 'IVA (4,0 %)' });
  await expect(vat).toHaveCount(1);
  await expect(vat.locator('xpath=following-sibling::dd[1]')).toHaveText('10.000 €');
});

test('avisa si los ahorros no llegan', async ({ page }) => {
  await fill(page, 'Ahorros disponibles', '20000');
  await expect(results(page)).toContainText('Te faltan');
  await expect(liveSummary(page)).toContainText('¿Te la darían? Ajustada.');
});

test('hasta 4 titulares', async ({ page }) => {
  const add = page.getByRole('button', { name: /Añadir titular/ });
  for (let i = 0; i < 3; i++) await add.click();
  await expect(add).toBeDisabled();
  await expect(page.getByRole('heading', { name: 'Titulares (4 de 4)' })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Quitar titular/ })).toHaveCount(4);
});

test('el tooltip se abre con teclado y se cierra con Escape', async ({ page }) => {
  const tip = page.getByRole('button', { name: 'Qué es el TIN' });
  await tip.scrollIntoViewIfNeeded();
  await tip.focus();
  await expect(tip).toBeFocused();
  await expect(page.getByRole('tooltip')).toBeVisible();
  await tip.press('Escape');
  await expect(page.getByRole('tooltip')).toBeHidden();
});

test('sin scroll horizontal', async ({ page }) => {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

test('el modo oscuro sigue la preferencia del sistema', async ({ page }) => {
  const background = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  const luminance = (rgb: string) => {
    const [r = 0, g = 0, b = 0] = rgb.match(/\d+/g)!.map(Number);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  await page.emulateMedia({ colorScheme: 'light' });
  expect(luminance(await background())).toBeGreaterThan(200);
  await page.emulateMedia({ colorScheme: 'dark' });
  expect(luminance(await background())).toBeLessThan(50);
  await expect(liveSummary(page)).toContainText('832,46 €');
});
