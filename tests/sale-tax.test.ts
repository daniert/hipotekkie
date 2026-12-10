import { describe, it, expect } from 'vitest';
import { abatementRatio, calculatePlusvalia, calculateSale, calculateSavingsTax, plusvaliaCoefficients } from '../src/utils/sale';
import { sale } from './fixtures';

describe('plusvalía municipal', () => {
  const s = sale({ salePrice: 300000, originalPrice: 200000, acquisitionYear: 2016, cadastralValue: 120000, landSharePercent: 40, plusvaliaRate: 30 });

  it('uses the coefficient table in force on the date', () => {
    expect(plusvaliaCoefficients('2026-06-01').values[10]).toBe(0.12);
    expect(plusvaliaCoefficients('2026-12-09').values[10]).toBe(0.22);
  });

  it('computes both methods and keeps the lower', () => {
    const p = calculatePlusvalia(s, 2026, '2026-12-09');
    expect(p.years).toBe(10);
    expect(p.objective).toBeCloseTo(120000 * 0.4 * 0.22 * 0.3);
    expect(p.real).toBeCloseTo(100000 * 0.4 * 0.3);
    expect(p.method).toBe('objective');
  });

  it('no gain, no plusvalía', () => {
    expect(calculatePlusvalia({ ...s, salePrice: 190000 }, 2026).method).toBe('none');
  });

  it('the calculated plusvalía replaces the typed one', () => {
    const r = calculateSale({ ...s, plusvaliaMunicipal: 99999 }, 0, { saleYear: 2026 });
    expect(r.plusvalia).toBe(Math.min(r.plusvaliaCalc?.objective ?? 0, r.plusvaliaCalc?.real ?? 0));
  });
});

describe('IRPF of the sale', () => {
  it('over 65 selling the family home pays nothing', () => {
    const r = calculateSale(sale({ sellerOver65: true, familyHome: true }), 0, { saleYear: 2026 });
    expect(r.over65Exempt).toBe(true);
    expect(r.incomeTax).toBe(0);
  });

  it('pre-1995 homes get the reduction coefficients', () => {
    expect(abatementRatio(sale({ acquisitionYear: 2000 }), 2026)).toBe(0);
    expect(abatementRatio(sale({ acquisitionYear: 1985, salePrice: 300000 }), 2026)).toBeGreaterThan(0.3);
    const before = calculateSale(sale({ acquisitionYear: 2000 }), 0, { saleYear: 2026 }).incomeTax;
    expect(calculateSale(sale({ acquisitionYear: 1990 }), 0, { saleYear: 2026 }).incomeTax).toBeLessThan(before);
  });

  it('community property: each spouse pays on half, with their own brackets', () => {
    const r = calculateSale(sale({ statusAtPurchase: 'community', statusNow: 'married' }), 0, { saleYear: 2026 });
    expect(r.taxByOwner.map(o => o.share)).toEqual([50, 50]);
    expect(r.incomeTax).toBeCloseTo(2 * calculateSavingsTax(r.taxableGain / 2), 1);
    expect(r.incomeTax).toBeLessThan(calculateSavingsTax(r.taxableGain));
  });

  it('co-owners share the rest', () => {
    const r = calculateSale(sale({ ownershipShare: 50, coOwners: 3 }), 0, { saleYear: 2026 });
    expect(r.taxByOwner.map(o => o.share)).toEqual([50, 25, 25]);
  });

  it('declared in the next year and flags foral territories', () => {
    const r = calculateSale(sale(), 0, { saleYear: 2026, region: 'navarra' });
    expect(r.taxReturnYear).toBe(2027);
    expect(r.foralTerritory).toBe(true);
    expect(calculateSale(sale(), 0, { region: 'madrid' }).foralTerritory).toBe(false);
  });
});
