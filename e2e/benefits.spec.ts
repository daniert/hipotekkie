import { test, expect, fill, results } from './fixtures';

test('deduce una rebaja por edad y la aplica al ITP', async ({ page }) => {
  await page.getByLabel('Comunidad autónoma de la vivienda').selectOption({ label: 'Andalucía' });
  await page.getByLabel('Precio de la vivienda', { exact: true }).fill('');
  await fill(page, 'Precio de la vivienda', '140000');
  await page.getByLabel('Edad', { exact: true }).fill('');
  await fill(page, 'Edad', '30');
  const benefit = results(page).getByTestId('benefit').filter({ hasText: 'Menores de 35' });
  await expect(benefit).toContainText('ahorras unos 4.900 €');
  await benefit.getByLabel('Aplicarlo en el cálculo').click();
  await expect(benefit.getByLabel('Aplicarlo en el cálculo')).toBeChecked();
});

test('familia numerosa en Madrid y aval ICO', async ({ page }) => {
  await page.getByLabel('Familia numerosa (con título)').check();
  await expect(results(page).getByTestId('benefit').filter({ hasText: 'Familia numerosa' })).toBeVisible();
  await page.getByLabel('Ingresos netos al mes', { exact: true }).fill('');
  await fill(page, 'Ingresos netos al mes', '2000');
  await page.getByLabel('Edad', { exact: true }).fill('');
  await fill(page, 'Edad', '30');
  await expect(results(page).getByTestId('benefit').filter({ hasText: 'Aval ICO' })).toBeVisible();
});
