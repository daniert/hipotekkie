import { test, expect } from './fixtures';

test('la demostración muestra un ejemplo completo y no toca tus datos', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Ver una simulación de demostración' }).click();
  await expect(page.getByRole('button', { name: 'Salir de la demostración' })).toBeVisible();
  await expect(page.getByLabel('Vivienda', { exact: true })).toContainText('demostración');
  await page.reload();
  await expect(page.getByRole('button', { name: 'Salir de la demostración' })).toBeHidden();
  await page.getByRole('button', { name: 'Ver una simulación de demostración' }).click();
  await page.getByRole('button', { name: 'Salir de la demostración' }).click();
  await expect(page.getByRole('button', { name: 'Salir de la demostración' })).toBeHidden();
  await expect(page.getByRole('button', { name: 'Ver una simulación de demostración' })).toBeVisible();
});
