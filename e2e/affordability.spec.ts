import { test, expect, fill, results } from './fixtures';

test('cuánto me puedo permitir y usar esos importes', async ({ page }) => {
  await fill(page, 'Ahorros disponibles', '30000');
  const section = results(page).getByRole('region', { name: '¿Cuánto me puedo permitir?' });
  await expect(section).toContainText('Te limitan los ahorros');
  const max = (await section.getByText(/^Hasta /).innerText()).replace(/\D/g, '');
  expect(Number(max)).toBeGreaterThan(0);
  await section.getByRole('button', { name: 'Usar estos importes' }).click();
  await expect(page.getByLabel('Precio de la vivienda', { exact: true })).toHaveValue(Number(max).toLocaleString('es-ES'));
  await expect(results(page)).toContainText('Tus ahorros te llegan');
});

test('sin ahorros indicados, el límite lo ponen los ingresos', async ({ page }) => {
  const section = results(page).getByRole('region', { name: '¿Cuánto me puedo permitir?' });
  await expect(section.getByText(/^Hasta /)).toHaveText('Hasta 315.000 €');
  await fill(page, 'Ingresos netos al mes', '6000');
  await expect(section.getByText(/^Hasta /)).not.toHaveText('Hasta 315.000 €');
});
