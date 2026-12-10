import { test, expect, choose, fill, resetAll } from './fixtures';

test('los datos se conservan al recargar y se pueden reiniciar', async ({ page }) => {
  await fill(page, 'Plazo', '25');
  await page.getByLabel('Comunidad autónoma de la vivienda').selectOption('galicia');
  await page.reload();
  await expect(page.getByLabel('Plazo', { exact: true })).toHaveValue('25');
  await expect(page.getByLabel('Comunidad autónoma de la vivienda')).toHaveValue('galicia');

  await resetAll(page);
  await expect(page.getByLabel('Plazo', { exact: true })).toHaveValue('30');
  await page.reload();
  await expect(page.getByLabel('Plazo', { exact: true })).toHaveValue('30');
});

test('un Euríbor guardado con el valor por defecto antiguo se actualiza', async ({ page }) => {
  await page.evaluate(() => {
    const saved = JSON.parse(localStorage.getItem('hipotekkie-v1') ?? '{"state":{}}') as { state: Record<string, unknown> & { mortgageData?: object } };
    saved.state.mortgageData = { ...saved.state.mortgageData, interestType: 'variable', euribor: 2.2 };
    delete saved.state.euriborDefault;
    localStorage.setItem('hipotekkie-v1', JSON.stringify(saved));
  });
  await page.reload();
  await expect(page.getByRole('radio', { name: 'Variable' })).toBeChecked();
  await expect(page.getByLabel('Euríbor', { exact: true })).toHaveValue('3,314');
});

test('un Euríbor elegido por el usuario se respeta al recargar', async ({ page }) => {
  await choose(page, 'Variable');
  await fill(page, 'Euríbor', '2,5');
  await page.reload();
  await expect(page.getByLabel('Euríbor', { exact: true })).toHaveValue('2,5');
});
