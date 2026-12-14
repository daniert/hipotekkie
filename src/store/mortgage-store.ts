import { useDeferredValue } from 'react';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { useShallow } from 'zustand/react/shallow';
import type { Applicant, CostOverrideKey, LinkedProduct, LinkedProductKind, MortgageData, OptionalCosts, PersonalData, SaleData, ShareableInputs } from '../types';
import { DEFAULT_VALUES, LIMITS } from '../utils/constants';
import { buildDemo } from '../utils/demo';
import { defaultInputs, newApplicant, newLinkedProduct, withProductTotals } from '../utils/defaults';
import { reviveNaN, sanitizeInputs } from '../utils/share';
import { computeResults, type Results } from '../utils/results';
import { isFiniteNumber, isPositive } from '../utils/math';
import {
  MAX_HOMES, MAX_OFFERS, joinInputs, newScenarioId, nextName, sameFields, sanitizeHomes, splitInputs, type SavedHome,
} from '../utils/scenarios';

interface MortgageState extends ShareableInputs {
  /** Loan / price, kept when the price changes so the loan follows it. */
  loanRatio: number;
}

/** Saved homes and offers; the live inputs are the active offer of the active home, kept in sync. */
interface ScenarioState {
  homes: SavedHome[];
  activeHomeId: string | null;
  activeOfferId: string | null;
}

interface MortgageActions {
  setMortgageData: (data: Partial<MortgageData>) => void;
  setPersonalData: (data: Partial<Omit<PersonalData, 'applicants'>>) => void;
  setOptionalCosts: (data: Partial<OptionalCosts>) => void;
  setIsNewProperty: (isNew: boolean) => void;
  setSaleData: (data: Partial<SaleData>) => void;
  setCostOverride: (key: CostOverrideKey, value: number | undefined) => void;
  /** Replaces every input with untrusted data (a shared link); invalid fields fall back to the defaults. */
  loadInputs: (raw: unknown) => void;
  /** Applies or removes a regional tax benefit from the figures. */
  toggleBenefit: (id: string, applied: boolean) => void;
  addLinkedProduct: (kind: LinkedProductKind) => void;
  updateLinkedProduct: (id: string, data: Partial<Omit<LinkedProduct, 'id'>>) => void;
  removeLinkedProduct: (id: string) => void;
  updateApplicant: (id: string, data: Partial<Omit<Applicant, 'id'>>) => void;
  addApplicant: () => void;
  removeApplicant: (id: string) => void;
  resetAll: () => void;
  /** Saves the live simulation as a new home (with it as its first offer). */
  addHome: () => void;
  duplicateHome: (id: string) => void;
  renameHome: (id: string, name: string) => void;
  deleteHome: (id: string) => void;
  selectHome: (id: string) => void;
  /** New offer for the active home, copying the active offer. */
  addOffer: () => void;
  renameOffer: (id: string, name: string) => void;
  deleteOffer: (id: string) => void;
  selectOffer: (id: string) => void;
  /** Adds homes from untrusted data (an imported file or a shared link). */
  importHomes: (raw: unknown) => number;
  /** Adds the offers of a backup to the active home (up to its limit); returns how many. */
  importOffers: (homes: SavedHome[]) => number;
  /** Replaces every input and saved home with a full backup (already sanitised). */
  restoreAll: (shared: ShareableInputs, homes: SavedHome[]) => void;
  /** Writes the live inputs into the active home and offer (called after every change). */
  syncActive: () => void;
  /** Swaps in an example simulation, keeping the user's own data aside (and out of storage) until `exitDemo`. */
  startDemo: () => void;
  exitDemo: () => void;
}

/** The user's own data while the demo is on. */
type Backup = MortgageState & ScenarioState;
interface DemoState {
  demoBackup: Backup | null;
}

export type MortgageStore = MortgageState & ScenarioState & DemoState & MortgageActions;

const ratioOf = ({ propertyPrice, loanAmount }: MortgageData, fallback = 0) =>
  isPositive(propertyPrice) && isPositive(loanAmount) ? loanAmount / propertyPrice : fallback;

const stateFrom = (inputs: ShareableInputs): MortgageState => ({ ...inputs, loanRatio: ratioOf(inputs.mortgageData) });

/** Fields of a save read before sanitising (any of them may be missing or of the wrong type). */
type PersistedExtras = { euriborDefault?: unknown; loanRatio?: unknown; mortgageData?: { euribor?: unknown }; homes?: unknown; activeHomeId?: unknown; activeOfferId?: unknown };

/** Default Euribor of saves made before `euriborDefault` was stored. */
const LEGACY_EURIBOR_DEFAULT = 2.2;

export const useMortgageStore = create<MortgageStore>()(
  persist(
    (set, get) => ({
      ...stateFrom(defaultInputs()),
      homes: [],
      activeHomeId: null,
      activeOfferId: null,
      demoBackup: null,

      startDemo: () => {
        const s = get();
        if (s.demoBackup) return;
        const demo = buildDemo();
        const { loanRatio, homes, activeHomeId, activeOfferId } = s;
        set({
          ...stateFrom(demo.inputs),
          homes: demo.homes,
          activeHomeId: demo.activeHomeId,
          activeOfferId: demo.activeOfferId,
          demoBackup: { ...selectInputs(s), loanRatio, homes, activeHomeId, activeOfferId },
        });
      },
      exitDemo: () => {
        const backup = get().demoBackup;
        if (!backup) return;
        const { loanRatio, homes, activeHomeId, activeOfferId, ...inputs } = backup;
        set({ ...inputs, loanRatio, homes, activeHomeId, activeOfferId, demoBackup: null });
      },

      addHome: () => {
        const { homes } = get();
        if (homes.length >= MAX_HOMES) return;
        const { home, offer } = splitInputs(selectInputs(get()));
        const offerId = newScenarioId('o');
        const id = newScenarioId('h');
        set({
          homes: [...homes, { id, name: nextName('Vivienda', homes.map(h => h.name)), home, offers: [{ id: offerId, name: 'Oferta 1', offer }] }],
          activeHomeId: id,
          activeOfferId: offerId,
        });
      },
      duplicateHome: id => {
        const { homes } = get();
        const source = homes.find(h => h.id === id);
        if (!source || homes.length >= MAX_HOMES) return;
        const copy = { ...source, id: newScenarioId('h'), name: `${source.name} (copia)`, offers: source.offers.map(o => ({ ...o, id: newScenarioId('o') })) };
        set({ homes: [...homes, copy] });
        get().selectHome(copy.id);
      },
      renameHome: (id, name) => set({ homes: get().homes.map(h => (h.id === id ? { ...h, name: name.slice(0, 60) } : h)) }),
      deleteHome: id => {
        const homes = get().homes.filter(h => h.id !== id);
        set({ homes });
        if (get().activeHomeId === id) {
          const next = homes[0];
          if (next) get().selectHome(next.id);
          else set({ activeHomeId: null, activeOfferId: null });
        }
      },
      selectHome: id => {
        const home = get().homes.find(h => h.id === id);
        const offer = home?.offers[0];
        if (!home || !offer) return;
        set({ ...stateFrom(joinInputs(selectInputs(get()), home.home, offer.offer)), activeHomeId: id, activeOfferId: offer.id });
      },
      addOffer: () => {
        const { homes, activeHomeId } = get();
        const home = homes.find(h => h.id === activeHomeId);
        if (!home || home.offers.length >= MAX_OFFERS) return;
        const { offer } = splitInputs(selectInputs(get()));
        const id = newScenarioId('o');
        const name = nextName('Oferta', home.offers.map(o => o.name));
        set({ homes: homes.map(h => (h.id === home.id ? { ...h, offers: [...h.offers, { id, name, offer }] } : h)), activeOfferId: id });
      },
      renameOffer: (id, name) =>
        set({ homes: get().homes.map(h => ({ ...h, offers: h.offers.map(o => (o.id === id ? { ...o, name: name.slice(0, 60) } : o)) })) }),
      deleteOffer: id => {
        const { homes, activeHomeId, activeOfferId } = get();
        const home = homes.find(h => h.id === activeHomeId);
        if (!home || home.offers.length <= 1) return;
        const offers = home.offers.filter(o => o.id !== id);
        set({ homes: homes.map(h => (h.id === home.id ? { ...h, offers } : h)) });
        if (activeOfferId === id && offers[0]) get().selectOffer(offers[0].id);
      },
      selectOffer: id => {
        const home = get().homes.find(h => h.id === get().activeHomeId);
        const offer = home?.offers.find(o => o.id === id);
        if (!home || !offer) return;
        set({ ...stateFrom(joinInputs(selectInputs(get()), home.home, offer.offer)), activeOfferId: id });
      },
      importHomes: raw => {
        const { homes } = get();
        const imported = sanitizeHomes(raw, selectInputs(get()))
          .slice(0, MAX_HOMES - homes.length)
          // Fresh ids: an imported file may repeat ids already saved.
          .map(h => ({ ...h, id: newScenarioId('h'), offers: h.offers.map(o => ({ ...o, id: newScenarioId('o') })) }));
        if (imported.length === 0) return 0;
        set({ homes: [...homes, ...imported] });
        const first = imported[0];
        if (first) get().selectHome(first.id);
        return imported.length;
      },
      importOffers: source => {
        const { homes, activeHomeId } = get();
        const home = homes.find(h => h.id === activeHomeId);
        if (!home) return 0;
        const offers = source.flatMap(h => h.offers).slice(0, MAX_OFFERS - home.offers.length)
          .map(o => ({ ...o, id: newScenarioId('o'), name: home.offers.some(x => x.name === o.name) ? `${o.name} (copia)`.slice(0, 60) : o.name }));
        const first = offers[0];
        if (!first) return 0;
        set({ homes: homes.map(h => (h.id === home.id ? { ...h, offers: [...h.offers, ...offers] } : h)) });
        get().selectOffer(first.id);
        return offers.length;
      },
      restoreAll: (shared, homes) => {
        set({ ...stateFrom(shared), homes, activeHomeId: null, activeOfferId: null });
        const first = homes[0];
        if (first) get().selectHome(first.id);
      },
      syncActive: () => {
        const { homes, activeHomeId, activeOfferId } = get();
        const home = homes.find(h => h.id === activeHomeId);
        const current = home?.offers.find(o => o.id === activeOfferId);
        if (!home || !current) return;
        const { home: homeFields, offer } = splitInputs(selectInputs(get()));
        if (sameFields(homeFields, home.home) && sameFields(offer, current.offer)) return;
        set({
          homes: homes.map(h =>
            h.id === home.id ? { ...h, home: homeFields, offers: h.offers.map(o => (o.id === current.id ? { ...o, offer } : o)) } : h,
          ),
        });
      },

      setMortgageData: data => {
        const next = { ...get().mortgageData, ...data };
        let { loanRatio } = get();
        if ('loanAmount' in data) {
          loanRatio = ratioOf(next, loanRatio);
        } else if ('propertyPrice' in data && isPositive(next.propertyPrice) && loanRatio > 0) {
          // The loan follows the price, keeping the same financing percentage.
          next.loanAmount = Math.round(next.propertyPrice * loanRatio);
        }
        // Product costs are spread over the term: recompute them when it changes.
        set({ mortgageData: 'termYears' in data ? withProductTotals(next) : next, loanRatio });
      },

      setPersonalData: data => set({ personalData: { ...get().personalData, ...data } }),
      setOptionalCosts: data => set({ optionalCosts: { ...get().optionalCosts, ...data } }),
      setIsNewProperty: isNewProperty => set({ isNewProperty }),
      setSaleData: data => set({ saleData: { ...get().saleData, ...data } }),

      setCostOverride: (key, value) => {
        const costOverrides = { ...get().costOverrides };
        if (isFiniteNumber(value)) costOverrides[key] = value;
        else delete costOverrides[key];
        set({ costOverrides });
      },

      toggleBenefit: (id, applied) => {
        const { personalData } = get();
        const others = personalData.appliedBenefits.filter(b => b !== id);
        set({ personalData: { ...personalData, appliedBenefits: applied ? [...others, id] : others } });
      },

      addLinkedProduct: kind => {
        const { mortgageData: m } = get();
        if (m.linkedProducts.length >= LIMITS.MAX_LINKED_PRODUCTS) return;
        set({ mortgageData: withProductTotals({ ...m, linkedProducts: [...m.linkedProducts, newLinkedProduct(kind)] }) });
      },
      updateLinkedProduct: (id, data) => {
        const { mortgageData: m } = get();
        set({ mortgageData: withProductTotals({ ...m, linkedProducts: m.linkedProducts.map(p => (p.id === id ? { ...p, ...data } : p)) }) });
      },
      removeLinkedProduct: id => {
        const { mortgageData: m } = get();
        set({ mortgageData: withProductTotals({ ...m, linkedProducts: m.linkedProducts.filter(p => p.id !== id) }) });
      },

      loadInputs: raw => set(stateFrom(sanitizeInputs(raw))),

      updateApplicant: (id, data) => {
        const { personalData } = get();
        set({ personalData: { ...personalData, applicants: personalData.applicants.map(a => (a.id === id ? { ...a, ...data } : a)) } });
      },

      addApplicant: () => {
        const { personalData } = get();
        if (personalData.applicants.length >= LIMITS.MAX_APPLICANTS) return;
        set({ personalData: { ...personalData, applicants: [...personalData.applicants, newApplicant()] } });
      },

      removeApplicant: id => {
        const { personalData } = get();
        if (personalData.applicants.length <= 1) return;
        set({ personalData: { ...personalData, applicants: personalData.applicants.filter(a => a.id !== id) } });
      },

      // Back to the example; saved homes stay, but the screen no longer edits any of them.
      // During the demo it just leaves it.
      resetAll: () => {
        if (get().demoBackup) return get().exitDemo();
        set({ ...stateFrom(defaultInputs()), activeHomeId: null, activeOfferId: null });
      },
    }),
    {
      name: 'hipotekkie-v1',
      // While the demo is on, what gets saved is the user's own data, never the example.
      partialize: (state): MortgageState & ScenarioState & { euriborDefault: number } => {
        const s: Backup = state.demoBackup ?? state;
        return {
          ...selectInputs(s),
          loanRatio: s.loanRatio,
          homes: s.homes,
          activeHomeId: s.activeHomeId,
          activeOfferId: s.activeOfferId,
          // Default Euribor when saved: lets us refresh it if the user never changed it.
          euriborDefault: DEFAULT_VALUES.EURIBOR_12M,
        };
      },
      // Saved data goes through the same sanitiser as shared links (old field names, NaN, bad values).
      merge: (persisted, current) => {
        const saved: unknown = JSON.parse(JSON.stringify(persisted ?? {}), reviveNaN);
        if (!saved || typeof saved !== 'object') return current;
        const { euriborDefault, loanRatio, mortgageData, homes: rawHomes, activeHomeId, activeOfferId } = saved as PersistedExtras;
        const inputs = sanitizeInputs(saved);
        const savedDefault = isFiniteNumber(euriborDefault) ? euriborDefault : LEGACY_EURIBOR_DEFAULT;
        if (mortgageData?.euribor === savedDefault) inputs.mortgageData.euribor = DEFAULT_VALUES.EURIBOR_12M;
        const homes = sanitizeHomes(rawHomes, inputs);
        const home = homes.find(h => h.id === activeHomeId);
        const offer = home?.offers.find(o => o.id === activeOfferId);
        return {
            ...current,
            ...inputs,
            homes,
            activeHomeId: home && offer ? home.id : null,
            activeOfferId: home && offer ? offer.id : null,
            loanRatio: isFiniteNumber(loanRatio) && loanRatio > 0 ? loanRatio : ratioOf(inputs.mortgageData),
        };
      },
    }
  )
);

/** The six input objects (stable references while unchanged). */
export const selectInputs = (s: ShareableInputs): ShareableInputs => ({
  mortgageData: s.mortgageData,
  personalData: s.personalData,
  optionalCosts: s.optionalCosts,
  isNewProperty: s.isNewProperty,
  costOverrides: s.costOverrides,
  saleData: s.saleData,
});

// Single-entry cache keyed on the input references: every consumer shares one computation.
let cached: { inputs: ShareableInputs; results: Results } | null = null;
const sameInputs = (a: ShareableInputs, b: ShareableInputs) =>
  (Object.keys(a) as (keyof ShareableInputs)[]).every(key => a[key] === b[key]);

/** Derived results for some inputs, memoised. Use it outside React (e.g. with getState()). */
export function selectResults(s: ShareableInputs): Results {
  if (!cached || !sameInputs(cached.inputs, s)) cached = { inputs: selectInputs(s), results: computeResults(s) };
  return cached.results;
}

/**
 * Results for the current inputs. Deferred: typing stays responsive and the heavy
 * recalculation renders at lower priority.
 */
export function useResults(): Results {
  const inputs = useDeferredValue(useMortgageStore(useShallow(selectInputs)));
  return selectResults(inputs);
}

// Every edit of the live simulation is saved into the active home and offer.
useMortgageStore.subscribe(state => {
  if (state.activeOfferId) state.syncActive();
});
