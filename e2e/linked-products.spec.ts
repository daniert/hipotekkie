import { test, expect, openBonuses, addProduct, fill } from './fixtures';

test('inventario de productos vinculados: recomienda qué combinación mantener', async ({ page }) => {
  await openBonuses(page);
  await page.getByRole('button', { name: 'Añadir los habituales' }).click();
  const items = page.getByTestId('linked-product');
  await expect(items).toHaveCount(6);

  // Make the alarm clearly not worth it.
  const alarm = items.filter({ has: page.locator('input[value="Alarma del banco"]') });
  await alarm.getByLabel('Coste anual', { exact: true }).fill('');
  await alarm.getByLabel('Coste anual', { exact: true }).pressSequentially('2000');
  await alarm.getByLabel('Coste anual', { exact: true }).press('Tab');
  await expect(alarm).toContainText('No compensa');

  const status = page.getByRole('status').filter({ hasText: 'Combinación recomendada' });
  await expect(status).toContainText('cambiando a la recomendada');
  await status.getByRole('button', { name: 'Aplicar la recomendada' }).click();
  await expect(alarm.getByRole('checkbox')).not.toBeChecked();
  await expect(status).toContainText('Es la combinación que tienes activa');
});

test('quitar y desactivar productos', async ({ page }) => {
  await openBonuses(page);
  await addProduct(page, 'Nómina domiciliada');
  await addProduct(page, 'Seguro de vida del banco');
  const items = page.getByTestId('linked-product');
  await expect(items).toHaveCount(2);
  await page.getByRole('button', { name: 'Quitar Nómina domiciliada' }).click();
  await expect(items).toHaveCount(1);
  await items.first().getByRole('checkbox').uncheck();
  await fill(page, 'Rebaja del tipo', '1');
  await expect(items.first()).toContainText('ahorra');
});
