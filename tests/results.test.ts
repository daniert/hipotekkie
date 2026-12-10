import { describe, it, expect, vi } from 'vitest';
import { compareRateTypes, compareTerms, comparisonTerms, computeResults, getVerdict, withSaleProceeds } from '../src/utils/results';
import { calculateMortgage, simulateMortgage, validateMortgage } from '../src/utils/calculations';
import type { RegionId } from '../src/types';
import { newApplicant } from '../src/utils/defaults';
import { applicant, inputs, mortgage, person, sale } from './fixtures';

const verdictFor = (m = mortgage(), p = person()) =>
  getVerdict({ result: calculateMortgage(m, p), validation: validateMortgage(m, p), mortgageData: m, personalData: p });

describe('getVerdict', () => {
  it('is viable within the usual limits', () => {
    expect(verdictFor()).toMatchObject({ label: 'Viable', tone: 'green' });
  });

  it.each([
    ['debt ratio over 40 %', mortgage(), person({ applicants: [applicant(2000, 35)] })],
    ['LTV more than 10 points over the limit', mortgage({ loanAmount: 230000 }), person()],
    ['age at the end more than 5 years over the limit', mortgage(), person({ applicants: [applicant(4000, 56)] })],
  ])('is difficult with a %s', (_label, m, p) => {
    expect(verdictFor(m, p).tone).toBe('red');
  });

  it('is tight when savings do not cover down payment and costs', () => {
    expect(verdictFor(mortgage(), person({ savings: 1000 })).text).toContain('no llegan para la entrada más los gastos');
  });

  it('is tight with warnings or a ratio over 30 %', () => {
    expect(verdictFor(mortgage(), person({ applicants: [applicant(3000, 35)] })).tone).toBe('amber');
  });
});

describe('comparisons', () => {
  it('list the usual terms plus the user’s own, sorted', () => {
    expect(comparisonTerms(mortgage({ termYears: 27 }))).toEqual([15, 20, 25, 27, 30, 35]);
    expect(comparisonTerms(mortgage({ interestType: 'mixed', fixedYears: 20, termYears: 30 }))).toEqual([25, 30, 35]);
  });

  it('simulate each term and mark the current one', () => {
    const rows = compareTerms(mortgage());
    const current = rows.find(r => r.current);
    expect(current?.years).toBe(25);
    expect(current?.totalInterest).toBe(simulateMortgage(mortgage()).totalInterest);
    expect(rows[0]?.payment).toBeGreaterThan(rows.at(-1)?.payment ?? Infinity);
  });

  it('compare fixed, variable and mixed with the user’s rates', () => {
    const rows = compareRateTypes(mortgage());
    expect(rows.map(r => r.label)).toEqual(['Fija', 'Variable', 'Mixta']);
    expect(rows.find(r => r.current)?.type).toBe('fixed');
    expect(rows[1]?.payment).toBe(simulateMortgage(mortgage({ interestType: 'variable' })).phases[0]?.monthlyPayment);
  });
});

describe('computeResults', () => {
  it('derives everything from valid inputs', () => {
    const r = computeResults(inputs({ mortgageData: mortgage({ interestType: 'variable', bonusRateReduction: 0.3, bonusAnnualCost: 100 }) }));
    expect(r.result).not.toBeNull();
    expect(r.verdict).not.toBeNull();
    expect(r.tips.length).toBeGreaterThan(0);
    expect(r.terms.length).toBeGreaterThan(0);
    expect(r.scenarios).toHaveLength(4);
    expect(r.bonus?.cost).toBe(2500);
    expect(r.savingsGap).toBeNull();
    expect(r.sale).toBeNull();
  });

  it('shows no figures for invalid inputs', () => {
    const r = computeResults(inputs({ mortgageData: mortgage({ propertyPrice: NaN }) }));
    expect(r.validation.isValid).toBe(false);
    expect(r.result).toBeNull();
    expect(r.verdict).toBeNull();
    expect(r.tips).toEqual([]);
  });

  it('turns an unexpected error into a validation message', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const r = computeResults(inputs({ personalData: person({ region: 'atlantis' as RegionId }) }));
    expect(r.validation.errors[0]).toContain('Error en el cálculo');
    expect(r.result).toBeNull();
    spy.mockRestore();
  });

  it('uses one definition of the sale proceeds for savings, gap and combination', () => {
    const r = computeResults(inputs({ personalData: person({ savings: 5000 }), saleData: sale() }));
    const net = r.sale?.netProceeds ?? NaN;
    expect(r.personalData.savings).toBeCloseTo(5000 + net, 6);
    expect(r.combined?.available).toBeCloseTo(5000 + net, 2);
    expect(r.savingsGap).toBeCloseTo(5000 + net - (r.result?.cashNeeded ?? 0), 6);
  });

  it('computes the sale even when the purchase is invalid', () => {
    const r = computeResults(inputs({ mortgageData: mortgage({ loanAmount: NaN }), saleData: sale() }));
    expect(r.sale?.netProceeds).toBeGreaterThan(0);
    expect(r.combined).toBeNull();
  });
});

describe('withSaleProceeds', () => {
  it('treats empty savings as 0 when there is a sale', () => {
    expect(withSaleProceeds(person(), null).savings).toBeNaN();
    expect(withSaleProceeds(person(), { netProceeds: 1000 } as never).savings).toBe(1000);
  });
});

describe('blank applicants', () => {
  it('a just-added applicant does not block the results', () => {
    const base = inputs();
    const withBlank = { ...base, personalData: { ...base.personalData, applicants: [...base.personalData.applicants, newApplicant()] } };
    const r = computeResults(withBlank);
    expect(r.result?.monthlyPayment).toBe(computeResults(base).result?.monthlyPayment);
    expect(r.validation.warnings.some(w => w.includes('titular sin datos'))).toBe(true);
  });
  it('counts once something is typed', () => {
    const base = inputs();
    const half = { ...base, personalData: { ...base.personalData, applicants: [...base.personalData.applicants, newApplicant({ monthlyIncome: 1000 })] } };
    expect(computeResults(half).result).toBeNull(); // age still missing
  });
});
