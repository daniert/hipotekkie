import { test, expect, openBonuses, addProduct, fill, results, liveSummary } from './fixtures';

test('datos imposibles muestran errores en lugar de cifras', async ({ page }) => {
  await fill(page, 'Plazo', '0');
  await expect(results(page).getByRole('alert')).toContainText('entre 5 y 40 años');
  await expect(page.getByLabel('Plazo', { exact: true })).toHaveAttribute('aria-invalid', 'true');
  await expect(results(page).getByText('Cuota mensual', { exact: true })).toHaveCount(0);
  await expect(page.getByText(/\b(NaN|Infinity)\b/)).toHaveCount(0);
});

test('un precio vacío pide el dato y al corregirlo vuelven las cifras', async ({ page }) => {
  await fill(page, 'Precio de la vivienda', '');
  await expect(results(page).getByRole('alert')).toContainText('Indica el precio de la vivienda');
  await fill(page, 'Precio de la vivienda', '250000');
  await expect(results(page).getByRole('alert')).toHaveCount(0);
  await expect(liveSummary(page)).toContainText('Cuota mensual 832,46 €');
});

test('una bonificación mayor que el tipo es un error', async ({ page }) => {
  await openBonuses(page);
  await addProduct(page, 'Otro producto');
  await fill(page, 'Rebaja del tipo', '5');
  await expect(results(page).getByRole('alert')).toContainText('no puede ser mayor que el tipo');
});

test('un titular nuevo no sale en rojo hasta tocar sus campos', async ({ page }) => {
  await page.getByRole('button', { name: '+ Añadir titular' }).click();
  const income = page.getByLabel('Ingresos netos al mes', { exact: true }).nth(1);
  await expect(income).not.toHaveAttribute('aria-invalid', 'true');
  await income.click();
  await income.press('Tab');
  await expect(income).toHaveAttribute('aria-invalid', 'true');
});
