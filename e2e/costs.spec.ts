import { test, expect, fill, results, openSection } from './fixtures';

const amount = (page: import('@playwright/test').Page, term: string) =>
  results(page).locator('dt', { hasText: term }).locator('xpath=following-sibling::dd[1]');

test('los resultados dicen para qué comunidad y tipo de vivienda son los impuestos', async ({ page }) => {
  const note = results(page).getByText(/^Impuestos de /);
  await expect(note).toContainText('Comunidad de Madrid, vivienda usada');
  await page.getByLabel('Comunidad autónoma de la vivienda').selectOption('andalucia');
  await expect(note).toContainText('Andalucía, vivienda usada');
  await expect(note.getByRole('link', { name: 'fuente oficial' })).toHaveAttribute('href', /^https:/);
  await note.getByRole('link', { name: /Cámbialo/ }).click();
  await expect(page).toHaveURL(/#region-field$/);
});

test('los costes propios sustituyen a la estimación', async ({ page }) => {
  await openSection(page, 'Otros gastos');
  await page.getByText('¿Ya tienes presupuesto de notaría').click();
  const notary = page.getByLabel('Notaría', { exact: true });
  await expect(notary).toHaveAttribute('placeholder', 'Estimado: 875 €');
  await fill(page, 'Notaría', '2000');
  await expect(amount(page, 'Notaría')).toHaveText('2.000 €');
});

test('la gestoría es opcional y no suma nada por defecto', async ({ page }) => {
  await openSection(page, 'Otros gastos');
  await page.getByText('¿Ya tienes presupuesto de notaría').click();
  await expect(page.getByLabel('Gestoría', { exact: true })).toHaveAttribute('placeholder', 'Estimado: 0 €');
  await expect(results(page).locator('dt', { hasText: 'Gestoría' })).toHaveCount(0);
});

test('los gastos opcionales se suman a lo que necesitas al firmar', async ({ page }) => {
  await openSection(page, 'Otros gastos');
  await fill(page, 'Reforma', '10000');
  await expect(page.getByRole('region', { name: 'Otros gastos' })).toContainText('10.000 €');
  await expect(amount(page, 'Total al firmar')).toHaveText('76.725 €');
});
