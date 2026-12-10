import { describe, it, expect } from 'vitest';
import { getAdvice } from '../src/utils/advice';
import { calculateMortgage, simulateMortgage, validateMortgage } from '../src/utils/calculations';
import type { MortgageData, PersonalData } from '../src/types';
import { applicant, mortgage, person } from './fixtures';

const baseMortgage = mortgage({ interestRate: 2.6, termYears: 30 });
const basePersonal = person({ applicants: [applicant(3000, 35)] });

const advise = (m: Partial<MortgageData> = {}, p: Partial<PersonalData> = {}) => {
  const mortgageData = { ...baseMortgage, ...m };
  const personalData = { ...basePersonal, ...p };
  const result = calculateMortgage(mortgageData, personalData);
  return getAdvice({ mortgageData, personalData, result });
};
const ids = (tips: ReturnType<typeof getAdvice>) => tips.map(t => t.id);

describe('getAdvice', () => {
  it('suggests removing the opening commission, with its saving', () => {
    const tip = advise({ openingCommission: 1 }).find(t => t.id === 'opening-commission');
    expect(tip?.priority).toBe(1);
    expect(tip?.saving).toBeCloseTo(2000, 0);
  });

  it('detects a fixed rate above market and computes the saving', () => {
    const tip = advise({ interestRate: 3.4 }).find(t => t.id === 'rate-above-market');
    expect(tip?.priority).toBe(1);
    expect(tip?.saving).toBeGreaterThan(20000);
    expect(ids(advise())).not.toContain('rate-above-market');
  });

  it('warns about an excessive LTV with the missing down payment', () => {
    const tip = advise({ loanAmount: 225000 }).find(t => t.id === 'ltv-too-high');
    expect(tip?.title).toContain('25.000');
  });

  it('recognises a strong profile', () => {
    expect(ids(advise({ loanAmount: 120000 }, { applicants: [applicant(5000, 35)] }))).toContain('strong-profile');
  });

  it('warns when savings fall short', () => {
    expect(ids(advise({}, { savings: 10000 }))).toContain('savings-short');
  });

  it('sorts by priority, then by saving', () => {
    const tips = advise({ openingCommission: 1, interestRate: 3.6 }, { savings: 10000 });
    const priorities = tips.map(t => t.priority);
    expect(priorities).toEqual([...priorities].sort());
    expect(tips[0].id).toBe('rate-above-market');
  });

  it('changes the tips when the inputs change', () => {
    expect(ids(advise({ interestType: 'variable', euribor: 2.2, spread: 0.8 }))).toContain('variable-risk');
    expect(ids(advise())).not.toContain('variable-risk');
  });
  it('warns when the payment exceeds 35 % of income', () => {
    const tip = advise({}, { applicants: [applicant(2000, 35)] }).find(t => t.id === 'affordability-high');
    expect(tip?.priority).toBe(1);
    expect(ids(advise())).not.toContain('affordability-high');
  });

  it('detects a variable spread above market', () => {
    expect(ids(advise({ interestType: 'variable', euribor: 2.2, spread: 1.5 }))).toContain('rate-above-market');
    expect(ids(advise({ interestType: 'variable', euribor: 2.2, spread: 0.8 }))).not.toContain('rate-above-market');
  });

  it('the rate tip is high priority only for a large gap', () => {
    expect(advise({ interestRate: 2.9 }).find(t => t.id === 'rate-above-market')?.priority).toBe(2);
    expect(ids(advise({ interestRate: 2.7 }))).not.toContain('rate-above-market');
  });

  it('always suggests comparing life insurance when there is a loan', () => {
    expect(ids(advise())).toContain('linked-insurance');
  });

  it('suggests a shorter term only if the payment stays comfortable', () => {
    const rich = advise({}, { applicants: [applicant(6000, 35)] }).find(t => t.id === 'shorter-term');
    expect(rich?.title).toContain('25 años');
    expect(rich?.saving).toBeGreaterThan(0);
    expect(ids(advise())).not.toContain('shorter-term');
    expect(ids(advise({ termYears: 15 }, { applicants: [applicant(9000, 35)] }))).not.toContain('shorter-term');
  });

  it('warns about the age at the end between 71 and 75', () => {
    expect(ids(advise({ termYears: 30 }, { applicants: [applicant(3000, 42)] }))).toContain('age-at-end');
    expect(ids(advise({ termYears: 30 }, { applicants: [applicant(3000, 40)] }))).not.toContain('age-at-end');
  });

  it('suggests more equity with spare savings and LTV above 60 %', () => {
    expect(ids(advise({}, { savings: 200000 }))).toContain('savings-extra');
    expect(ids(advise({}, { savings: 70000 }))).not.toContain('savings-extra');
    expect(ids(advise({}, { savings: 70000 }))).not.toContain('savings-short');
  });

  it('gives no savings tips without savings data', () => {
    const list = ids(advise());
    expect(list).not.toContain('savings-short');
    expect(list).not.toContain('savings-extra');
  });

  it('every tip has a title and an explanation with figures', () => {
    const tips = advise({ openingCommission: 1, interestRate: 3.6, loanAmount: 225000, interestType: 'fixed' }, { savings: 10000, applicants: [applicant(2000, 45)] });
    expect(tips.length).toBeGreaterThan(4);
    for (const t of tips) {
      expect(t.title.length).toBeGreaterThan(5);
      expect(t.why).toMatch(/\d/);
      expect(t.why).not.toMatch(/NaN|undefined|Infinity/);
    }
  });

  it('mixed loan: compares the fixed part and warns about the variable switch', () => {
    const tips = advise({ interestType: 'mixed', interestRate: 3.4, fixedYears: 10, euribor: 2.2, spread: 0.8 });
    const rate = tips.find(t => t.id === 'rate-above-market');
    expect(rate?.why).toContain('fijo inicial');
    expect(rate?.saving).toBeGreaterThan(0);
    expect(tips.find(t => t.id === 'variable-risk')?.why).toContain('año 11');
  });

  it('bonuses: warns when they cost more than they save', () => {
    const bad = advise({ interestRate: 2.9, bonusRateReduction: 0.1, bonusAnnualCost: 600 }).find(t => t.id === 'bonus-not-worth');
    expect(bad?.priority).toBe(1);
    expect(bad?.saving).toBeGreaterThan(0);
    const good = advise({ interestRate: 3.4, bonusRateReduction: 0.8, bonusAnnualCost: 200 });
    expect(ids(good)).toContain('bonus-worth');
    expect(ids(good)).not.toContain('bonus-not-worth');
    expect(ids(advise())).not.toContain('bonus-worth');
  });

  it('above the age limit asks for a maximum term and no shorter term', () => {
    const tips = advise({ termYears: 30 }, { applicants: [applicant(9000, 72)] });
    expect(tips.find(t => t.id === 'age-over-limit')?.title).toContain('difícil');
    expect(ids(tips)).not.toContain('shorter-term');
    expect(advise({}, { applicants: [applicant(3000, 55)] }).find(t => t.id === 'age-over-limit')?.title)
      .toContain('20 años');
  });

  it('mentions the ICO guarantee with its real conditions (age or children, income cap)', () => {
    const why = advise({ loanAmount: 225000 }).find(t => t.id === 'ltv-too-high')?.why ?? '';
    expect(why).toContain('aval ICO');
    expect(why).toContain('familias con hijos');
  });

  it('explains what the FEIN is', () => {
    expect(advise({ interestRate: 3.4 }).find(t => t.id === 'rate-above-market')?.why).toContain('Ficha Europea de Información Normalizada');
  });

  it('gives concrete savings: a 2 000 € commission saves 2 000 €; a costly bonus loses the difference', () => {
    expect(advise({ openingCommission: 1 }).find(t => t.id === 'opening-commission')?.saving).toBe(2000);
    const m = { ...baseMortgage, interestRate: 2.9, bonusRateReduction: 0.1, bonusAnnualCost: 600 };
    const saved = simulateMortgage(m, { bonusRateReduction: 0 }).totalInterest - simulateMortgage(m).totalInterest;
    expect(advise(m).find(t => t.id === 'bonus-not-worth')?.saving).toBeCloseTo(600 * 30 - saved, 2);
  });

  it('no shorter-term tip when there is nothing to save (0 % rate)', () => {
    expect(ids(advise({ interestRate: 0 }, { applicants: [applicant(9000, 35)] }))).not.toContain('shorter-term');
  });

  it('with short savings and extra equity needed, gives the total', () => {
    const why = advise({ loanAmount: 225000 }, { savings: 10000 }).find(t => t.id === 'savings-short')?.why;
    expect(why).toContain('en total');
  });

  it('the life insurance tip mentions bonuses only if there are any', () => {
    expect(advise().find(t => t.id === 'linked-insurance')?.why).not.toContain('bonificación');
    expect(advise({ bonusRateReduction: 0.2, bonusAnnualCost: 100 }).find(t => t.id === 'linked-insurance')?.why).toContain('bonificación');
  });
});

describe('validateMortgage: bonuses', () => {
  it('rejects a cut larger than the rate and warns when it is unusually high', () => {
    expect(validateMortgage({ ...baseMortgage, interestRate: 3, bonusRateReduction: 5 }, basePersonal).errors.join())
      .toContain('no puede ser mayor');
    expect(validateMortgage({ ...baseMortgage, interestRate: 3, bonusRateReduction: 2 }, basePersonal).warnings.join())
      .toContain('poco habitual');
    expect(validateMortgage({ ...baseMortgage, bonusRateReduction: 0.5 }, basePersonal).errors).toEqual([]);
  });
});
