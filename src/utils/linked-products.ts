import type { LinkedProduct, MortgageData } from '../types';
import { simulateMortgage } from './calculations';
import { productCost, withProductTotals } from './defaults';
import { round2, safe } from './math';

export interface ProductVerdict {
  id: string;
  /** Interest saved over the term thanks to this product, on top of the other active ones. */
  saved: number;
  /** Its cost over the term. */
  cost: number;
  net: number;
}

export interface LinkedProductsAnalysis {
  products: ProductVerdict[];
  /** Combination with the lowest interest + product cost. */
  best: { ids: string[]; net: number };
  /** Net gain of the active combination versus no products. */
  currentNet: number;
  /** How much more the best combination saves than the active one. */
  improvement: number;
}

/** Above this, every combination is too many simulations: products are judged one by one. */
const MAX_EXHAUSTIVE = 10;

const interestWith = (m: MortgageData, products: LinkedProduct[]) =>
  simulateMortgage(withProductTotals({ ...m, linkedProducts: products.map(p => ({ ...p, active: true })) })).totalInterest;

const costOf = (products: LinkedProduct[], years: number) => products.reduce((t, p) => t + productCost(p, years), 0);

/**
 * Whether each linked product pays for itself, and which combination to keep. Saving rate points is not
 * linear (they are capped at the rate and interest compounds), so products are judged on top of the rest.
 */
export function analyzeLinkedProducts(m: MortgageData): LinkedProductsAnalysis | null {
  const all = m.linkedProducts;
  if (all.length === 0) return null;
  const years = safe(m.termYears);
  const baseline = interestWith(m, []);
  const netOf = (set: LinkedProduct[]) => baseline - interestWith(m, set) - costOf(set, years);

  const active = all.filter(p => p.active);
  const products = all.map(p => {
    const others = active.filter(o => o.id !== p.id);
    const saved = interestWith(m, others) - interestWith(m, [...others, p]);
    const cost = productCost(p, years);
    return { id: p.id, saved: round2(saved), cost: round2(cost), net: round2(saved - cost) };
  });

  let best = { ids: [] as string[], net: 0 };
  if (all.length <= MAX_EXHAUSTIVE) {
    for (let mask = 1; mask < 1 << all.length; mask++) {
      const set = all.filter((_, i) => mask & (1 << i));
      const net = netOf(set);
      if (net > best.net + 0.005) best = { ids: set.map(p => p.id), net };
    }
  } else {
    const keep = all.filter(p => (products.find(v => v.id === p.id)?.net ?? 0) > 0);
    best = { ids: keep.map(p => p.id), net: netOf(keep) };
  }
  const currentNet = netOf(active);
  return { products, best: { ids: best.ids, net: round2(best.net) }, currentNet: round2(currentNet), improvement: round2(Math.max(0, best.net - currentNet)) };
}
