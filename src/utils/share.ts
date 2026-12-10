import type { CostOverrides, LinkedProduct, MortgageData, ShareableInputs } from '../types';
import { COST_OVERRIDE_KEYS, INTEREST_TYPES, LIMITS, LINKED_PRODUCT_PRESETS } from './constants';
import { defaultInputs, newApplicant, newLinkedProduct, withProductTotals } from './defaults';
import { isRegionId } from '../data/regional-data';
import { isFiniteNumber } from './math';
import { MARITAL_STATUS_LABELS, REGIME_LABELS } from './legal';

const PARAM = 's';
/** Longest #fragment code accepted: far above any real simulation, low enough to keep decoding cheap. */
export const MAX_CODE_LENGTH = 200_000;
/** Longest id kept from untrusted data. */
export const MAX_ID_LENGTH = 40;

export const toBase64Url = (text: string) => {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  // In chunks: spreading a big array into fromCharCode overflows the call stack.
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
export const fromBase64Url = (code: string) =>
  new TextDecoder().decode(Uint8Array.from(atob(code.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)));

/** `in` also matches inherited keys ("constructor", "toString"...): untrusted keys must be own keys. */
export const isKeyOf = <T extends object>(obj: T, key: unknown): key is keyof T => typeof key === 'string' && Object.hasOwn(obj, key);
/** Untrusted id: kept if it is a short string, otherwise a fresh one. */
export const cleanId = (value: unknown, fresh: () => string) =>
  typeof value === 'string' && value.length > 0 && value.length <= MAX_ID_LENGTH ? value : fresh();

/** JSON can't hold NaN (empty fields): it is saved as null and turned back into NaN here. */
export const reviveNaN = (_key: string, value: unknown) => (value === null ? NaN : value);

type Json = Record<string, unknown>;
const isObject = (value: unknown): value is Json => typeof value === 'object' && value !== null && !Array.isArray(value);
/** Own property only: an object built with a crafted prototype must not smuggle values in. */
const own = (obj: Json, key: string): unknown => (Object.hasOwn(obj, key) ? obj[key] : undefined);

/** Keeps only the known fields with the expected type; numbers are clamped to sane amounts. */
function pick<T extends object>(defaults: T, data: unknown): T {
  const out = { ...defaults };
  if (!isObject(data)) return out;
  for (const key of Object.keys(defaults) as (keyof T & string)[]) {
    if (!Object.hasOwn(data, key)) continue;
    const value = data[key];
    if (typeof value !== typeof defaults[key] || typeof value === 'object') continue;
    // ±Infinity (1e999 in JSON) becomes an empty field; finite numbers are clamped.
    const clean = typeof value === 'number'
      ? (isFiniteNumber(value) ? Math.max(-LIMITS.MAX_AMOUNT, Math.min(LIMITS.MAX_AMOUNT, value)) : NaN)
      : typeof value === 'string' ? value.slice(0, 200) : value;
    out[key] = clean as T[keyof T & string];
  }
  return out;
}

const isProductKind = (v: unknown): v is LinkedProduct['kind'] => isKeyOf(LINKED_PRODUCT_PRESETS, v);

/**
 * Linked products from untrusted data. Links and saves from before the inventory only had the two totals:
 * they become a single product, so the simulation doesn't change.
 */
function sanitizeProducts(raw: Json, legacy: MortgageData): LinkedProduct[] {
  if (Array.isArray(raw.linkedProducts)) {
    return raw.linkedProducts.slice(0, LIMITS.MAX_LINKED_PRODUCTS).filter(isObject).map(p => {
      const kind = isProductKind(p.kind) ? p.kind : 'other';
      const product = pick(newLinkedProduct(kind), p);
      return {
        ...product,
        kind,
        id: cleanId(product.id, () => newLinkedProduct(kind).id),
        name: product.name.slice(0, 80),
        rateReduction: Math.max(0, Math.min(5, product.rateReduction)),
        annualCost: Math.max(0, product.annualCost),
        currentCost: Math.max(0, product.currentCost),
        upfrontCost: Math.max(0, product.upfrontCost),
        years: Math.max(0, Math.min(LIMITS.MAX_TERM_YEARS, Math.round(product.years))),
      };
    });
  }
  if (legacy.bonusRateReduction > 0 || legacy.bonusAnnualCost > 0) {
    return [newLinkedProduct('other', { name: 'Productos vinculados', rateReduction: Math.max(0, legacy.bonusRateReduction), annualCost: Math.max(0, legacy.bonusAnnualCost) })];
  }
  return [];
}

/**
 * Turns untrusted data (a shared link, an old save) into valid inputs: unknown keys are dropped,
 * wrong types fall back to the defaults, and old field names are migrated.
 */
export function sanitizeInputs(raw: unknown): ShareableInputs {
  const base = defaultInputs();
  const data = isObject(raw) ? raw : {};

  const rawMortgage = isObject(own(data, 'mortgageData')) ? (data.mortgageData as Json) : {};
  const picked = pick(base.mortgageData, rawMortgage);
  const mortgageData = withProductTotals({ ...picked, linkedProducts: sanitizeProducts(rawMortgage, picked) });
  if (!(['standard', 'rentToOwn', 'cooperative', 'selfBuild'] as string[]).includes(mortgageData.acquisitionType)) mortgageData.acquisitionType = 'standard';
  if (!INTEREST_TYPES.includes(mortgageData.interestType)) mortgageData.interestType = base.mortgageData.interestType;

  const rawPersonal = isObject(own(data, 'personalData')) ? (data.personalData as Json) : {};
  // Saves and links from before the rename used `monthlyExpenses`.
  const personalData = pick(base.personalData, { monthlyDebts: rawPersonal.monthlyExpenses, ...rawPersonal });
  if (!isRegionId(personalData.region)) personalData.region = base.personalData.region;
  personalData.appliedBenefits = Array.isArray(rawPersonal.appliedBenefits)
    ? rawPersonal.appliedBenefits.slice(0, 20).filter((id): id is string => typeof id === 'string' && id.length <= 60)
    : [];
  const applicants = Array.isArray(rawPersonal.applicants) ? rawPersonal.applicants.slice(0, LIMITS.MAX_APPLICANTS) : [];
  personalData.applicants = applicants.length > 0
    ? applicants.map(a => {
        const applicant = pick(newApplicant(), a);
        if (!isKeyOf(MARITAL_STATUS_LABELS, applicant.maritalStatus)) applicant.maritalStatus = 'single';
        if (!isKeyOf(REGIME_LABELS, applicant.regime)) applicant.regime = 'community';
        applicant.children = Math.max(0, Math.min(20, Math.round(applicant.children)));
        applicant.disability = Math.max(0, Math.min(100, applicant.disability));
        return { ...applicant, id: cleanId(applicant.id, () => newApplicant().id) };
      })
    : base.personalData.applicants;

  const rawOverrides = isObject(own(data, 'costOverrides')) ? (data.costOverrides as Json) : {};
  const costOverrides: CostOverrides = {};
  for (const key of COST_OVERRIDE_KEYS) {
    const value = own(rawOverrides, key);
    if (isFiniteNumber(value) && value >= 0 && value <= LIMITS.MAX_AMOUNT) costOverrides[key] = value;
  }

  return {
    mortgageData,
    personalData,
    optionalCosts: pick(base.optionalCosts, own(data, 'optionalCosts')),
    isNewProperty: own(data, 'isNewProperty') === true,
    costOverrides,
    saleData: sanitizeSale(pick(base.saleData, own(data, 'saleData'))),
  };
}

function sanitizeSale(s: ShareableInputs['saleData']): ShareableInputs['saleData'] {
  const d = defaultInputs().saleData;
  if (!['purchase', 'inheritance'].includes(s.acquisition)) s.acquisition = d.acquisition;
  if (!['single', 'community', 'separate'].includes(s.statusAtPurchase)) s.statusAtPurchase = d.statusAtPurchase;
  if (!isKeyOf(MARITAL_STATUS_LABELS, s.statusNow)) s.statusNow = d.statusNow;
  s.coOwners = Math.max(1, Math.min(50, Math.round(s.coOwners)));
  s.ownershipShare = Math.max(0, Math.min(100, s.ownershipShare));
  return s;
}

export function encodeInputs(inputs: ShareableInputs): string {
  return toBase64Url(JSON.stringify(inputs));
}

/** Raw decoded object (still untrusted: pass it through sanitizeInputs), or null if the code is broken. */
export function decodeInputs(code: string): Json | null {
  if (code.length > MAX_CODE_LENGTH) return null;
  try {
    const data: unknown = JSON.parse(fromBase64Url(code), reviveNaN);
    return isObject(data) ? data : null;
  } catch {
    return null;
  }
}

/** Link to this simulation. The data goes in the #fragment, which browsers never send to any server. */
export function buildShareUrl(inputs: ShareableInputs, location: Location = window.location): string {
  return `${location.origin}${location.pathname}#${PARAM}=${encodeInputs(inputs)}`;
}

/** Reads a shared simulation from the URL fragment, if any (untrusted: see sanitizeInputs). */
export function readSharedInputs(hash: string = window.location.hash): Json | null {
  const code = new URLSearchParams(hash.replace(/^#/, '')).get(PARAM);
  return code ? decodeInputs(code) : null;
}
