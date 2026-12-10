import { test, expect } from './fixtures';

test('las secciones van en pestañas y se puede ver todo en una página', async ({ page, isMobile }) => {
  const form = page.getByRole('tablist', { name: 'Secciones del formulario' });
  await expect(form.getByRole('tab', { name: 'Vivienda y préstamo' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByLabel('Precio de la vivienda', { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Tus datos' })).toBeHidden();

  await form.getByRole('tab', { name: 'Tus datos' }).click();
  await expect(page.getByRole('heading', { name: 'Tus datos' })).toBeVisible();
  await expect(page.getByLabel('Precio de la vivienda', { exact: true })).toBeHidden();

  // Keyboard: arrows move between tabs.
  await page.keyboard.press('ArrowRight');
  await expect(form.getByRole('tab', { name: 'Otros gastos' })).toBeFocused();
  await expect(form.getByRole('tab', { name: 'Otros gastos' })).toHaveAttribute('aria-selected', 'true');

  const resultsTabs = page.getByRole('tablist', { name: 'Secciones de resultados' });
  await resultsTabs.getByRole('tab', { name: 'Detalle' }).click();
  await expect(page.getByRole('tab', { name: 'Detalle' })).toHaveAttribute('aria-selected', 'true');

  if (isMobile) return; // the one-page toggle is for wide screens
  await page.getByRole('button', { name: 'Ver todo en una página' }).click();
  await expect(page.getByRole('tablist')).toHaveCount(0);
  await expect(page.getByLabel('Precio de la vivienda', { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Ver por pestañas' })).toBeVisible();
});

test('«Ir al dato que falta» abre la pestaña del campo', async ({ page }) => {
  await page.getByRole('tab', { name: 'Tus datos' }).click();
  const age = page.getByLabel('Edad', { exact: true }).first();
  await age.fill('');
  await age.press('Tab');
  await page.getByRole('tab', { name: 'Vivienda y préstamo' }).click();
  await page.getByRole('button', { name: 'Ir al dato que falta' }).click();
  await expect(age).toBeFocused();
});
