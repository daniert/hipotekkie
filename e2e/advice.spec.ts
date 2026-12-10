import { test, expect, fill, resetAll, type Page } from './fixtures';

// The rules behind each tip are covered by tests/advice.test.ts; here only the wiring.
const section = (page: Page) => page.getByRole('region', { name: 'Consejos para negociar' });
const tips = (page: Page) => section(page).getByRole('listitem');
const tip = (page: Page, title: string) => tips(page).filter({ hasText: title });

test('con los datos de ejemplo muestra consejos con ahorro y explicación', async ({ page }) => {
  await expect(tips(page)).toHaveCount(2);
  const rate = tips(page).first();
  await expect(rate).toContainText('Pide un tipo de interés más bajo');
  await expect(rate).toContainText(/Ahorro estimado: [\d.]+ €/);
  const why = rate.getByRole('paragraph');
  await expect(why).toBeHidden();
  await rate.getByText('Por qué').click();
  await expect(why).toBeVisible();
  await expect(why).toContainText('2,90 %');
  await expect(tips(page).nth(1)).toContainText('Compara el seguro de vida fuera del banco');
});

test('reacciona a los datos: la comisión de apertura aparece primera y desaparece al quitarla', async ({ page }) => {
  await fill(page, 'Comisión de apertura', '1');
  await expect(tips(page).first()).toContainText('Pide quitar la comisión de apertura');
  await expect(tips(page).first()).toContainText('Ahorro estimado: 2.000 €');
  await fill(page, 'Comisión de apertura', '0');
  await expect(tip(page, 'Pide quitar la comisión de apertura')).toHaveCount(0);
});

test('solo se ven los dos primeros hasta pulsar «Ver todos»', async ({ page }) => {
  await fill(page, 'Comisión de apertura', '1');
  await fill(page, 'Edad', '43');
  // Wait for the age tip (still collapsed) so the count below is settled.
  await expect(section(page).locator('li', { hasText: 'Terminarías con 73 años' })).toHaveCount(1);
  const more = section(page).getByRole('button', { name: /^Ver todos \(\d+\)$/ });
  const total = Number((await more.innerText()).match(/\d+/)![0]);
  expect(total).toBeGreaterThan(2);
  await expect(tips(page)).toHaveCount(2);
  await more.click();
  await expect(tips(page)).toHaveCount(total);
  await expect(tip(page, 'Terminarías con 73 años')).toBeVisible();
  await section(page).getByRole('button', { name: 'Ver menos' }).click();
  await expect(tips(page)).toHaveCount(2);
});

test('datos no válidos ocultan los consejos y al corregirlos vuelven', async ({ page }) => {
  await fill(page, 'Precio de la vivienda', '');
  await expect(section(page)).toHaveCount(0);
  await fill(page, 'Precio de la vivienda', '250000');
  await expect(section(page)).toBeVisible();
});

test('los consejos se mantienen al recargar y se reinician con «Empezar de nuevo»', async ({ page }) => {
  await fill(page, 'Comisión de apertura', '1');
  await page.reload();
  await expect(tips(page).first()).toContainText('Pide quitar la comisión de apertura');
  await resetAll(page);
  await expect(tip(page, 'Pide quitar la comisión de apertura')).toHaveCount(0);
});

test('ningún consejo muestra valores rotos', async ({ page }) => {
  await fill(page, 'Comisión de apertura', '2');
  await fill(page, 'Tipo de interés (TIN)', '4');
  await fill(page, 'Ahorros disponibles', '5000');
  await fill(page, 'Edad', '45');
  await section(page).getByRole('button', { name: /^Ver todos/ }).click();
  const text = await section(page).locator('ol').textContent();
  expect(text).not.toMatch(/\b(NaN|undefined|Infinity|null)\b/);
});

test('accesible: una lista ordenada bajo un encabezado que la nombra', async ({ page }) => {
  await expect(section(page).getByRole('heading', { name: 'Consejos para negociar' })).toBeVisible();
  await expect(section(page).getByRole('list')).toHaveCount(1);
  await expect(section(page).locator('ol')).toHaveCount(1);
});
