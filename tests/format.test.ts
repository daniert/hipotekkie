import { describe, it, expect } from 'vitest';
import { formatEuro, formatInput, formatNumber, formatPercent, parseSpanishNumber } from '../src/utils/format';
import { bisect, isPositive, safe } from '../src/utils/math';

const NBSP = ' ';

describe('formatting', () => {
  it('formats euros with grouping, even for 4 digits', () => {
    expect(formatEuro(1234.5)).toBe('1.235 €');
    expect(formatEuro(1234.5, 2)).toBe('1.234,50 €');
    expect(formatEuro(NaN)).toBe('0 €');
  });

  it('formats numbers and percentages the Spanish way', () => {
    expect(formatNumber(80, 1)).toBe('80,0');
    expect(formatNumber(80, 1, 0)).toBe('80');
    expect(formatNumber(83.333, 1, 0)).toBe('83,3');
    expect(formatPercent(3.456)).toBe(`3,46${NBSP}%`);
  });

  it('leaves empty inputs empty', () => {
    expect(formatInput(NaN, 0)).toBe('');
    expect(formatInput(null, 0)).toBe('');
    expect(formatInput(undefined, 2)).toBe('');
    expect(formatInput(250000, 0)).toBe('250.000');
    expect(formatInput(3.5, 2)).toBe('3,5');
  });
});

describe('parseSpanishNumber', () => {
  it.each([
    ['250.000', 0, 250000],
    ['250000', 0, 250000],
    ['1.200.000', 0, 1200000],
    ['  250 000 ', 0, 250000],
    ['1.234,56', 2, 1234.56],
    ['250.000,5', 0, 250000.5],
    ['-5', 0, -5],
    ['3,5', 2, 3.5],
    ['3.5', 2, 3.5],
    ['2.236', 3, 2.236],
    ['2,236', 3, 2.236],
    ['1e6', 0, 16], // letters are stripped, not parsed as exponents
    ['abc', 0, undefined],
    ['', 0, undefined],
    ['-', 0, undefined],
  ])('"%s" (decimals %d) → %s', (raw, decimals, expected) => {
    expect(parseSpanishNumber(raw, decimals)).toBe(expected);
  });
});

describe('math helpers', () => {
  it('treat NaN, undefined and infinities as not given', () => {
    expect(safe(NaN)).toBe(0);
    expect(safe(undefined)).toBe(0);
    expect(safe(Infinity)).toBe(0);
    expect(isPositive(NaN)).toBe(false);
    expect(isPositive(0)).toBe(false);
    expect(isPositive(1)).toBe(true);
  });

  it('bisect finds the largest value that passes', () => {
    expect(bisect(x => x * x <= 2, 0, 2)).toBeCloseTo(Math.SQRT2, 10);
    expect(bisect(() => false, 5, 10)).toBe(5);
  });
});
