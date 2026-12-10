import { test, expect, fill, results } from './fixtures';

test('guarda una vivienda con dos ofertas y las compara', async ({ page }) => {
  await page.getByRole('button', { name: 'Guardar esta simulación' }).click();
  await expect(page.getByRole('button', { name: 'Oferta 1' })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: '+ Oferta' }).click();
  await expect(page.getByRole('button', { name: 'Oferta 2' })).toHaveAttribute('aria-pressed', 'true');
  const rate = page.getByLabel(/^Tipo de interés/).first();
  await rate.fill('');
  await rate.pressSequentially('2');
  await rate.press('Tab');
  const table = results(page).getByRole('table', { name: 'Comparativa de ofertas' });
  await expect(table).toBeVisible();
  await expect(table.getByRole('row', { name: /Cuota/ }).locator('td').nth(1)).toHaveClass(/text-ok/);

  // Switching back restores the first offer's rate.
  await page.getByRole('button', { name: 'Oferta 1' }).click();
  await expect(rate).toHaveValue('2,9');
});

test('varias viviendas y persistencia al recargar', async ({ page }) => {
  await page.getByRole('button', { name: 'Guardar esta simulación' }).click();
  await page.getByRole('button', { name: '+ Vivienda' }).click();
  await page.getByLabel('Precio de la vivienda', { exact: true }).fill('');
  await fill(page, 'Precio de la vivienda', '400000');
  const select = page.getByLabel('Vivienda', { exact: true });
  await select.selectOption({ index: 0 });
  await expect(page.getByLabel('Precio de la vivienda', { exact: true })).toHaveValue('250.000');
  await page.reload();
  await expect(select.locator('option')).toHaveCount(2);
  await select.selectOption({ index: 1 });
  await expect(page.getByLabel('Precio de la vivienda', { exact: true })).toHaveValue('400.000');
});

test('un enlace de vivienda se importa una vez y no se repite al recargar', async ({ page }) => {
  await page.getByRole('button', { name: 'Guardar esta simulación' }).click();
  await page.getByRole('button', { name: '+ Oferta' }).click();
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.getByLabel('Más acciones de viviendas').click();
  await page.getByRole('menuitem', { name: 'Copiar enlace para compartir' }).click();
  const url = await page.evaluate(() => navigator.clipboard.readText());
  // Another browser: no saved homes.
  const other = await (await page.context().browser()!.newContext()).newPage();
  await other.goto(url);
  const select = other.getByLabel('Vivienda', { exact: true });
  await expect(select.locator('option')).toHaveCount(1);
  await expect(other.getByRole('button', { name: 'Oferta 2' })).toBeVisible();
  expect(other.url()).not.toContain('#h=');
  await other.reload();
  await expect(select.locator('option')).toHaveCount(1);
});

test('renombrar y borrar desde los menús', async ({ page }) => {
  await page.getByRole('button', { name: 'Guardar esta simulación' }).click();
  await page.getByLabel('Más acciones de viviendas').click();
  await page.getByRole('menuitem', { name: 'Cambiar nombre' }).click();
  const name = page.getByLabel('Nombre de la vivienda');
  await name.fill('Piso centro');
  await name.press('Enter');
  await expect(page.getByLabel('Vivienda', { exact: true })).toContainText('Piso centro');
  await page.getByRole('button', { name: '+ Oferta' }).click();
  await page.getByLabel('Más acciones de la oferta').click();
  await page.getByRole('menuitem', { name: 'Borrar oferta' }).click();
  await expect(page.getByRole('button', { name: 'Oferta 2' })).toHaveCount(0);
});

test('imprime cada oferta en su propia hoja, sin números de página', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name.includes('mobile'), 'PDF output is the same on every viewport');
  await page.evaluate(() => { window.print = () => {}; });
  await page.getByRole('button', { name: 'Guardar esta simulación' }).click();
  await page.getByRole('button', { name: '+ Oferta' }).click();
  await page.getByRole('button', { name: '+ Oferta' }).click();
  await page.getByLabel('Más acciones de viviendas').click();
  await page.getByRole('menuitem', { name: 'Imprimir ofertas (PDF)' }).click();
  await expect(page.locator('.print-sheet')).toHaveCount(3);
  await page.emulateMedia({ media: 'print' });
  const pdf = await page.pdf({ preferCSSPageSize: true, path: process.env.PRINT_OUT });
  expect(pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g)).toHaveLength(3);
});
