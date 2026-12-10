import { describe, expect, it } from 'vitest';
import { decodeInputs, readSharedInputs, sanitizeInputs, toBase64Url, fromBase64Url, MAX_CODE_LENGTH } from '../src/utils/share';
import { parseBackup, readSharedHome, sanitizeHomes, buildHomeShareUrl } from '../src/utils/scenarios';
import { computeResults } from '../src/utils/results';
import { defaultInputs } from '../src/utils/defaults';
import { mergeInputs } from '../src/webmcp';

// Hostile payloads that could arrive through a shared link (#s= / #h=), an imported file or a WebMCP call.
const hostile: [string, unknown][] = [
  ['Infinity and huge numbers', { mortgageData: { termYears: 1e308, fixedYears: 1e308, loanAmount: 1e308, propertyPrice: 1e308, interestRate: 1e308 } }],
  ['negative term', { mortgageData: { termYears: -1e9, fixedYears: -5 } }],
  ['prototype keys as enum values', {
    mortgageData: { interestType: 'constructor', acquisitionType: '__proto__', linkedProducts: [{ kind: 'constructor' }, { kind: 'toString' }, { kind: '__proto__' }] },
    personalData: { region: 'constructor', applicants: [{ maritalStatus: 'constructor', regime: 'toString' }] },
    saleData: { statusNow: 'hasOwnProperty', acquisition: 'valueOf' },
  }],
  ['wrong types everywhere', { mortgageData: 'x', personalData: [1, 2], optionalCosts: null, saleData: 5, costOverrides: [] }],
  ['huge arrays and strings', {
    mortgageData: { linkedProducts: Array.from({ length: 10_000 }, () => ({ kind: 'payroll', name: 'x'.repeat(100_000), id: 'y'.repeat(100_000) })) },
    personalData: { appliedBenefits: Array.from({ length: 10_000 }, () => 'z'.repeat(100_000)), applicants: Array.from({ length: 10_000 }, () => ({ id: 'i'.repeat(100_000) })) },
  }],
];

const parse = (json: string) => JSON.parse(json, (_k, v: unknown) => (v === null ? NaN : v)) as unknown;

describe('hostile inputs', () => {
  it.each(hostile)('%s: sanitised quickly to valid, bounded values', (_name, payload) => {
    const start = performance.now();
    const inputs = sanitizeInputs(payload);
    const results = computeResults(inputs);
    expect(performance.now() - start).toBeLessThan(2000);
    expect(results).toBeTruthy();

    const m = inputs.mortgageData;
    expect(['fixed', 'variable', 'mixed']).toContain(m.interestType);
    expect(['standard', 'rentToOwn', 'cooperative', 'selfBuild']).toContain(m.acquisitionType);
    expect(m.linkedProducts.length).toBeLessThanOrEqual(10);
    for (const p of m.linkedProducts) {
      expect(Object.hasOwn({ payroll: 1, homeInsurance: 1, lifeInsurance: 1, card: 1, pensionPlan: 1, alarm: 1, other: 1 }, p.kind)).toBe(true);
      expect(p.id.length).toBeLessThanOrEqual(40);
    }
    const p = inputs.personalData;
    expect(p.region).not.toBe('constructor');
    expect(p.appliedBenefits.length).toBeLessThanOrEqual(20);
    for (const id of p.appliedBenefits) expect(id.length).toBeLessThanOrEqual(60);
    for (const a of p.applicants) {
      expect(['single', 'married', 'partner', 'separated', 'divorced', 'widowed']).toContain(a.maritalStatus);
      expect(['community', 'separate', 'participation']).toContain(a.regime);
      expect(a.id.length).toBeLessThanOrEqual(40);
    }
    expect(['purchase', 'inheritance']).toContain(inputs.saleData.acquisition);
    expect(inputs.saleData.statusNow).not.toBe('hasOwnProperty');
  });

  it('1e999 in JSON (Infinity) never reaches the simulation', () => {
    const inputs = sanitizeInputs(parse('{"mortgageData":{"termYears":1e999,"loanAmount":-1e999}}'));
    expect(Number.isFinite(inputs.mortgageData.termYears) || Number.isNaN(inputs.mortgageData.termYears)).toBe(true);
    expect(Number.isFinite(inputs.mortgageData.loanAmount) || Number.isNaN(inputs.mortgageData.loanAmount)).toBe(true);
  });

  it('inherited properties are ignored (no prototype tricks)', () => {
    const proto = { mortgageData: { loanAmount: 123_456 } };
    const raw = Object.create(proto) as object;
    expect(sanitizeInputs(raw).mortgageData.loanAmount).toBe(defaultInputs().mortgageData.loanAmount);
  });

  it('WebMCP merge ignores __proto__ and does not pollute prototypes', () => {
    const patch = parse('{"__proto__":{"polluted":true},"mortgageData":{"__proto__":{"loanAmount":1},"constructor":{"prototype":{"polluted":true}}}}');
    const merged = mergeInputs(defaultInputs(), patch);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(Object.getPrototypeOf(merged)).toBe(Object.prototype);
    expect(merged.mortgageData.loanAmount).toBe(defaultInputs().mortgageData.loanAmount);
  });

  it('over-long link codes are refused without decoding', () => {
    const code = toBase64Url(JSON.stringify({ pad: 'x'.repeat(MAX_CODE_LENGTH) }));
    expect(decodeInputs(code)).toBeNull();
    expect(readSharedInputs(`#s=${code}`)).toBeNull();
    expect(readSharedHome(`#h=${code}`)).toBeNull();
  });

  it('broken codes do not throw', () => {
    for (const hash of ['#s=%%%', '#s=****', '#h=@@', '#h=bnVsbA', '#s=W10']) {
      expect(() => readSharedInputs(hash)).not.toThrow();
      expect(() => readSharedHome(hash)).not.toThrow();
    }
  });

  it('base64url round-trips large payloads without blowing the stack', () => {
    const text = 'ñ'.repeat(300_000);
    expect(fromBase64Url(toBase64Url(text))).toBe(text);
  });

  it('a big saved home can still be shared', () => {
    const [home] = sanitizeHomes([{ name: 'A', offers: Array.from({ length: 10 }, () => ({})) }], defaultInputs());
    expect(() => buildHomeShareUrl(home, { origin: 'https://x', pathname: '/' } as Location)).not.toThrow();
  });

  it('hostile exports are sanitised: names and ids bounded, prototype keys ignored', () => {
    const text = JSON.stringify({
      app: 'hipotekkie',
      homes: Array.from({ length: 100 }, () => ({ id: 'h'.repeat(10_000), name: 'n'.repeat(10_000), home: { region: '__proto__' }, offers: [{ id: 'o'.repeat(10_000), name: 'x' }] })),
    });
    const homes = parseBackup(text, defaultInputs())?.homes;
    expect(homes).not.toBeNull();
    for (const h of homes ?? []) {
      expect(h.id.length).toBeLessThanOrEqual(40);
      expect(h.name.length).toBeLessThanOrEqual(60);
      for (const o of h.offers) expect(o.id.length).toBeLessThanOrEqual(40);
    }
    expect(parseBackup('{"app":"hipotekkie","homes":"x"}', defaultInputs())?.homes).toEqual([]);
    expect(parseBackup('not json', defaultInputs())).toBeNull();
  });
});

describe('file size limits', () => {
  it('refuses over-long export text', async () => {
    const { MAX_EXPORT_CHARS } = await import('../src/utils/scenarios');
    expect(parseBackup(`{"app":"hipotekkie","homes":[],"pad":"${'x'.repeat(MAX_EXPORT_CHARS)}"}`, defaultInputs())).toBeNull();
  });

  it('refuses a huge PDF before loading pdf.js', async () => {
    const { readPdfText, MAX_PDF_BYTES } = await import('../src/utils/fein');
    const file = { size: MAX_PDF_BYTES + 1, arrayBuffer: () => Promise.reject(new Error('must not read')) } as unknown as File;
    await expect(readPdfText(file)).rejects.toThrow('PDF too large');
  });
});

describe('content security policy', () => {
  it('only allows our own origin and blocks plugins, base and form hijacking', async () => {
    const { CSP } = await import('../vite.config');
    expect(CSP).toContain("default-src 'self'");
    expect(CSP).toContain("script-src 'self' 'wasm-unsafe-eval'");
    expect(CSP).not.toMatch(/script-src[^;]*'unsafe-(inline|eval)'/);
    expect(CSP).toContain("object-src 'none'");
    expect(CSP).toContain("base-uri 'self'");
    expect(CSP).toContain("connect-src 'self'");
  });
});

describe('clickjacking guard', () => {
  it('only refuses frames from another site', async () => {
    const { isFramedByOtherSite } = await import('../src/utils/framing');
    const self = { location: { origin: 'https://a' } } as unknown as Window;
    expect(isFramedByOtherSite(Object.assign(self, { top: self, self }))).toBe(false);
    const sameTop = { location: { origin: 'https://a' } };
    expect(isFramedByOtherSite({ self: {}, top: sameTop, location: { origin: 'https://a' } } as unknown as Window)).toBe(false);
    const otherTop = { get location(): Location { throw new Error('SecurityError'); } };
    expect(isFramedByOtherSite({ self: {}, top: otherTop, location: { origin: 'https://a' } } as unknown as Window)).toBe(true);
  });
});
