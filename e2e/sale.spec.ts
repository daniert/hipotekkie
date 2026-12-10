import { test, expect, fill, results, startSale, type Page } from './fixtures';

const panel = (page: Page) => page.locator('section[aria-labelledby="sale-title"]');
const useLoan = (page: Page) => panel(page).getByRole('button', { name: 'Usar ese importe en la hipoteca' });

test('oculta hasta activarla, muestra neto y enlace con la compra', async ({ page }) => {
  await expect(panel(page)).toHaveCount(0);
  await startSale(page);
  await expect(page.getByRole('switch', { name: /Vendo una vivienda/ })).toBeChecked();
  await expect(panel(page)).toContainText('151.264 €');
  await expect(panel(page)).toContainText('Venta + compra');
  await expect(panel(page)).toContainText('Precio mínimo de venta');
  await expect(results(page).locator('section[aria-labelledby="sale-title"]')).toHaveCount(1);
});

test('aplicar el préstamo sugerido deja el saldo a cero', async ({ page }) => {
  await startSale(page);
  const before = await page.getByLabel('Importe del préstamo', { exact: true }).inputValue();
  await useLoan(page).click();
  await expect(page.getByLabel('Importe del préstamo', { exact: true })).not.toHaveValue(before);
  await expect(panel(page).getByText('Te sobra')).toBeVisible();
  await expect(useLoan(page)).toHaveCount(0);
});

test('sin reinversión paga IRPF y baja el neto', async ({ page }) => {
  await startSale(page);
  await expect(panel(page)).toContainText('Exenta por reinversión');
  await page.getByLabel(/Es mi vivienda habitual/).uncheck();
  await expect(panel(page)).not.toContainText('Exenta por reinversión');
  await expect(panel(page)).not.toContainText('151.264 €');
});

test('si la venta no cubre la hipoteca pendiente avisa', async ({ page }) => {
  await startSale(page);
  await fill(page, 'Hipoteca pendiente', '300000');
  await expect(panel(page).getByRole('alert')).toContainText('no cubre la hipoteca pendiente');
});

test('el neto de la venta cuenta como ahorro en el veredicto', async ({ page }) => {
  await fill(page, 'Ahorros disponibles', '0');
  await expect(results(page).getByText(/Te faltan .* de ahorros/)).toBeVisible();
  await startSale(page);
  await expect(results(page).getByText(/Te faltan .* de ahorros/)).toHaveCount(0);
});

test('un importe enorme se limita al máximo y el campo lo muestra', async ({ page }) => {
  await startSale(page);
  await fill(page, 'Precio de venta', '99999999999999');
  await expect(page.getByLabel('Precio de venta', { exact: true })).toHaveValue('50.000.000');
});

test('muestra lo que se paga a Hacienda el año siguiente, por titular', async ({ page }) => {
  await startSale(page);
  await page.getByLabel(/Es mi vivienda habitual/).uncheck();
  const tax = page.locator('section[aria-labelledby="sale-tax-title"]');
  await expect(tax).toContainText(`renta de ${new Date().getFullYear() + 1}`);
  await page.getByLabel('Tu situación cuando la compraste').selectOption({ label: 'Casado/a en gananciales' });
  await page.getByLabel('Tu estado civil hoy').selectOption({ label: 'Casado/a' });
  await expect(tax).toContainText('Tu cónyuge (50 %');
  await page.getByLabel(/Tengo 65 años o más/).check();
  await expect(tax).toContainText('está exenta');
});

test('calcula la plusvalía con el valor catastral', async ({ page }) => {
  await startSale(page);
  await fill(page, 'Valor catastral (opcional)', '100000');
  await fill(page, 'Parte del suelo en el valor catastral', '40');
  await fill(page, 'Tipo de la plusvalía de tu ayuntamiento', '30');
  await panel(page).getByText(/Gastos e impuestos de la venta/).click();
  await expect(panel(page)).toContainText('método objetivo');
});
