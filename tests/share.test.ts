import { describe, it, expect } from 'vitest';
import { buildShareUrl, decodeInputs, encodeInputs, readSharedInputs, sanitizeInputs } from '../src/utils/share';
import { defaultInputs } from '../src/utils/defaults';
import { applicant, inputs, person } from './fixtures';

const encode = (data: unknown) => `#s=${encodeInputs(data as never)}`;

describe('share links', () => {
  it('round-trip the inputs, empty fields included', () => {
    const original = inputs({ personalData: person({ applicants: [applicant(3000, NaN)] }) });
    const decoded = sanitizeInputs(decodeInputs(encodeInputs(original)));
    expect(decoded.personalData.applicants[0]?.age).toBeNaN();
    expect(decoded.personalData.savings).toBeNaN();
    expect(decoded).toEqual(original);
  });

  it('keep the data in the #fragment', () => {
    const url = buildShareUrl(inputs(), { origin: 'https://x.test', pathname: '/' } as Location);
    expect(url).toMatch(/^https:\/\/x\.test\/#s=[\w-]+$/);
    expect(sanitizeInputs(readSharedInputs(new URL(url).hash)).personalData.region).toBe('madrid');
  });

  it('ignore hashes without a simulation, broken codes and non-object JSON', () => {
    expect(readSharedInputs('')).toBeNull();
    expect(readSharedInputs('#other=1')).toBeNull();
    expect(readSharedInputs('#s=%%%')).toBeNull();
    expect(readSharedInputs(encode([]))).toBeNull();
    expect(readSharedInputs(encode(42))).toBeNull();
  });
});

describe('sanitizeInputs', () => {
  it('falls back to the defaults for anything that is not an object', () => {
    const { personalData, ...rest } = sanitizeInputs(null);
    const { personalData: defaults, ...defaultRest } = defaultInputs();
    expect(rest).toEqual(defaultRest);
    expect({ ...personalData, applicants: [] }).toEqual({ ...defaults, applicants: [] });
  });

  it('drops wrong types, unknown values and extra applicants', () => {
    const clean = sanitizeInputs({
      mortgageData: { propertyPrice: 'x', interestType: 'evil', termYears: 20, extra: 1 },
      personalData: { region: 'atlantis', applicants: Array(9).fill({ monthlyIncome: 2000, age: 40 }) },
      costOverrides: { notaryFees: 900, registryFees: -1, appraisalCost: 'free', unknown: 5 },
      isNewProperty: 'yes',
    });
    expect(clean.mortgageData.propertyPrice).toBe(250000);
    expect(clean.mortgageData.interestType).toBe('fixed');
    expect(clean.mortgageData.termYears).toBe(20);
    expect(clean.mortgageData).not.toHaveProperty('extra');
    expect(clean.personalData.region).toBe('madrid');
    expect(clean.personalData.applicants).toHaveLength(4);
    expect(clean.costOverrides).toEqual({ notaryFees: 900 });
    expect(clean.isNewProperty).toBe(false);
  });

  it('gives every applicant a unique id', () => {
    const { applicants } = sanitizeInputs({ personalData: { applicants: [{ monthlyIncome: 1 }, { monthlyIncome: 2, id: '' }] } }).personalData;
    expect(applicants.every(a => a.id.length > 0)).toBe(true);
    expect(new Set(applicants.map(a => a.id)).size).toBe(2);
  });

  it('clamps huge numbers', () => {
    expect(sanitizeInputs({ mortgageData: { propertyPrice: 1e308 } }).mortgageData.propertyPrice).toBe(50_000_000);
  });

  it('is not fooled by __proto__ keys', () => {
    const clean = sanitizeInputs(JSON.parse('{"__proto__": {"polluted": true}, "mortgageData": {"__proto__": {"termYears": 1}}}'));
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(clean.mortgageData.termYears).toBe(30);
  });

  it('migrates links made before monthlyExpenses was renamed', () => {
    expect(sanitizeInputs({ personalData: { monthlyExpenses: 300 } }).personalData.monthlyDebts).toBe(300);
    expect(sanitizeInputs({ personalData: { monthlyExpenses: 300, monthlyDebts: 100 } }).personalData.monthlyDebts).toBe(100);
  });

  it('fills fields missing from old links with the defaults', () => {
    const clean = sanitizeInputs({ mortgageData: { propertyPrice: 300000 } });
    expect(clean.mortgageData.isProtectedHousing).toBe(false);
    expect(clean.mortgageData.fixedYears).toBe(10);
    expect(clean.personalData.savings).toBeNaN();
  });
});
