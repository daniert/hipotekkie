import { describe, it, expect } from 'vitest';
import { analyzeLinkedProducts } from '../src/utils/linked-products';
import { newLinkedProduct, withProductTotals } from '../src/utils/defaults';
import { sanitizeInputs } from '../src/utils/share';
import { getRatePhases, simulateMortgage } from '../src/utils/calculations';
import type { LinkedProduct } from '../src/types';
import { mortgage } from './fixtures';

const withProducts = (...products: ReturnType<typeof newLinkedProduct>[]) => withProductTotals(mortgage({ linkedProducts: products }));

describe('withProductTotals', () => {
  it('adds up only the active products', () => {
    const m = withProducts(
      newLinkedProduct('payroll', { rateReduction: 0.3, annualCost: 0 }),
      newLinkedProduct('lifeInsurance', { rateReduction: 0.25, annualCost: 300 }),
      newLinkedProduct('alarm', { rateReduction: 0.1, annualCost: 240, active: false }),
    );
    expect(m.bonusRateReduction).toBe(0.55);
    expect(m.bonusAnnualCost).toBe(300);
  });
});

describe('analyzeLinkedProducts', () => {
  it('is null without products', () => {
    expect(analyzeLinkedProducts(mortgage())).toBeNull();
  });

  it('flags the products that do not pay off and recommends the rest', () => {
    const payroll = newLinkedProduct('payroll', { rateReduction: 0.3, annualCost: 0 });
    const alarm = newLinkedProduct('alarm', { rateReduction: 0.05, annualCost: 600 });
    const a = analyzeLinkedProducts(withProducts(payroll, alarm));
    expect(a?.products.find(p => p.id === payroll.id)?.net).toBeGreaterThan(0);
    expect(a?.products.find(p => p.id === alarm.id)?.net).toBeLessThan(0);
    expect(a?.best.ids).toEqual([payroll.id]);
    expect(a?.improvement).toBeGreaterThan(0);
  });

  it('judges inactive products as if added', () => {
    const payroll = newLinkedProduct('payroll', { rateReduction: 0.3, annualCost: 0, active: false });
    const a = analyzeLinkedProducts(withProducts(payroll));
    expect(a?.products[0].saved).toBeGreaterThan(0);
    expect(a?.currentNet).toBe(0);
  });

  it('recommends nothing when no product pays off', () => {
    const a = analyzeLinkedProducts(withProducts(newLinkedProduct('alarm', { rateReduction: 0.01, annualCost: 1000 })));
    expect(a?.best.ids).toEqual([]);
  });
});

describe('sanitizing linked products', () => {
  it('turns old links with only the two totals into one product', () => {
    const out = sanitizeInputs({ mortgageData: { bonusRateReduction: 0.5, bonusAnnualCost: 200 } });
    expect(out.mortgageData.linkedProducts).toHaveLength(1);
    expect(out.mortgageData.bonusRateReduction).toBe(0.5);
    expect(out.mortgageData.bonusAnnualCost).toBe(200);
  });

  it('cleans products and recomputes totals from them', () => {
    const out = sanitizeInputs({
      mortgageData: {
        bonusRateReduction: 9,
        linkedProducts: [{ id: 'x', kind: 'nope', name: 'A', rateReduction: 50, annualCost: -3, active: true }, 'junk'],
      },
    });
    expect(out.mortgageData.linkedProducts).toEqual([{ id: 'x', kind: 'other', name: 'A', rateReduction: 5, annualCost: 0, currentCost: 0, upfrontCost: 0, years: 0, active: true }]);
    expect(out.mortgageData.bonusRateReduction).toBe(5);
  });
});

describe('products with their own duration and costs', () => {
  const base = mortgage({ interestType: 'fixed', interestRate: 3, termYears: 30, loanAmount: 200000 });
  const withProduct = (data: Partial<LinkedProduct>) => withProductTotals({ ...base, linkedProducts: [newLinkedProduct('lifeInsurance', { rateReduction: 0.5, annualCost: 0, ...data })] });

  it('the rate cut ends when the product ends', () => {
    const phases = getRatePhases(withProduct({ years: 6 }));
    expect(phases).toEqual([{ years: 6, rate: 2.5 }, { years: 24, rate: 3 }]);
  });

  it('a short product saves less interest than one for the whole term', () => {
    expect(simulateMortgage(withProduct({ years: 6 })).totalInterest).toBeGreaterThan(simulateMortgage(withProduct({})).totalInterest);
  });

  it('counts the upfront payment and only the difference with what you pay today', () => {
    const m = withProduct({ upfrontCost: 3000, annualCost: 400, currentCost: 250, years: 10 });
    // (400 − 250) × 10 + 3000 = 4500 over 30 years
    expect(m.bonusAnnualCost).toBe(150);
    expect(analyzeLinkedProducts(m)?.products[0]?.cost).toBe(4500);
  });

  it('a what-if without bonuses ignores durations', () => {
    expect(getRatePhases({ ...withProduct({ years: 6 }), bonusRateReduction: 0 })).toEqual([{ years: 30, rate: 3 }]);
  });
});
