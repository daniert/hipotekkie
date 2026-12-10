import { describe, it, expect } from 'vitest';
import { calculateSale, calculateSavingsTax, combineSaleAndPurchase, purchaseReinvestment } from '../src/utils/sale';
import { calculateMortgage } from '../src/utils/calculations';
import { mortgage, person, sale as saleFixture } from './fixtures';

const sale = saleFixture();

describe('calculateSavingsTax', () => {
  it.each([
    [-1000, 0],
    [0, 0],
    [6000, 1140], // 19 %
    [50000, 1140 + 44000 * 0.21],
    [200000, 10380 + 150000 * 0.23],
    [300000, 44880 + 100000 * 0.27],
    [400000, 71880 + 100000 * 0.3],
  ])('taxes a gain of %d € with %d €, bracket by bracket', (gain, tax) => {
    expect(calculateSavingsTax(gain)).toBeCloseTo(tax, 6);
  });
});

describe('calculateSale', () => {
  it('computes costs, gain, tax and net proceeds', () => {
    const r = calculateSale(sale);
    expect(r.agencyCommission).toBeCloseTo(300000 * 0.03 * 1.21);
    expect(r.cancellationCosts).toBe(600);
    const gain = 300000 - 10890 - 150 - 2000 - 220000;
    expect(r.capitalGain).toBeCloseTo(gain);
    expect(r.incomeTax).toBeCloseTo(calculateSavingsTax(gain));
    expect(r.netProceeds).toBeCloseTo(300000 - 100000 - 10890 - 600 - 150 - 2000 - r.incomeTax);
  });

  it('exempts the gain reinvested in a new habitual home', () => {
    const full = calculateSale({ ...sale, reinvestHabitual: true }, 250000);
    expect(full.incomeTax).toBe(0);
    const half = calculateSale({ ...sale, reinvestHabitual: true }, 100000);
    expect(half.exemptRatio).toBeCloseTo(0.5);
  });

  it('pays no tax on a loss', () => {
    const r = calculateSale({ ...sale, salePrice: 180000 });
    expect(r.capitalGain).toBeLessThan(0);
    expect(r.incomeTax).toBe(0);
  });
});

describe('combineSaleAndPurchase', () => {
  const purchase = calculateMortgage(mortgage({ termYears: 30 }), person());

  it('adds sale proceeds to savings and finds the break-even price', () => {
    const c = combineSaleAndPurchase(sale, purchase, 250000, 10000);
    expect(c.available).toBeCloseTo(10000 + calculateSale(sale, purchaseReinvestment(250000, purchase)).netProceeds);
    expect(c.balance).toBeCloseTo(c.available - purchase.cashNeeded);
    expect(c.breakEvenSalePrice).not.toBeNull();
    const atBreakEven = combineSaleAndPurchase({ ...sale, salePrice: c.breakEvenSalePrice ?? NaN }, purchase, 250000, 10000);
    expect(atBreakEven.balance).toBeGreaterThanOrEqual(0);
    expect(atBreakEven.balance).toBeLessThan(200);
  });

  it('lowers the loan needed with the proceeds', () => {
    const c = combineSaleAndPurchase(sale, purchase, 250000, 0);
    const costs = purchase.cashNeeded - purchase.downPayment;
    expect(c.loanNeeded).toBe(Math.round(250000 - (c.available - costs)));
  });
});

describe('purchaseReinvestment', () => {
  it('is the new home price plus its purchase taxes and costs', () => {
    const purchase = calculateMortgage(mortgage(), person());
    expect(purchaseReinvestment(250000, purchase)).toBe(250000 + purchase.totalMandatoryCosts);
    expect(purchaseReinvestment(250000, null)).toBe(250000);
  });

  it('has no break-even price when not even the maximum sale covers the purchase', () => {
    const purchase = calculateMortgage(mortgage(), person());
    expect(combineSaleAndPurchase(saleFixture({ outstandingMortgage: 60_000_000 }), purchase, 250000).breakEvenSalePrice).toBeNull();
  });
});
