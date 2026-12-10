import { test as base, expect, type Page } from '@playwright/test';

/**
 * Every test starts on a fresh page (new browser context, so no saved data)
 * and fails if the app logs a console error or throws.
 */
export const test = base.extend<{ consoleErrors: string[] }>({
  consoleErrors: [async ({ page }, use) => {
    const errors: string[] = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    // Specs read every section at once; tabs have their own spec (tabs.spec.ts).
    if (!test.info().file.endsWith('tabs.spec.ts')) {
      await page.addInitScript(() => localStorage.setItem('hipotekkie-view', JSON.stringify({ state: { view: 'all' }, version: 0 })));
    }
    await page.goto('/');
    await use(errors);
    expect(errors, 'console errors').toEqual([]);
  }, { auto: true }],
});

export { expect };
export type { Page };

export const results = (page: Page) => page.locator('#resultados');

/** Screen-reader summary of the key figures, updated on every change. */
export const liveSummary = (page: Page) => page.locator('[aria-live="polite"]');

/** Types into a field as a user would (replacing its value) and leaves it. */
export async function fill(page: Page, label: string, value: string, nth = 0) {
  const input = page.getByLabel(label, { exact: true }).nth(nth);
  await input.click();
  if (value === '') await input.press('Backspace');
  else await input.pressSequentially(value);
  await input.press('Tab');
}

/** Opens a collapsible form section ("Otros gastos", "Venta de tu vivienda actual"). */
export async function openSection(page: Page, name: string) {
  const details = page.getByRole('region', { name }).locator('details').first();
  if (!(await details.evaluate(d => (d as HTMLDetailsElement).open))) {
    await details.locator('summary').first().click();
  }
}

export async function startSale(page: Page) {
  await openSection(page, 'Venta de tu vivienda actual');
  await page.getByRole('switch', { name: /Vendo una vivienda/ }).check();
}

export async function resetAll(page: Page) {
  page.once('dialog', d => d.accept());
  await page.getByRole('button', { name: 'Empezar de nuevo' }).click();
}

/** Picks an option of a radio group (the inputs are visually hidden behind their labels). */
export async function choose(page: Page, name: string) {
  const radio = page.getByRole('radio', { name, exact: true });
  await page.locator('label', { has: radio }).click();
  await expect(radio).toBeChecked();
}

export async function openBonuses(page: Page) {
  await page.getByText(/^Bonificaciones \(opcional\)/).click();
}

/** Adds a linked product from the inventory picker (by its preset name). */
export async function addProduct(page: Page, name: string) {
  await page.getByLabel('Producto a añadir').selectOption({ label: name });
}
