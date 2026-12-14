// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import { renderHook } from '@testing-library/react';
import { selectInputs, selectResults, useMortgageStore, useResults } from '../src/store/mortgage-store';
import { useViewStore } from '../src/store/view-store';
import type { SavedHome } from '../src/utils/scenarios';
import { DEFAULT_VALUES, LIMITS } from '../src/utils/constants';

const KEY = 'hipotekkie-v1';
const state = () => useMortgageStore.getState();

/** Seeds localStorage as an older version of the app would have and reloads the store from it. */
async function rehydrate(saved: unknown) {
  localStorage.setItem(KEY, typeof saved === 'string' ? saved : JSON.stringify({ state: saved, version: 0 }));
  await useMortgageStore.persist.rehydrate();
}

beforeEach(() => {
  useMortgageStore.setState({ homes: [], activeHomeId: null, activeOfferId: null });
  state().resetAll();
  localStorage.clear();
});

describe('persistence', () => {
  it('saves only the inputs, with the current Euribor default', () => {
    state().setMortgageData({ termYears: 20 });
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') as { state: Record<string, unknown> };
    expect(Object.keys(saved.state).sort()).toEqual(
      ['activeHomeId', 'activeOfferId', 'costOverrides', 'euriborDefault', 'homes', 'isNewProperty', 'loanRatio', 'mortgageData', 'optionalCosts', 'personalData', 'saleData'],
    );
    expect(saved.state.euriborDefault).toBe(DEFAULT_VALUES.EURIBOR_12M);
  });

  it('turns empty fields saved as null back into NaN', async () => {
    await rehydrate({ mortgageData: { loanAmount: null }, personalData: { savings: null } });
    expect(state().mortgageData.loanAmount).toBeNaN();
    expect(state().personalData.savings).toBeNaN();
  });

  it('fills sections missing from old saves with the defaults', async () => {
    await rehydrate({ mortgageData: { propertyPrice: 300000, loanAmount: 240000 } });
    expect(state().saleData.enabled).toBe(false);
    expect(state().costOverrides).toEqual({});
    expect(state().mortgageData.isProtectedHousing).toBe(false);
    expect(state().loanRatio).toBeCloseTo(0.8);
  });

  it('migrates old saves: the 2.2 Euribor default and monthlyExpenses', async () => {
    await rehydrate({ mortgageData: { euribor: 2.2 }, personalData: { monthlyExpenses: 250, applicants: [{ monthlyIncome: 2500, age: 40 }] } });
    expect(state().mortgageData.euribor).toBe(DEFAULT_VALUES.EURIBOR_12M);
    expect(state().personalData.monthlyDebts).toBe(250);
    expect(state().personalData.applicants[0]?.id).toBeTruthy();
  });

  it('keeps a Euribor the user typed', async () => {
    await rehydrate({ mortgageData: { euribor: 3.1 }, euriborDefault: 2.5 });
    expect(state().mortgageData.euribor).toBe(3.1);
    await rehydrate({ mortgageData: { euribor: 2.5 }, euriborDefault: 2.5 });
    expect(state().mortgageData.euribor).toBe(DEFAULT_VALUES.EURIBOR_12M);
  });

  it('survives corrupted storage', async () => {
    await rehydrate('{not json');
    expect(state().mortgageData.propertyPrice).toBe(250000);
    await rehydrate({ mortgageData: 'oops', personalData: { region: 'atlantis' } });
    expect(state().mortgageData.propertyPrice).toBe(250000);
    expect(state().personalData.region).toBe('madrid');
  });
});

describe('actions', () => {
  it('the loan follows the price, keeping the financing percentage', () => {
    for (const price of [3, 32, 320, 3200, 32000, 320000]) state().setMortgageData({ propertyPrice: price });
    expect(state().mortgageData.loanAmount).toBe(256000);
  });

  it('uses the new percentage after the loan is edited, and leaves it alone when the price is cleared', () => {
    state().setMortgageData({ loanAmount: 175000 }); // 70 %
    state().setMortgageData({ propertyPrice: 300000 });
    expect(state().mortgageData.loanAmount).toBe(210000);
    state().setMortgageData({ propertyPrice: NaN });
    expect(state().mortgageData.loanAmount).toBe(210000);
  });

  it('adds applicants up to the limit and never removes the last one', () => {
    for (let i = 0; i < 10; i++) state().addApplicant();
    expect(state().personalData.applicants).toHaveLength(LIMITS.MAX_APPLICANTS);
    const [first, second] = state().personalData.applicants;
    state().updateApplicant(second.id, { age: 50 });
    state().removeApplicant(first.id);
    expect(state().personalData.applicants[0]?.age).toBe(50);
    for (const a of state().personalData.applicants) state().removeApplicant(a.id);
    expect(state().personalData.applicants).toHaveLength(1);
  });

  it('applies and removes a benefit without duplicates', () => {
    state().toggleBenefit('mad-large', true);
    state().toggleBenefit('mad-large', true);
    expect(state().personalData.appliedBenefits).toEqual(['mad-large']);
    state().toggleBenefit('mad-large', false);
    expect(state().personalData.appliedBenefits).toEqual([]);
  });

  it('remembers the layout preference', () => {
    useViewStore.getState().setView('all');
    expect(useViewStore.getState().view).toBe('all');
    expect(localStorage.getItem('hipotekkie-view')).toContain('"all"');
    useViewStore.getState().setView('tabs');
  });

  it('sets and clears own costs', () => {
    state().setCostOverride('notaryFees', 900);
    expect(state().costOverrides).toEqual({ notaryFees: 900 });
    state().setCostOverride('notaryFees', NaN);
    expect(state().costOverrides).toEqual({});
  });

  it('loads a shared simulation through the sanitiser', () => {
    state().loadInputs({ mortgageData: { propertyPrice: 400000, loanAmount: 300000 }, isNewProperty: true });
    expect(state().mortgageData.propertyPrice).toBe(400000);
    expect(state().isNewProperty).toBe(true);
    expect(state().loanRatio).toBe(0.75);
  });

  it('resetAll restores the example', () => {
    state().setPersonalData({ region: 'catalunya', savings: 1000 });
    state().setOptionalCosts({ movingCosts: 500 });
    state().setIsNewProperty(true);
    state().resetAll();
    expect(state().personalData.region).toBe('madrid');
    expect(state().optionalCosts.movingCosts).toBe(0);
    expect(state().isNewProperty).toBe(false);
  });
});

describe('derived results', () => {
  it('are memoised on the inputs and recomputed when one changes', () => {
    const first = selectResults(state());
    expect(selectResults(state())).toBe(first);
    expect(selectResults(selectInputs(state()))).toBe(first);
    state().setMortgageData({ termYears: 20 });
    expect(selectResults(state())).not.toBe(first);
  });

  it('count the sale proceeds as savings everywhere (STK-2)', () => {
    state().setPersonalData({ savings: 10000 });
    const without = selectResults(state());
    expect(without.verdict?.label).toBe('Ajustada');
    state().setSaleData({ enabled: true, outstandingMortgage: 0 });
    const withSale = selectResults(state());
    expect(withSale.personalData.savings).toBeCloseTo(10000 + (withSale.sale?.netProceeds ?? 0), 6);
    expect(withSale.savingsGap).toBeGreaterThan(0);
    expect(withSale.verdict?.label).not.toBe('Ajustada');
  });

  it('are exposed to components through useResults', () => {
    const { result } = renderHook(() => useResults());
    expect(result.current.result?.monthlyPayment).toBeGreaterThan(0);
  });
});

describe('linked products', () => {
  it('adds, updates and removes products keeping the totals in sync', () => {
    state().addLinkedProduct('payroll');
    state().addLinkedProduct('lifeInsurance');
    const [payroll, life] = state().mortgageData.linkedProducts;
    expect(state().mortgageData.bonusRateReduction).toBeCloseTo(0.55);
    state().updateLinkedProduct(life.id, { active: false });
    expect(state().mortgageData.bonusAnnualCost).toBe(0);
    state().removeLinkedProduct(payroll.id);
    expect(state().mortgageData.linkedProducts).toHaveLength(1);
    expect(state().mortgageData.bonusRateReduction).toBe(0);
  });

  it('caps the number of products', () => {
    for (let i = 0; i < LIMITS.MAX_LINKED_PRODUCTS + 2; i++) state().addLinkedProduct('other');
    expect(state().mortgageData.linkedProducts).toHaveLength(LIMITS.MAX_LINKED_PRODUCTS);
  });
});

describe('corrupt storage', () => {
  it('ignores saved state that is not an object', async () => {
    state().setMortgageData({ termYears: 20 });
    await rehydrate(JSON.stringify({ state: 5, version: 0 }));
    expect(state().mortgageData.termYears).toBe(20);
  });
});

describe('homes and offers', () => {
  it('saves the live simulation as a home and keeps it in sync', () => {
    state().addHome();
    expect(state().homes).toHaveLength(1);
    state().setMortgageData({ propertyPrice: 300000, interestRate: 2 });
    const home = state().homes[0];
    expect(home.home.mortgage.propertyPrice).toBe(300000);
    expect(home.offers[0].offer.interestRate).toBe(2);
  });

  it('offers of the same home share the property but not the loan', () => {
    state().addHome();
    state().addOffer();
    state().setMortgageData({ interestRate: 4, propertyPrice: 280000 });
    const [first, second] = state().homes[0].offers;
    expect(second.offer.interestRate).toBe(4);
    expect(first.offer.interestRate).not.toBe(4);
    state().selectOffer(first.id);
    expect(state().mortgageData.propertyPrice).toBe(280000);
    expect(state().mortgageData.interestRate).toBe(first.offer.interestRate);
  });

  it('switches homes without losing data', () => {
    state().addHome();
    const a = state().homes[0].id;
    state().addHome();
    state().setMortgageData({ propertyPrice: 400000 });
    state().selectHome(a);
    expect(state().mortgageData.propertyPrice).toBe(250000);
    state().selectHome(state().homes[1].id);
    expect(state().mortgageData.propertyPrice).toBe(400000);
  });

  it('duplicates, renames and deletes', () => {
    state().addHome();
    const id = state().homes[0].id;
    state().renameHome(id, 'Piso centro');
    state().duplicateHome(id);
    expect(state().homes.map(h => h.name)).toEqual(['Piso centro', 'Piso centro (copia)']);
    state().deleteHome(state().activeHomeId ?? '');
    expect(state().homes).toHaveLength(1);
    expect(state().activeHomeId).toBe(id);
    state().deleteHome(id);
    expect(state().activeHomeId).toBeNull();
  });

  it('never deletes the last offer', () => {
    state().addHome();
    state().deleteOffer(state().activeOfferId ?? '');
    expect(state().homes[0].offers).toHaveLength(1);
  });

  it('renames and deletes offers, falling back to the first one', () => {
    state().addHome();
    state().addOffer();
    const [first, second] = state().homes[0].offers;
    state().renameOffer(second.id, 'Banco X'.padEnd(80, '!'));
    expect(state().homes[0].offers[1].name).toHaveLength(60);
    state().deleteOffer(second.id);
    expect(state().homes[0].offers.map(o => o.id)).toEqual([first.id]);
    expect(state().activeOfferId).toBe(first.id);
  });

  it('keeps the active offer when deleting another one', () => {
    state().addHome();
    state().addOffer();
    const [first, second] = state().homes[0].offers;
    state().deleteOffer(first.id);
    expect(state().activeOfferId).toBe(second.id);
  });

  it('caps offers and ignores offer actions without an active home', () => {
    state().addOffer();
    state().deleteOffer('missing');
    state().selectOffer('missing');
    state().selectHome('missing');
    expect(state().homes).toEqual([]);
    state().addHome();
    for (let i = 0; i < 12; i++) state().addOffer();
    expect(state().homes[0].offers).toHaveLength(10);
  });

  it('persists homes and restores the active one', async () => {
    state().addHome();
    state().renameHome(state().homes[0].id, 'Casa');
    const saved = localStorage.getItem(KEY) ?? '';
    useMortgageStore.setState({ homes: [], activeHomeId: null, activeOfferId: null });
    localStorage.setItem(KEY, saved);
    await useMortgageStore.persist.rehydrate();
    expect(state().homes[0].name).toBe('Casa');
    expect(state().activeHomeId).toBe(state().homes[0].id);
  });

  it('a shared simulation loaded without the active ids leaves saved homes untouched', () => {
    state().addHome();
    const saved = state().homes[0].home.mortgage.propertyPrice;
    useMortgageStore.setState({ activeHomeId: null, activeOfferId: null });
    state().loadInputs({ ...state(), mortgageData: { ...state().mortgageData, propertyPrice: 999000 } });
    expect(state().homes[0].home.mortgage.propertyPrice).toBe(saved);
  });

  it('imports homes with fresh ids', () => {
    state().addHome();
    const exported = JSON.parse(JSON.stringify(state().homes)) as unknown;
    expect(state().importHomes(exported)).toBe(1);
    expect(state().homes).toHaveLength(2);
    expect(state().homes[1].id).not.toBe(state().homes[0].id);
    expect(state().importHomes('junk')).toBe(0);
  });

  it('adds offers from a backup to the active home', () => {
    state().addHome();
    const homes = JSON.parse(JSON.stringify(state().homes)) as SavedHome[];
    expect(state().importOffers(homes)).toBe(1);
    const offers = state().homes[0].offers;
    expect(offers.map(o => o.name)).toEqual(['Oferta 1', 'Oferta 1 (copia)']);
    expect(state().activeOfferId).toBe(offers[1].id);
  });

  it('caps homes and ignores unknown ids', () => {
    for (let i = 0; i < 22; i++) state().addHome();
    expect(state().homes).toHaveLength(20);
    const first = state().homes[0].id;
    state().duplicateHome(first);
    state().duplicateHome('missing');
    expect(state().homes).toHaveLength(20);
    state().renameHome(first, 'Ático');
    state().deleteHome(state().homes[1].id);
    expect(state().homes.map(h => h.name).slice(0, 2)).toEqual(['Ático', 'Vivienda 3']);
    expect(state().activeHomeId).toBe(state().homes[18].id);
  });

  it('edits offers only in the active home', () => {
    state().addHome();
    state().addHome();
    state().addOffer();
    const other = state().homes[0].offers;
    state().deleteOffer(state().activeOfferId ?? '');
    expect(state().homes[0].offers).toEqual(other);
    expect(state().homes[1].offers).toHaveLength(1);
  });

  it('imports offers only when there is room in an active home', () => {
    const backup = (): SavedHome[] => JSON.parse(JSON.stringify(state().homes)) as SavedHome[];
    expect(state().importOffers([])).toBe(0);
    state().addHome();
    state().addHome();
    state().renameOffer(state().activeOfferId ?? '', 'Banco A');
    const source = backup().slice(1).map(h => ({ ...h, offers: h.offers.map(o => ({ ...o, name: 'Banco B' })) }));
    expect(state().importOffers(source)).toBe(1);
    expect(state().homes[1].offers.map(o => o.name)).toEqual(['Banco A', 'Banco B']);
    expect(state().homes[0].offers).toHaveLength(1);
    for (let i = 0; i < 10; i++) state().addOffer();
    expect(state().importOffers(source)).toBe(0);
  });

  it('a full backup with homes opens the first one', () => {
    state().addHome();
    const homes = JSON.parse(JSON.stringify(state().homes)) as SavedHome[];
    state().restoreAll(selectInputs(state()), homes);
    expect(state().activeHomeId).toBe(homes[0].id);
  });

  it('a full backup replaces every input and home', () => {
    state().addHome();
    const shared = { ...selectInputs(state()), saleData: { ...state().saleData, salePrice: 321000 } };
    state().restoreAll(shared, []);
    expect(state().homes).toEqual([]);
    expect(state().activeHomeId).toBeNull();
    expect(state().saleData.salePrice).toBe(321000);
  });
});

describe('demo', () => {
  it('shows a full example and gives the user data back untouched', () => {
    state().setMortgageData({ propertyPrice: 123456 });
    state().setPersonalData({ savings: 999 });
    const before = JSON.stringify(selectInputs(state()));
    state().startDemo();
    expect(state().demoBackup).not.toBeNull();
    expect(state().homes).toHaveLength(1);
    expect(state().homes[0]?.offers).toHaveLength(3);
    expect(state().mortgageData.propertyPrice).toBe(285000);
    expect(selectResults(state()).result).not.toBeNull();
    expect(selectResults(state()).verdict).not.toBeNull();
    state().setMortgageData({ termYears: 20 }); // editing the demo must not leak
    state().exitDemo();
    expect(state().demoBackup).toBeNull();
    expect(state().homes).toEqual([]);
    expect(JSON.stringify(selectInputs(state()))).toBe(before);
  });

  it('never saves the example to storage', () => {
    state().setMortgageData({ propertyPrice: 123456 });
    state().startDemo();
    state().setMortgageData({ termYears: 20 });
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') as { state: { mortgageData: { propertyPrice: number }; homes: unknown[] } };
    expect(saved.state.mortgageData.propertyPrice).toBe(123456);
    expect(saved.state.homes).toEqual([]);
  });

  it('"start over" leaves the demo instead of wiping the user data', () => {
    state().setMortgageData({ propertyPrice: 123456 });
    state().startDemo();
    state().resetAll();
    expect(state().demoBackup).toBeNull();
    expect(state().mortgageData.propertyPrice).toBe(123456);
  });
});
