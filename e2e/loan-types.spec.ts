import { test, expect, choose, openBonuses, addProduct, fill, results, liveSummary } from './fixtures';

test('el préstamo sigue al precio manteniendo el porcentaje', async ({ page }) => {
  await fill(page, 'Precio de la vivienda', '300000');
  await expect(page.getByLabel('Importe del préstamo', { exact: true })).toHaveValue('240.000');
  await page.getByRole('group', { name: 'Financiar un porcentaje del precio' }).getByRole('button', { name: '70 %' }).click();
  await expect(page.getByLabel('Importe del préstamo', { exact: true })).toHaveValue('210.000');
});

test('hipoteca mixta muestra la cuota tras los años fijos', async ({ page }) => {
  await choose(page, 'Mixta');
  await expect(page.getByLabel('Años a tipo fijo')).toHaveValue('10');
  await expect(results(page)).toContainText('Desde el año 11');
});

test('variable: la cuota cambia con el Euríbor', async ({ page }) => {
  await choose(page, 'Variable');
  const before = await liveSummary(page).textContent();
  await fill(page, 'Euríbor', '4');
  await expect(liveSummary(page)).not.toHaveText(before ?? '');
});

test('compara fija, variable y mixta y muestra escenarios de Euríbor', async ({ page }) => {
  await choose(page, 'Variable');
  await results(page).getByText('Fija, variable o mixta', { exact: true }).click();
  const table = results(page).getByRole('table', { name: 'Comparativa de tipos de hipoteca' });
  await expect(table.getByRole('row')).toHaveCount(4);
  await expect(table.getByRole('rowheader', { name: 'Variable (actual)' })).toBeVisible();
  await expect(results(page).getByRole('table', { name: 'Escenarios de Euríbor' })).toContainText('(+2 puntos)');
});

test('dice si la bonificación compensa', async ({ page }) => {
  await openBonuses(page);
  await addProduct(page, 'Otro producto');
  await fill(page, 'Rebaja del tipo', '0,5');
  await fill(page, 'Coste anual', '3000');
  await expect(results(page)).toContainText('La bonificación no compensa');
  await fill(page, 'Coste anual', '100');
  await expect(results(page)).toContainText('La bonificación compensa');
});
