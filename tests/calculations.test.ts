import { describe, it, expect } from 'vitest';
import {
  aprFromCashFlows,
  calculateAffordability,
  calculateEffectiveInterestRate,
  calculateMandatoryCosts,
  sumUpfrontMandatoryCosts,
  calculateMonthlyPayment,
  calculateMortgage,
  calculateOptionalCosts,
  calculateTransferTax,
  euriborScenarios,
  getRatePhases,
  MESSAGES,
  simulateLoan,
  simulateMortgage,
  validateMortgage,
} from '../src/utils/calculations';
import { REGIONAL_TAX_DATA, type RegionId } from '../src/data/regional-data';
import { applicant, mortgage, person } from './fixtures';

describe('calculateMonthlyPayment', () => {
  it('uses the French annuity formula', () => {
    expect(calculateMonthlyPayment(200000, 4, 25)).toBe(1055.67);
    expect(calculateMonthlyPayment(300000, 3.5, 20)).toBe(1739.88);
    expect(calculateMonthlyPayment(300000, 3.5, 30)).toBe(1347.13);
  });

  it('splits the loan evenly at 0 %', () => {
    expect(calculateMonthlyPayment(120000, 0, 10)).toBe(1000);
  });

  it('returns 0 without a loan or a term', () => {
    expect(calculateMonthlyPayment(0, 3, 25)).toBe(0);
    expect(calculateMonthlyPayment(NaN, 3, 25)).toBe(0);
    expect(calculateMonthlyPayment(100000, 3, 0)).toBe(0);
  });
});

describe('calculateEffectiveInterestRate', () => {
  it('returns the fixed rate for fixed loans', () => {
    expect(calculateEffectiveInterestRate(mortgage({ interestRate: 3.8 }))).toBe(3.8);
  });

  it('adds Euribor and spread for variable loans', () => {
    expect(calculateEffectiveInterestRate(mortgage({ interestType: 'variable', euribor: 3.5, spread: 0.95 }))).toBe(4.45);
  });

  it('applies the bonus but never goes below 0 %', () => {
    expect(calculateEffectiveInterestRate(mortgage({ bonusRateReduction: 0.5 }))).toBe(2.5);
    expect(calculateEffectiveInterestRate(mortgage({ interestRate: 0.3, bonusRateReduction: 1 }))).toBe(0);
  });
});

describe('simulateLoan', () => {
  it('matches the annuity formula and repays the loan exactly', () => {
    const sim = simulateLoan(200000, 25, [{ years: 25, rate: 3 }]);
    expect(sim.phases[0]?.monthlyPayment).toBe(calculateMonthlyPayment(200000, 3, 25));
    expect(sim.payments).toHaveLength(300);
    expect(sim.schedule).toHaveLength(25);
    expect(sim.schedule.at(-1)?.balance).toBe(0);
    expect(sim.schedule.reduce((s, y) => s + y.principal, 0)).toBeCloseTo(200000, 0);
  });

  it('total paid = loan + interest, to the cent (payments are rounded, the last one absorbs the drift)', () => {
    const sim = simulateLoan(187654, 27, [{ years: 27, rate: 3.37 }]);
    const paid = sim.payments.reduce((s, p) => s + p, 0);
    expect(Math.abs(paid - (187654 + sim.totalInterest))).toBeLessThan(0.01 * sim.payments.length);
    // Rounding the payment to cents leaves a small drift, settled in the last payment.
    expect(Math.abs((sim.payments.at(-1) ?? 0) - (sim.payments[0] ?? 0))).toBeLessThan(5);
  });

  it('charges no interest at 0 %', () => {
    const sim = simulateLoan(120000, 10, [{ years: 10, rate: 0 }]);
    expect(sim.totalInterest).toBe(0);
    expect(new Set(sim.payments)).toEqual(new Set([1000]));
    expect(aprFromCashFlows(120000, sim.payments)).toBe(0);
  });

  it.each([
    ['1 year', 200000, 1, 3],
    ['40 years', 200000, 40, 3],
    ['1 € loan', 1, 25, 3],
    ['20 % rate', 200000, 30, 20],
  ])('handles extremes: %s', (_label, loan, years, rate) => {
    const sim = simulateLoan(loan, years, [{ years, rate }]);
    expect(sim.payments).toHaveLength(years * 12);
    expect(sim.payments.every(Number.isFinite)).toBe(true);
    expect(Math.abs(sim.schedule.at(-1)?.balance ?? 1)).toBeLessThan(0.01);
  });

  it('rejects terms over the maximum', () => {
    expect(simulateLoan(200000, 41, [{ years: 41, rate: 3 }]).payments).toEqual([]);
  });
});

describe('mixed loans', () => {
  const mixed = mortgage({ interestType: 'mixed', fixedYears: 10 });

  it('have a fixed phase and a variable phase', () => {
    expect(getRatePhases(mixed)).toEqual([{ years: 10, rate: 3 }, { years: 15, rate: 3.3 }]);
  });

  it('recalculate the payment on the outstanding balance', () => {
    const result = calculateMortgage(mixed, person());
    const balanceAfter10 = result.schedule[9]?.balance ?? NaN;
    expect(result.phases[0]?.monthlyPayment).toBe(calculateMonthlyPayment(200000, 3, 25));
    expect(result.phases[1]?.monthlyPayment).toBeCloseTo(calculateMonthlyPayment(balanceAfter10, 3.3, 15), 0);
    expect(result.phases[1]?.fromYear).toBe(11);
    expect(result.schedule.at(-1)?.balance).toBe(0);
  });

  it('work with a fixed period one year shorter than the term', () => {
    const sim = simulateMortgage(mortgage({ interestType: 'mixed', fixedYears: 24 }));
    expect(sim.phases.map(p => p.fromYear)).toEqual([1, 25]);
    expect(sim.schedule.at(-1)?.balance).toBe(0);
  });

  it('reject fixed years not shorter than the term', () => {
    expect(validateMortgage({ ...mixed, fixedYears: 25 }, person()).isValid).toBe(false);
    expect(validateMortgage({ ...mixed, fixedYears: 0 }, person()).isValid).toBe(false);
  });
});

describe('euriborScenarios', () => {
  it('more Euribor means more interest; fixed loans are not affected', () => {
    const variable = euriborScenarios(mortgage({ interestType: 'variable' }));
    expect(variable.map(s => s.euribor)).toEqual([1.5, 2.5, 3.5, 4.5]);
    for (let i = 1; i < variable.length; i++) expect(variable[i].totalInterest).toBeGreaterThan(variable[i - 1].totalInterest);
    expect(new Set(euriborScenarios(mortgage()).map(s => s.totalInterest)).size).toBe(1);
  });

  it('clamps a negative resulting rate at 0 %', () => {
    const [low] = euriborScenarios(mortgage({ interestType: 'variable', euribor: 0.5, spread: 0.2 }), [-1]);
    expect(low.totalInterest).toBe(0);
  });
});

describe('calculateTransferTax', () => {
  const cyl = REGIONAL_TAX_DATA['castilla-leon'].itp;

  it('applies brackets exactly at and just above a boundary', () => {
    expect(calculateTransferTax(250000, cyl)).toBeCloseTo(20000, 6);
    expect(calculateTransferTax(250001, cyl)).toBeCloseTo(20000.1, 6);
  });

  it('applies every Cataluña bracket', () => {
    expect(calculateTransferTax(1200000, REGIONAL_TAX_DATA.catalunya.itp)).toBeCloseTo(60000 + 33000 + 36000, 6);
  });
});

describe('calculateMandatoryCosts', () => {
  it('adds mortgage deed costs only when the user enters them', () => {
    const base = calculateMandatoryCosts(300000, 240000, 'madrid');
    const own = calculateMandatoryCosts(300000, 240000, 'madrid', { overrides: { mortgageNotaryFees: 700, mortgageRegistryFees: 300 } });
    expect(base.mortgageNotaryFees + base.mortgageRegistryFees + base.mortgageManagementFees).toBe(0);
    expect(sumUpfrontMandatoryCosts(own) - sumUpfrontMandatoryCosts(base)).toBe(1000);
  });

  it('estimates a resale purchase in Madrid (purchase gestoría optional: 0 by default)', () => {
    expect(calculateMandatoryCosts(300000, 240000, 'madrid')).toEqual({
      propertyTransferTax: 18000, // 6 %
      vat: 0,
      ajd: 0,
      notaryFees: 950, // 500 + 3 × 150
      registryFees: 540, // 300 + 3 × 80
      managementFees: 0,
      mortgageNotaryFees: 0,
      mortgageRegistryFees: 0,
      mortgageManagementFees: 0,
      homeInsurance: 240, // 0.08 % of the price
      lifeInsurance: 360, // 0.15 % of the loan
      appraisalCost: 350,
    });
  });

  it('charges IVA + AJD instead of ITP on new homes', () => {
    const costs = calculateMandatoryCosts(400000, 320000, 'madrid', { isNewProperty: true });
    expect(costs.propertyTransferTax).toBe(0);
    expect(costs.vat).toBe(40000);
    expect(costs.ajd).toBe(3000); // 0.75 %
  });

  it('applies the reduced rate to protected homes (VPO) only where the region has one', () => {
    const vpo = (region: RegionId) => calculateMandatoryCosts(300000, 240000, region, { isNewProperty: true, isProtectedHousing: true }).vat;
    expect(vpo('madrid')).toBe(12000); // IVA 4 %
    expect(vpo('canarias')).toBe(0); // IGIC 0 %
    expect(vpo('ceuta')).toBe(1500); // no reduced IPSI: general 0.5 %
    expect(calculateMandatoryCosts(300000, 240000, 'madrid', { isProtectedHousing: true }).vat).toBe(0); // resale: ITP
  });

  it('replaces only the given estimates with the user’s own amounts', () => {
    const estimated = calculateMandatoryCosts(300000, 240000, 'madrid');
    const own = calculateMandatoryCosts(300000, 240000, 'madrid', { overrides: { notaryFees: 1200, lifeInsurance: 0 } });
    expect(own.notaryFees).toBe(1200);
    expect(own.lifeInsurance).toBe(0);
    expect(own.registryFees).toBe(estimated.registryFees);
  });

  it('throws a user-readable error for an unknown region', () => {
    expect(() => calculateMandatoryCosts(300000, 240000, 'atlantis' as RegionId)).toThrow('Elige otra de la lista');
  });
});

describe('calculateOptionalCosts', () => {
  it('assumes nothing and treats empty fields as 0', () => {
    expect(calculateOptionalCosts({ movingCosts: NaN, renovationCosts: 25000 })).toEqual({
      realEstateCommission: 0, mediationFees: 0, movingCosts: 0, renovationCosts: 25000, utilityChanges: 0,
    });
  });
});

describe('aprFromCashFlows (TAE)', () => {
  it('equals the annualised nominal rate without costs', () => {
    const payment = calculateMonthlyPayment(150000, 3, 20);
    expect(aprFromCashFlows(150000, Array<number>(240).fill(payment))).toBeCloseTo(3.04, 2); // (1 + 0.03/12)^12 - 1
  });

  it('matches an independently computed IRR with commission, appraisal and insurance', () => {
    // 200 k€, 3.8 %, 25 years; 2 350 € upfront, 40 €/month: IRR computed separately = 4.3616 %
    const payment = calculateMonthlyPayment(200000, 3.8, 25);
    expect(aprFromCashFlows(200000 - 2350, Array<number>(300).fill(payment + 40))).toBeCloseTo(4.36, 2);
  });

  it('returns a defined value for degenerate input', () => {
    expect(aprFromCashFlows(100000, [])).toBe(0);
    expect(aprFromCashFlows(0, [1000])).toBe(0);
    expect(aprFromCashFlows(100000, [1000, -5])).toBe(0);
    // Paying back far less than received: capped at the lowest rate searched.
    expect(Number.isFinite(aprFromCashFlows(100000, [10]))).toBe(true);
  });

  it('does not depend on purchase taxes', () => {
    expect(calculateMortgage(mortgage(), person()).realApr).toBe(calculateMortgage(mortgage(), person({ region: 'catalunya' })).realApr);
  });
});

describe('validateMortgage', () => {
  const valid = mortgage({ propertyPrice: 300000, loanAmount: 240000, interestRate: 4, openingCommission: 1 });

  it('accepts a normal mortgage', () => {
    expect(validateMortgage(valid, person())).toEqual({ isValid: true, errors: [], warnings: [] });
  });

  it('warns (not errors) above 80 % LTV, with the ICO conditions', () => {
    const result = validateMortgage({ ...valid, loanAmount: 250000 }, person());
    expect(result.isValid).toBe(true);
    expect(result.warnings[0]).toContain('83,3 %');
    expect(result.warnings[0]).toContain('80 %');
    expect(result.warnings[0]).toContain('familias con hijos');
  });

  it('asks for 70 % on a second home', () => {
    expect(validateMortgage({ ...valid, isSecondHome: true }, person()).warnings.some(w => w.includes('70 %'))).toBe(true);
  });

  it('warns when payment + debts exceed 35 % of income, quoting the usual 30-35 % range', () => {
    const result = validateMortgage(valid, person({ applicants: [applicant(2000, 35)] }));
    expect(result.isValid).toBe(true);
    expect(result.warnings[0]).toContain('30-35 %');
  });

  it('warns about the age at the end of the loan', () => {
    const [warning] = validateMortgage(valid, person({ applicants: [applicant(4000, 55)] })).warnings;
    expect(warning).toContain('terminaría de pagar con 80 años');
    expect(warning).toContain('20 años');
  });

  it('requires the minimum loan amount', () => {
    expect(validateMortgage({ ...valid, loanAmount: 25000 }, person()).errors[0]).toContain('30.000');
  });

  it.each([
    ['term 0', { termYears: 0 }],
    ['empty term', { termYears: NaN }],
    ['negative loan', { loanAmount: -50000 }],
    ['negative rate', { interestRate: -2 }],
    ['empty price', { propertyPrice: NaN }],
    ['loan above the price', { loanAmount: 400000 }],
  ])('rejects %s', (_label, patch) => {
    expect(validateMortgage({ ...valid, ...patch }, person()).isValid).toBe(false);
  });

  it('uses the shared messages, in the tú form', () => {
    expect(validateMortgage({ ...valid, propertyPrice: NaN }, person()).errors).toContain(MESSAGES.priceRequired);
    expect(validateMortgage({ ...valid, loanAmount: NaN }, person()).errors).toContain(MESSAGES.loanRequired);
    expect(validateMortgage({ ...valid, loanAmount: 450000 }, person()).errors).toContain(MESSAGES.loanAbovePrice(150));
    expect(MESSAGES.loanAbovePrice(150)).toContain('ahora financias el 150 %');
    expect(validateMortgage(valid, person({ applicants: [applicant(0, 35)] })).errors).toContain(MESSAGES.incomeRequired);
    expect(validateMortgage(valid, person({ applicants: [applicant(4000, 17)] })).errors).toContain(MESSAGES.ageRange);
  });
});

describe('calculateMortgage', () => {
  const data = mortgage({ propertyPrice: 300000, loanAmount: 240000, interestRate: 4, openingCommission: 1 });
  const withDebts = person({ monthlyDebts: 1500 });

  it('computes every figure for a real case', () => {
    const result = calculateMortgage(data, withDebts);
    expect(result.monthlyPayment).toBe(1266.81);
    expect(result.ltvRatio).toBe(80);
    expect(result.affordabilityRatio).toBe(69.17); // (1266.81 + 1500) / 4000
    expect(result.openingCommissionCost).toBe(2400);
    expect(result.totalMandatoryCosts).toBe(18000 + 950 + 540 + 350);
    expect(result.downPayment).toBe(60000);
    expect(result.cashNeeded).toBe(60000 + 19840 + 2400);
    expect(result.totalOperationCost).toBeCloseTo(300000 + result.totalInterest + 19840 + 2400 + 600 * 25, 2);
    expect(result.realApr).toBeGreaterThan(4.07); // above the annualised TIN
  });

  it('adds optional costs to the cash needed', () => {
    const result = calculateMortgage(data, withDebts, { realEstateCommission: 15000, movingCosts: 2000, renovationCosts: 10000, utilityChanges: 300 });
    expect(result.totalOptionalCosts).toBe(27300);
  });

  it('adds the linked products to TAE and total cost', () => {
    const plain = calculateMortgage(mortgage(), person());
    const bonus = calculateMortgage(mortgage({ bonusRateReduction: 0.5, bonusAnnualCost: 600 }), person());
    expect(bonus.totalInterest).toBeLessThan(plain.totalInterest);
    expect(bonus.totalOperationCost).toBeCloseTo(plain.totalOperationCost - (plain.totalInterest - bonus.totalInterest) + 600 * 25, 0);
    expect(bonus.realApr).toBeGreaterThan(2.5);
  });

  it('feeds own costs into cash needed and TAE', () => {
    const plain = calculateMortgage(mortgage(), person());
    const own = calculateMortgage(mortgage(), person(), {}, false, { appraisalCost: 1000, homeInsurance: 0, lifeInsurance: 0 });
    expect(own.cashNeeded - plain.cashNeeded).toBe(1000 - plain.mandatoryCosts.appraisalCost);
    expect(own.annualInsurance).toBe(0);
    expect(own.realApr).toBeLessThan(plain.realApr);
  });

  it('gives TAE = annualised TIN at 0 % with no costs', () => {
    const result = calculateMortgage(mortgage({ interestRate: 0 }), person(), {}, false, { appraisalCost: 0, homeInsurance: 0, lifeInsurance: 0 });
    expect(result.totalInterest).toBe(0);
    expect(result.realApr).toBe(0);
  });
});

describe('calculateAffordability', () => {
  it('income limit: payment is 35 % of income minus debts', () => {
    const a = calculateAffordability(mortgage(), person({ monthlyDebts: 200 }), false);
    expect(a?.limitedBy).toBe('income');
    expect(a?.payment).toBeLessThanOrEqual(4000 * 0.35 - 200 + 1);
    expect(a?.payment).toBeGreaterThan(4000 * 0.35 - 200 - 10);
    expect(a?.loan).toBeLessThanOrEqual((a?.maxPrice ?? 0) * 0.8);
    // Without savings data, it still says how much cash the purchase needs.
    expect(a?.cashNeeded).toBeGreaterThan((a?.maxPrice ?? 0) - (a?.loan ?? 0));
  });

  it('savings limit: they cover down payment and costs', () => {
    const a = calculateAffordability(mortgage(), person({ savings: 40000 }), false);
    expect(a?.limitedBy).toBe('savings');
    const check = calculateMortgage(mortgage({ propertyPrice: a?.maxPrice ?? 0, loanAmount: a?.loan ?? 0 }), person());
    expect(check.cashNeeded).toBeLessThanOrEqual(40000 + 1000);
    expect(check.cashNeeded).toBeGreaterThan(35000);
  });

  it('gives no answer without income or with debts above 35 % of income', () => {
    expect(calculateAffordability(mortgage(), person({ applicants: [applicant(NaN, 30)] }), false)).toBeNull();
    expect(calculateAffordability(mortgage(), person({ monthlyDebts: 1500 }), false)).toBeNull();
    expect(calculateAffordability(mortgage({ termYears: 50 }), person(), false)).toBeNull();
  });
});
