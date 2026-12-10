/** Rounds to cents. */
export const round2 = (n: number) => Math.round(n * 100) / 100;

export const isFiniteNumber = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n);

/** Treats empty fields (NaN), undefined and ±∞ as 0. */
export const safe = (n: number | undefined) => (isFiniteNumber(n) ? n : 0);

/** True for finite numbers > 0 (NaN, the empty-field value, is not positive). */
export const isPositive = (n: number | undefined): n is number => isFiniteNumber(n) && n > 0;

/**
 * Largest x in [lo, hi] for which `ok(x)` holds, assuming `ok` is true up to some point and false after it.
 * Returns `lo` when `ok(lo)` already fails.
 */
export function bisect(ok: (x: number) => boolean, lo: number, hi: number, iterations = 60): number {
  for (let i = 0; i < iterations; i++) {
    const mid = (lo + hi) / 2;
    if (ok(mid)) lo = mid;
    else hi = mid;
  }
  return lo;
}
