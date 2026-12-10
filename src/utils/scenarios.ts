import type { MortgageData, ShareableInputs } from '../types';
import { computeResults } from './results';
import { MAX_CODE_LENGTH, cleanId, fromBase64Url, reviveNaN, sanitizeInputs, toBase64Url } from './share';

/**
 * Saved homes, each with several mortgage offers to compare. A home holds what belongs to the property
 * (price, taxes, location, extra costs); an offer holds the loan conditions. Personal data and the sale
 * are the same for every home.
 */
export const HOME_MORTGAGE_KEYS = ['propertyPrice', 'isSecondHome', 'isProtectedHousing', 'acquisitionType', 'rentCredit'] as const;
type HomeMortgageKey = (typeof HOME_MORTGAGE_KEYS)[number];

export type OfferFields = Omit<MortgageData, HomeMortgageKey>;

export interface HomeFields {
  mortgage: Pick<MortgageData, HomeMortgageKey>;
  isNewProperty: boolean;
  optionalCosts: ShareableInputs['optionalCosts'];
  costOverrides: ShareableInputs['costOverrides'];
  region: ShareableInputs['personalData']['region'];
}

export interface SavedOffer {
  id: string;
  name: string;
  offer: OfferFields;
}

export interface SavedHome {
  id: string;
  name: string;
  home: HomeFields;
  offers: SavedOffer[];
}

export const MAX_HOMES = 20;
export const MAX_OFFERS = 10;

let seq = 0;
export const newScenarioId = (prefix: string) => `${prefix}${Date.now().toString(36)}-${seq++}`;

export function splitInputs(inputs: ShareableInputs): { home: HomeFields; offer: OfferFields } {
  const { propertyPrice, isSecondHome, isProtectedHousing, acquisitionType, rentCredit, ...offer } = inputs.mortgageData;
  return {
    home: {
      mortgage: { propertyPrice, isSecondHome, isProtectedHousing, acquisitionType, rentCredit },
      isNewProperty: inputs.isNewProperty,
      optionalCosts: inputs.optionalCosts,
      costOverrides: inputs.costOverrides,
      region: inputs.personalData.region,
    },
    offer,
  };
}

/** Live inputs for a home and one of its offers, keeping the shared personal data and sale. */
export function joinInputs(shared: ShareableInputs, home: HomeFields, offer: OfferFields): ShareableInputs {
  return {
    ...shared,
    mortgageData: { ...offer, ...home.mortgage },
    isNewProperty: home.isNewProperty,
    optionalCosts: home.optionalCosts,
    costOverrides: home.costOverrides,
    personalData: { ...shared.personalData, region: home.region },
  };
}

export const sameFields = (a: object, b: object) => JSON.stringify(a) === JSON.stringify(b);

/** Default names: "Vivienda 2", "Oferta 3"... */
export function nextName(base: string, names: string[]): string {
  for (let i = names.length + 1; ; i++) if (!names.includes(`${base} ${i}`)) return `${base} ${i}`;
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const cleanName = (v: unknown, fallback: string) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, 60) : fallback);

/**
 * Homes from untrusted data (a save, an imported file, a shared link): every home and offer goes through the
 * same sanitiser as a shared simulation.
 */
export function sanitizeHomes(raw: unknown, shared: ShareableInputs): SavedHome[] {
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, MAX_HOMES).filter(isObject).map((h, hi) => {
    const home = isObject(h.home) ? h.home : {};
    const offers = (Array.isArray(h.offers) ? h.offers : []).slice(0, MAX_OFFERS).filter(isObject);
    const rawOffers = offers.length > 0 ? offers : [{}];
    const parsed = rawOffers.map((o, oi) => {
      const offer = isObject(o.offer) ? o.offer : {};
      const inputs = sanitizeInputs({
        ...shared,
        mortgageData: { ...offer, ...(isObject(home.mortgage) ? home.mortgage : {}) },
        isNewProperty: home.isNewProperty,
        optionalCosts: home.optionalCosts,
        costOverrides: home.costOverrides,
        personalData: { ...shared.personalData, region: home.region },
      });
      return { id: cleanId(o.id, () => newScenarioId('o')), name: cleanName(o.name, `Oferta ${oi + 1}`), ...splitInputs(inputs) };
    });
    const first = parsed[0] as (typeof parsed)[number];
    return {
      id: cleanId(h.id, () => newScenarioId('h')),
      name: cleanName(h.name, `Vivienda ${hi + 1}`),
      home: first.home,
      offers: parsed.map(({ id, name, offer }) => ({ id, name, offer })),
    };
  });
}

export interface OfferComparison {
  id: string;
  name: string;
  valid: boolean;
  monthlyPayment: number;
  apr: number;
  totalInterest: number;
  /** Linked products over the whole term. */
  linkedCost: number;
  openingCommission: number;
  cashNeeded: number;
  totalCost: number;
}

export type ComparisonMetric = Exclude<keyof OfferComparison, 'id' | 'name' | 'valid'>;
export const COMPARISON_METRICS: ComparisonMetric[] = ['monthlyPayment', 'apr', 'totalInterest', 'linkedCost', 'openingCommission', 'cashNeeded', 'totalCost'];

/** Every offer of a home, side by side, with the best (lowest) value of each metric. */
export function compareOffers(shared: ShareableInputs, home: SavedHome): { rows: OfferComparison[]; best: Partial<Record<ComparisonMetric, string>> } {
  const rows = home.offers.map(({ id, name, offer }): OfferComparison => {
    const { result } = computeResults(joinInputs(shared, home.home, offer));
    const term = offer.termYears;
    return {
      id,
      name,
      valid: result !== null,
      monthlyPayment: result?.monthlyPayment ?? NaN,
      apr: result?.realApr ?? NaN,
      totalInterest: result?.totalInterest ?? NaN,
      linkedCost: result ? result.bonusAnnualCost * term : NaN,
      openingCommission: result?.openingCommissionCost ?? NaN,
      cashNeeded: result?.cashNeeded ?? NaN,
      totalCost: result?.totalOperationCost ?? NaN,
    };
  });
  const best: Partial<Record<ComparisonMetric, string>> = {};
  const valid = rows.filter(r => r.valid);
  if (valid.length > 1) {
    for (const metric of COMPARISON_METRICS) {
      const values = valid.map(r => r[metric]);
      if (new Set(values).size === 1) continue; // all equal: nothing to highlight
      best[metric] = valid.reduce((a, b) => (b[metric] < a[metric] ? b : a)).id;
    }
  }
  return { rows, best };
}

/**
 * Backup files: a copy of the data you entered, to restore later. Three scopes:
 * - `all`: personal data, sale and every home (restoring replaces everything);
 * - `home`: one home with its offers (restoring adds it);
 * - `offer`: one offer, wrapped in its home (restoring adds it to the active home).
 * Files from version 1 hold only homes and restore as `home`.
 */
export const EXPORT_VERSION = 2;
export type BackupScope = 'all' | 'home' | 'offer';

export interface Backup {
  scope: BackupScope;
  /** Personal data and sale, only in an `all` backup. */
  shared: ShareableInputs | null;
  homes: SavedHome[];
}

export const exportBackup = (scope: BackupScope, homes: SavedHome[], shared?: ShareableInputs) =>
  JSON.stringify({ app: 'hipotekkie', version: EXPORT_VERSION, scope, ...(scope === 'all' ? { shared } : {}), homes }, null, 2);

/** Bigger backup files are refused: a full backup (all homes and offers) is far smaller. */
export const MAX_EXPORT_CHARS = 5_000_000;

/** A backup from untrusted text, or null if it isn't one. */
export function parseBackup(text: string, current: ShareableInputs): Backup | null {
  if (text.length > MAX_EXPORT_CHARS) return null;
  try {
    const data: unknown = JSON.parse(text, (_k, v: unknown) => (v === null ? NaN : v));
    if (!isObject(data) || data.app !== 'hipotekkie') return null;
    const scope: BackupScope = data.scope === 'all' || data.scope === 'offer' ? data.scope : 'home';
    const shared = scope === 'all' ? sanitizeInputs(data.shared) : null;
    return { scope, shared, homes: sanitizeHomes(data.homes, shared ?? current) };
  } catch {
    return null;
  }
}

/** File name for a backup: scope, name and date, e.g. `hipotekkie-vivienda-piso-centro-2026-12-10.json`. */
export function backupFileName(scope: BackupScope, name = '', date = new Date()): string {
  const slug = name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
  const label = { all: 'copia-completa', home: 'vivienda', offer: 'oferta' }[scope];
  return ['hipotekkie', label, slug, date.toISOString().slice(0, 10)].filter(Boolean).join('-') + '.json';
}

const HOME_PARAM = 'h';

/** Link that opens a home with all its offers. Data in the #fragment: it never reaches a server. */
export function buildHomeShareUrl(home: SavedHome, location: Location = window.location): string {
  return `${location.origin}${location.pathname}#${HOME_PARAM}=${toBase64Url(JSON.stringify(home))}`;
}

/** A shared home from the URL fragment, still untrusted (pass it to importHomes), or null. */
export function readSharedHome(hash: string = window.location.hash): unknown {
  const code = new URLSearchParams(hash.replace(/^#/, '')).get(HOME_PARAM);
  if (!code || code.length > MAX_CODE_LENGTH) return null;
  try {
    return JSON.parse(fromBase64Url(code), reviveNaN) as unknown;
  } catch {
    return null;
  }
}
