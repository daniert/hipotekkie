// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { App } from '../src/App';
import { InfoTip } from '../src/components/ui/InfoTip';
import { useMortgageStore } from '../src/store/mortgage-store';
import { useViewStore } from '../src/store/view-store';

const results = () => within(screen.getByRole('complementary', { name: 'Resultados' }));

beforeEach(() => {
  useViewStore.setState({ view: 'tabs' });
  localStorage.clear();
  act(() => useMortgageStore.getState().resetAll());
});
afterEach(cleanup);

describe('InfoTip', () => {
  const tip = () => screen.getByRole('tooltip', { hidden: true });

  it('opens on focus, stays open on click and closes with Escape', () => {
    render(<InfoTip label="la TAE">Explicación</InfoTip>);
    const button = screen.getByRole('button', { name: 'Qué es la TAE' });
    act(() => button.focus());
    expect(button.getAttribute('aria-expanded')).toBe('true');
    fireEvent.click(button);
    expect(tip().className).toContain('block');
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(button.getAttribute('aria-expanded')).toBe('false');
    expect(tip().className).toContain('hidden');
  });

  it('closes on blur', () => {
    render(<InfoTip label="el TIN">Texto</InfoTip>);
    const button = screen.getByRole('button', { name: 'Qué es el TIN' });
    act(() => button.focus());
    act(() => button.blur());
    expect(button.getAttribute('aria-expanded')).toBe('false');
  });
});

describe('App', () => {
  it('shows the payment and a verdict for the example data', async () => {
    render(<App />);
    await waitFor(() => expect(results().getByText('Cuota mensual')).toBeTruthy());
    expect(results().getAllByText(/¿Te la darían\? Viable/).length).toBeGreaterThan(0);
    expect(results().getAllByText(/832,46/).length).toBeGreaterThan(0);
  });

  it('updates the results when the price changes', async () => {
    render(<App />);
    const before = results().getByText(/Hasta/).textContent;
    fireEvent.change(screen.getByLabelText('Precio de la vivienda'), { target: { value: '400.000' } });
    await waitFor(() => expect(useMortgageStore.getState().mortgageData.propertyPrice).toBe(400000));
    await waitFor(() => expect(results().queryByText(/832,46/)).toBeNull());
    expect(results().getByText(/Hasta/).textContent).toBe(before);
  });

  it('lists the errors instead of figures when data is missing', async () => {
    render(<App />);
    fireEvent.change(screen.getByLabelText('Precio de la vivienda'), { target: { value: '' } });
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('Indica el precio de la vivienda.');
    expect(results().queryByText('Cuota mensual')).toBeNull();
  });

  it('switches the rate type with the segmented control', async () => {
    render(<App />);
    fireEvent.click(screen.getByRole('radio', { name: 'Variable' }));
    expect(useMortgageStore.getState().mortgageData.interestType).toBe('variable');
    expect(await screen.findByLabelText('Euríbor')).toBeTruthy();
  });

  it('shows the VPO option only for new builds', () => {
    render(<App />);
    expect(screen.queryByLabelText(/Vivienda protegida/)).toBeNull();
    fireEvent.click(screen.getByRole('radio', { name: 'Obra nueva' }));
    fireEvent.click(screen.getByLabelText(/Vivienda protegida/));
    expect(useMortgageStore.getState().mortgageData.isProtectedHousing).toBe(true);
  });

  it('in the one-page view, keeps optional sections collapsed until opened, and shows the sale once enabled', async () => {
    useViewStore.setState({ view: 'all' });
    render(<App />);
    const sale = screen.getByText('Venta de tu vivienda actual').closest('details');
    expect(sale?.open).toBe(false);
    fireEvent.click(screen.getByText('Venta de tu vivienda actual'));
    fireEvent.click(screen.getByLabelText(/Vendo una vivienda/));
    expect(useMortgageStore.getState().saleData.enabled).toBe(true);
    expect(await results().findByText('Te queda limpio de la venta')).toBeTruthy();
  });

  it('marks a financing preset as pressed', () => {
    render(<App />);
    expect(screen.getByRole('button', { name: '80 %' }).getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: '60 %' }));
    expect(useMortgageStore.getState().mortgageData.loanAmount).toBe(150000);
  });

  it('lists the tax source of every region', () => {
    render(<App />);
    expect(screen.getAllByText('(no oficial)').length).toBeGreaterThan(0);
    expect(screen.getByRole('link', { name: 'Avisar de un error' }).getAttribute('href')).toContain('/issues');
  });
});

describe('Offers printout', () => {
  it('prints every offer of the home on its own sheet, then clears them', async () => {
    const print = vi.spyOn(window, 'print').mockImplementation(() => {});
    render(<App />);
    act(() => {
      useMortgageStore.getState().addHome();
      useMortgageStore.getState().addOffer();
    });
    fireEvent.click(screen.getByRole('menuitem', { name: 'Imprimir ofertas (PDF)', hidden: true }));
    await waitFor(() => expect(print).toHaveBeenCalledTimes(1));
    const sheets = document.querySelectorAll('.print-sheet');
    expect([...sheets].map(s => s.querySelector('h2')?.textContent)).toEqual(['Oferta 1', 'Oferta 2']);
    expect(sheets[0].textContent).toContain('Notas de la negociación');
    expect(sheets[0].textContent).not.toMatch(/página|\d+ de \d+/i);
    act(() => { window.dispatchEvent(new Event('afterprint')); });
    expect(document.querySelector('.print-root')).toBeNull();
    print.mockRestore();
  });
});
