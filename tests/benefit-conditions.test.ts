import { describe, it, expect } from 'vitest';
import { REGIONAL_BENEFITS, type BenefitContext } from '../src/data/benefits';

/** A buyer who qualifies for nothing: 50 years old, expensive home, high income, no special situation. */
const base: BenefitContext = {
  price: 500000, habitual: true, isNewProperty: false, isProtectedHousing: false,
  minAge: 50, maxAge: 50, children: 0, disability: 0, largeFamily: false, singleParent: false,
  genderViolenceVictim: false, rural: false, population: NaN, annualIncome: 100000, ltv: 80,
};
const ctx = (o: Partial<BenefitContext>): BenefitContext => ({ ...base, ...o });
const benefit = (id: string) => {
  const b = REGIONAL_BENEFITS.find(x => x.id === id);
  if (!b) throw new Error(`Unknown benefit ${id}`);
  return b;
};
const rate = (id: string, c: BenefitContext) => {
  const r = benefit(id).itpRate;
  return typeof r === 'function' ? r(c) : r;
};

const young = { minAge: 30, maxAge: 30 };
const cheap = { price: 100000, annualIncome: 20000 };

// [id, context that meets the conditions, context that just misses them]
const cases: [string, Partial<BenefitContext>, Partial<BenefitContext>][] = [
  ['mad-large', { largeFamily: true }, {}],
  ['mad-young-rural', { ...young, price: 250000, population: 2499 }, { ...young, price: 250000, population: 2500 }],
  ['cat-groups', { ...young, annualIncome: 36000 }, { ...young, annualIncome: 36001 }],
  ['cat-groups', { singleParent: true, annualIncome: 30000 }, { minAge: 36, maxAge: 36, annualIncome: 30000 }],
  ['cat-groups', { genderViolenceVictim: true, annualIncome: 30000 }, { disability: 32, annualIncome: 30000 }],
  ['cat-rural', { rural: true }, {}],
  ['and-young', { ...young, price: 150000 }, { ...young, price: 150001 }],
  ['and-large-disab', { disability: 33, price: 250000 }, { disability: 33, price: 250001 }],
  ['and-victim-rural', { rural: true, price: 150000 }, { rural: true, price: 150001 }],
  ['and-general', { price: 150000 }, { price: 150001 }],
  ['val-young', { minAge: 34, maxAge: 34 }, { minAge: 34, maxAge: 35 }],
  ['val-groups', { disability: 65 }, { disability: 64 }],
  ['gal-young', { minAge: 35, maxAge: 35 }, { minAge: 36, maxAge: 36 }],
  ['gal-large', { largeFamily: true, price: 400000 }, { largeFamily: true, price: 400001 }],
  ['gal-disab', { disability: 65 }, { disability: 64 }],
  ['gal-victim-single', { genderViolenceVictim: true, price: 240000 }, { genderViolenceVictim: true, price: 240001 }],
  ['gal-victim-single', { singleParent: true }, {}],
  ['cyl-young-rural', { ...young, population: 10000, price: 149999 }, { ...young, population: 10001, price: 149999 }],
  ['cyl-young-rural', { ...young, rural: true, price: 149999 }, { ...young, rural: true, price: 150000 }],
  ['cyl-groups', { isProtectedHousing: true }, {}],
  ['clm-young', { ...young, price: 240000, ltv: 51 }, { ...young, price: 240000, ltv: 50 }],
  ['clm-groups', { singleParent: true, price: 240000, ltv: 51 }, { singleParent: true, price: 240001, ltv: 51 }],
  ['clm-first', { price: 240000, ltv: 51 }, { price: 240000, ltv: 50 }],
  ['ara-large', { largeFamily: true }, {}],
  ['ara-groups', { genderViolenceVictim: true, price: 100000 }, { genderViolenceVictim: true, price: 100001 }],
  ['ast-groups', { rural: true }, {}],
  ['cant-disab65', { disability: 65 }, { disability: 64 }],
  ['cant-groups', { minAge: 39, maxAge: 39 }, { minAge: 40, maxAge: 40 }],
  ['cant-groups', { isProtectedHousing: true }, {}],
  ['mur-young', { minAge: 40, maxAge: 40, annualIncome: 39999 }, { minAge: 40, maxAge: 40, annualIncome: 40000 }],
  ['mur-large-disab', { largeFamily: true, annualIncome: 43999 }, { largeFamily: true, annualIncome: 44000 }],
  ['mur-large-disab', { disability: 65, annualIncome: 39999 }, { disability: 65, annualIncome: 40000 }],
  ['ext-groups', { population: 2999, price: 200000, annualIncome: 55000 }, { population: 3000, price: 200000, annualIncome: 55000 }],
  ['ext-groups', { disability: 66, ...cheap }, { disability: 65, ...cheap }],
  ['ext-general', { price: 200000, annualIncome: 55000 }, { price: 200000, annualIncome: 55001 }],
  ['bal-groups', { largeFamily: true, price: 350000 }, { largeFamily: true, price: 350001 }],
  ['bal-groups', { ...young, price: 270151.2 }, { ...young, price: 270151.21 }],
  ['bal-habitual', { price: 270151.2 }, { price: 270151.21 }],
  ['can-groups', { disability: 65, annualIncome: 46455 }, { disability: 65, annualIncome: 46456 }],
  ['can-habitual', { price: 200000 }, { price: 200001 }],
  ['rio-young', { minAge: 39, maxAge: 39 }, { minAge: 40, maxAge: 40 }],
  ['rio-large-disab', { disability: 33 }, { disability: 32 }],
];

describe('regional benefit conditions', () => {
  it('a buyer with no special situation gets none', () => {
    expect(REGIONAL_BENEFITS.filter(b => b.applies(base)).map(b => b.id)).toEqual([]);
  });

  it('an unknown age never counts as young', () => {
    expect(benefit('gal-young').applies(ctx({ minAge: 0, maxAge: 0 }))).toBe(false);
  });

  it('every benefit has at least one case', () => {
    const tested = new Set(cases.map(([id]) => id));
    expect(REGIONAL_BENEFITS.filter(b => !tested.has(b.id)).map(b => b.id)).toEqual([]);
  });

  it.each(cases)('%s: applies at the limit and not past it', (id, yes, no) => {
    expect(benefit(id).applies(ctx(yes))).toBe(true);
    expect(benefit(id).applies(ctx(no))).toBe(false);
  });

  it('rates that depend on price or place', () => {
    expect([rate('val-young', ctx({ price: 180000 })), rate('val-young', ctx({ price: 180001 }))]).toEqual([6, 8]);
    expect([rate('val-groups', ctx({ price: 180000 })), rate('val-groups', ctx({ price: 180001 }))]).toEqual([3, 4]);
    expect([rate('ast-groups', ctx({ price: 150000 })), rate('ast-groups', ctx({ price: 150001 }))]).toEqual([4, 6]);
    expect([rate('rio-young', ctx({ rural: true })), rate('rio-young', ctx({}))]).toEqual([3, 4]);
  });
});
