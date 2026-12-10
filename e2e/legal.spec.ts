import { test, expect, results, startSale } from './fixtures';

const notices = (page: import('./fixtures').Page) => results(page).getByTestId('legal-notice');

test('casado en gananciales sin el cónyuge como titular: obligatorio que firme', async ({ page }) => {
  await expect(notices(page)).toHaveCount(0);
  await page.getByLabel('Estado civil', { exact: true }).selectOption({ label: 'Casado/a' });
  await expect(page.getByLabel('Régimen económico', { exact: true })).toHaveValue('community');
  await expect(notices(page).first()).toContainText('tu cónyuge tiene que firmar la hipoteca');
  await page.getByLabel('Régimen económico', { exact: true }).selectOption('separate');
  await expect(notices(page).first()).toContainText('deberá consentir si es la vivienda familiar');
});

test('en Cataluña el régimen por defecto es separación de bienes', async ({ page }) => {
  await page.getByLabel('Comunidad autónoma de la vivienda').selectOption({ label: 'Cataluña' });
  await page.getByLabel('Estado civil', { exact: true }).selectOption({ label: 'Casado/a' });
  await expect(page.getByLabel('Régimen económico', { exact: true })).toHaveValue('separate');
});

test('venta de una vivienda heredada entre varios herederos', async ({ page }) => {
  await startSale(page);
  await page.getByLabel('Cómo la conseguiste').selectOption({ label: 'La heredé' });
  const owners = page.getByLabel('Herederos propietarios', { exact: true });
  await owners.click();
  await owners.press('Backspace');
  await owners.pressSequentially('3');
  await owners.press('Tab');
  await page.getByLabel(/Un viudo o viuda tiene el usufructo/).check();
  await expect(notices(page).filter({ hasText: 'Tienen que firmar los 3 propietarios' })).toHaveCount(1);
  await expect(notices(page).filter({ hasText: 'El viudo o la viuda debe firmar' })).toHaveCount(1);
});

test('compró en gananciales y se divorció sin liquidar: firma también el ex', async ({ page }) => {
  await startSale(page);
  await page.getByLabel('Tu situación cuando la compraste').selectOption({ label: 'Casado/a en gananciales' });
  await page.getByLabel('Tu estado civil hoy').selectOption({ label: 'Divorciado/a o separado/a legalmente' });
  await expect(notices(page).filter({ hasText: 'Tiene que firmar también tu ex' })).toHaveCount(1);
  await page.getByLabel(/Los gananciales ya están liquidados/).check();
  await expect(notices(page).filter({ hasText: 'vende quien se la adjudicó' })).toHaveCount(1);
});
