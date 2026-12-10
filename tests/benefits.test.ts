import { describe, it, expect } from 'vitest';
import { evaluateBenefits } from '../src/utils/benefits';
import { REGIONAL_BENEFITS } from '../src/data/benefits';
import { REGIONAL_TAX_DATA } from '../src/data/regional-data';
import { computeResults } from '../src/utils/results';
import { applicant, inputs, mortgage, person } from './fixtures';

const young = person({ applicants: [applicant(2000, 30)], region: 'andalucia' });

describe('evaluateBenefits', () => {
  it('every benefit belongs to a known region and has a unique id', () => {
    const ids = REGIONAL_BENEFITS.map(b => b.id);
    expect(new Set(ids).size).toBe(ids.length);
    REGIONAL_BENEFITS.forEach(b => expect(b.region in REGIONAL_TAX_DATA).toBe(true));
  });

  it('deduces the young-buyer rate in Andalucía and its saving', () => {
    const r = evaluateBenefits(mortgage({ propertyPrice: 140000, loanAmount: 112000 }), young, false);
    const match = r.regional.find(b => b.benefit.id === 'and-young');
    expect(match?.applies).toBe(true);
    expect(match?.saving).toBe(4900);
  });

  it('does not apply above the price limit or for a second home', () => {
    expect(evaluateBenefits(mortgage({ propertyPrice: 300000 }), young, false).regional.find(b => b.benefit.id === 'and-young')?.applies).toBe(false);
    expect(evaluateBenefits(mortgage({ propertyPrice: 140000, isSecondHome: true }), young, false).regional.every(b => !b.applies)).toBe(true);
  });

  it('a large family with a percentage discount (Aragón)', () => {
    const p = person({ region: 'aragon', largeFamily: true });
    const match = evaluateBenefits(mortgage(), p, false).regional.find(b => b.benefit.id === 'ara-large');
    expect(match?.applies).toBe(true);
    expect(match?.saving).toBeCloseTo(250000 * 0.08 * 0.5, 0);
  });

  it('applied benefits change the purchase tax in the results', () => {
    const base = inputs({ mortgageData: mortgage({ propertyPrice: 140000, loanAmount: 112000 }), personalData: young });
    const before = computeResults(base).result?.mandatoryCosts.propertyTransferTax;
    const after = computeResults({ ...base, personalData: { ...young, appliedBenefits: ['and-young'] } }).result?.mandatoryCosts.propertyTransferTax;
    expect(before).toBe(9800);
    expect(after).toBe(4900);
  });

  it('offers the ICO guarantee to young buyers with modest income', () => {
    const r = evaluateBenefits(mortgage({ loanAmount: 240000 }), person({ applicants: [applicant(2000, 30)] }), false);
    expect(r.national.find(n => n.id === 'ico')?.text).toContain('financias más del 80 %');
    expect(evaluateBenefits(mortgage(), person({ applicants: [applicant(9000, 50)] }), false).national.find(n => n.id === 'ico')).toBeUndefined();
  });

  it('notes for VPO, rent-to-own, cooperatives and self-build', () => {
    expect(evaluateBenefits(mortgage({ isProtectedHousing: true }), person(), true).national.map(n => n.id)).toContain('vpo-vat');
    for (const type of ['rentToOwn', 'cooperative', 'selfBuild'] as const) {
      expect(evaluateBenefits(mortgage({ acquisitionType: type }), person(), false).national.length).toBeGreaterThan(0);
    }
  });
});

describe('rent to own', () => {
  it('rents already paid lower the cash needed', () => {
    const base = inputs();
    const before = computeResults(base).result?.cashNeeded ?? 0;
    const after = computeResults({ ...base, mortgageData: mortgage({ acquisitionType: 'rentToOwn', rentCredit: 10000 }) }).result?.cashNeeded ?? 0;
    expect(before - after).toBe(10000);
  });
});
