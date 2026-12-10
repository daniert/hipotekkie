/** Takes the user to the first field with an error, opening its tab or collapsed section first. */
export function focusFirstInvalidField() {
  const field = document.querySelector<HTMLElement>('[aria-invalid="true"]') ?? document.getElementById('formulario');
  if (!field) return;
  const panel = field.closest<HTMLElement>('[role="tabpanel"][hidden]');
  const tab = panel && document.getElementById(panel.getAttribute('aria-labelledby') ?? '');
  tab?.click();
  const details = field.closest('details');
  if (details) details.open = true;
  // Wait for the tab to render before scrolling.
  requestAnimationFrame(() => {
    field.scrollIntoView({ block: 'center' });
    field.focus({ preventScroll: true });
  });
}
