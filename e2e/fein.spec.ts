import { test, expect } from './fixtures';
import { fileURLToPath } from 'node:url';

// Fictitious FEINs made by scripts/make-fein-fixtures.py.
const file = (name: string) => fileURLToPath(new URL(`./files/${name}.pdf`, import.meta.url));

test('FEIN a tipo fijo: revisa los datos y los aplica', async ({ page }) => {
  await page.getByLabel('FEIN en PDF').setInputFiles(file('fein-sample'));
  const review = page.getByTestId('fein-review');
  await expect(review).toContainText('Banco Ficticio');
  await expect(review).toContainText('240.000 €');
  await expect(review).toContainText('30 años');
  await review.getByLabel(/Comisión de apertura/).uncheck();
  await review.getByRole('button', { name: 'Aplicar' }).click();
  await expect(page.getByLabel('Importe del préstamo', { exact: true })).toHaveValue('240.000');
  await expect(page.getByLabel('Precio de la vivienda', { exact: true })).toHaveValue('300.000');
  await expect(page.getByLabel(/^Tipo de interés \(TIN\)/)).toHaveValue('2,45');
  await expect(page.getByTestId('linked-product')).toHaveCount(2);
});

test('FEIN variable con plantilla oficial y seis productos con su coste', async ({ page }) => {
  await page.getByLabel('FEIN en PDF').setInputFiles(file('fein-variable-productos'));
  const review = page.getByTestId('fein-review');
  await expect(review).toContainText('Caja Inventada');
  await expect(review).toContainText('Variable');
  await expect(review).toContainText('280 €/año');
  await review.getByRole('button', { name: 'Aplicar' }).click();
  await expect(page.getByLabel('Importe del préstamo', { exact: true })).toHaveValue('180.000');
  await expect(page.getByLabel('Diferencial', { exact: true })).toHaveValue('0,79');
  // 1.800 € on 180.000 € = 1 %
  await expect(page.getByLabel('Comisión de apertura', { exact: true })).toHaveValue('1');
  const products = page.getByTestId('linked-product');
  await expect(products).toHaveCount(6);
  await expect(products.filter({ has: page.locator('input[value="Seguro de hogar del banco"]') }).getByLabel('Coste anual', { exact: true })).toHaveValue('280');
});

test('FEIN mixta con seguro de vida de prima única durante 6 años', async ({ page }) => {
  await page.getByLabel('FEIN en PDF').setInputFiles(file('fein-mixta-prima-unica'));
  const review = page.getByTestId('fein-review');
  await expect(review).toContainText('Mixta');
  await expect(review).toContainText('pago único 3.200 €');
  await expect(review).toContainText('durante 6 años');
  await review.getByRole('button', { name: 'Aplicar' }).click();
  await expect(page.getByLabel(/^TIN de los años fijos/)).toHaveValue('2,1');
  const life = page.getByTestId('linked-product').filter({ has: page.locator('input[value="Seguro de vida del banco"]') });
  await expect(life.getByLabel('Pago único', { exact: true })).toHaveValue('3.200');
  await expect(life.getByLabel('Duración', { exact: true })).toHaveValue('6');
});

test('una FEIN escaneada avisa de que no tiene texto', async ({ page }) => {
  await page.getByLabel('FEIN en PDF').setInputFiles(file('fein-escaneada'));
  await expect(page.getByText(/es un escaneo/)).toBeVisible();
  await expect(page.getByTestId('fein-review')).toHaveCount(0);
});

test('con viviendas guardadas, la FEIN entra como oferta nueva con el nombre del banco', async ({ page }) => {
  await page.getByRole('button', { name: 'Guardar esta simulación' }).click();
  await page.getByLabel('FEIN en PDF').setInputFiles(file('fein-sample'));
  await page.getByTestId('fein-review').getByRole('button', { name: 'Aplicar' }).click();
  await expect(page.getByRole('button', { name: 'Banco Ficticio' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: 'Oferta 1' })).toBeVisible();
});
