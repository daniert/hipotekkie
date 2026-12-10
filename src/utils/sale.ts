import type { CalculationResult, RegionId, SaleData, SaleResult, TaxBracket } from '../types';
import { LIMITS, VAT_RATE } from './constants';
import { bisect, round2, safe } from './math';

/** IRPF savings-base brackets (2025 onwards). */
export const SAVINGS_TAX_BRACKETS: TaxBracket[] = [
  { upTo: 6000, rate: 19 },
  { upTo: 50000, rate: 21 },
  { upTo: 200000, rate: 23 },
  { upTo: 300000, rate: 27 },
  { rate: 30 },
];

/** Typical cost of cancelling the old mortgage in the registry (notary + registry + agency). */
const MORTGAGE_CANCELLATION_COST = 600;
/** Energy certificate, mandatory to sell. */
const ENERGY_CERTIFICATE_COST = 150;

export function calculateSavingsTax(gain: number): number {
  let tax = 0;
  let from = 0;
  for (const { upTo, rate } of SAVINGS_TAX_BRACKETS) {
    const to = upTo ?? Infinity;
    if (gain <= from) break;
    tax += ((Math.min(gain, to) - from) * rate) / 100;
    from = to;
  }
  return tax;
}

/**
 * Maximum plusvalía coefficients by full years held (index 0 = under a year, 20 = 20 or more), art. 107.4 TRLRHL.
 * Updated by royal decree-law; town halls may set lower ones. Indexed by the date they apply from.
 */
export const PLUSVALIA_COEFFICIENTS: { from: string; values: number[]; source: string; unverified?: boolean }[] = [
  {
    from: '2024-01-01',
    values: [0.15, 0.15, 0.14, 0.14, 0.16, 0.18, 0.19, 0.2, 0.19, 0.15, 0.12, 0.1, 0.09, 0.09, 0.09, 0.09, 0.1, 0.13, 0.17, 0.23, 0.4],
    source: 'Ley 31/2022 de PGE 2023, art. 72',
  },
  {
    from: '2026-12-01',
    values: [0.17, 0.16, 0.16, 0.17, 0.17, 0.19, 0.21, 0.23, 0.24, 0.25, 0.22, 0.18, 0.14, 0.12, 0.11, 0.11, 0.11, 0.11, 0.13, 0.2, 0.3],
    source: 'Real Decreto-ley 29/2026',
    // Taken from a secondary source; confirm against the BOE before removing this flag.
    unverified: true,
  },
];

export const plusvaliaCoefficients = (date = new Date().toISOString().slice(0, 10)) => {
  const [oldest] = PLUSVALIA_COEFFICIENTS as [(typeof PLUSVALIA_COEFFICIENTS)[number]];
  return [...PLUSVALIA_COEFFICIENTS].reverse().find(t => t.from <= date) ?? oldest;
};

/** Maximum municipal rate (art. 108 TRLRHL). */
export const MAX_PLUSVALIA_RATE = 30;

/**
 * Plusvalía municipal (IIVTNU) since RDL 26/2021: the objective base (cadastral land value × coefficient) or the real one
 * (gain × land share), whichever is lower; no gain, no tax.
 */
export function calculatePlusvalia(sale: SaleData, saleYear: number, date?: string) {
  const years = Math.max(0, Math.min(20, saleYear - safe(sale.acquisitionYear)));
  const landShare = Math.max(0, Math.min(100, safe(sale.landSharePercent))) / 100;
  const rate = Math.max(0, Math.min(MAX_PLUSVALIA_RATE, safe(sale.plusvaliaRate))) / 100;
  const gain = safe(sale.salePrice) - safe(sale.originalPrice);
  if (gain <= 0) return { objective: 0, real: 0, method: 'none' as const, years };
  const objective = safe(sale.cadastralValue) * landShare * (plusvaliaCoefficients(date).values[years] ?? 0) * rate;
  const real = gain * landShare * rate;
  return { objective: round2(objective), real: round2(real), method: real < objective ? ('real' as const) : ('objective' as const), years };
}

/**
 * Share of the gain freed by the reduction coefficients for homes bought before 1995 (DT 9ª LIRPF):
 * 11,11 % per year held up to 1996 beyond the second, only on the gain generated up to 20-1-2006, and only on
 * the first 400.000 € of sale value (a lifetime limit, assumed unused).
 */
export function abatementRatio(sale: SaleData, saleYear: number): number {
  const year = safe(sale.acquisitionYear);
  if (sale.acquisition !== 'purchase' || !(year > 1900 && year <= 1994) || saleYear <= year) return 0;
  const reduction = Math.min(1, Math.max(0, 1996 - year - 2) * 0.1111);
  const generatedBefore2006 = Math.min(1, (2006.05 - year) / (saleYear - year));
  const withinLimit = Math.min(1, 400000 / Math.max(1, safe(sale.salePrice)));
  return reduction * generatedBefore2006 * withinLimit;
}

const FORAL: RegionId[] = ['pais-vasco', 'navarra'];

/** Who pays IRPF on the gain and on what share. Community property is split between both spouses. */
function owners(sale: SaleData): { label: string; share: number }[] {
  const mine = Math.max(0, Math.min(100, safe(sale.ownershipShare))) / 100;
  const list = sale.acquisition === 'purchase' && sale.statusAtPurchase === 'community'
    ? [{ label: 'Tú', share: mine / 2 }, { label: sale.statusNow === 'married' || sale.statusNow === 'separated' ? 'Tu cónyuge' : 'Tu ex (o sus herederos)', share: mine / 2 }]
    : [{ label: 'Tú', share: mine }];
  const others = Math.max(0, Math.round(safe(sale.coOwners)) - 1);
  const rest = Math.max(0, 1 - mine);
  for (let i = 0; i < others && rest > 0; i++) list.push({ label: `Otro propietario ${i + 1}`, share: rest / others });
  return list.filter(o => o.share > 0);
}

export interface SaleOptions {
  region?: RegionId;
  /** Defaults to this year. */
  saleYear?: number;
}

/**
 * Seller-side figures. `reinvestment` is what goes into the new habitual home
 * (its price): if both homes are habitual, that share of the gain is tax-exempt.
 */
export function calculateSale(sale: SaleData, reinvestment = 0, { region, saleYear = new Date().getFullYear() }: SaleOptions = {}): SaleResult {
  const price = Math.max(0, safe(sale.salePrice));
  const outstanding = Math.max(0, safe(sale.outstandingMortgage));

  const agencyCommission = (price * safe(sale.agencyCommissionRate) / 100) * (1 + VAT_RATE / 100);
  const earlyRepaymentFee = (outstanding * safe(sale.earlyRepaymentFeeRate)) / 100;
  const cancellationCosts = outstanding > 0 ? MORTGAGE_CANCELLATION_COST : 0;
  const otherCosts = ENERGY_CERTIFICATE_COST + safe(sale.otherCosts);
  // With the cadastral data the plusvalía is calculated; otherwise the amount the user typed.
  const plusvaliaCalc = safe(sale.cadastralValue) > 0 && safe(sale.plusvaliaRate) > 0 ? calculatePlusvalia(sale, saleYear) : null;
  const plusvalia = plusvaliaCalc ? (plusvaliaCalc.method === 'none' ? 0 : Math.min(plusvaliaCalc.objective, plusvaliaCalc.real)) : safe(sale.plusvaliaMunicipal);
  const saleCosts = agencyCommission + earlyRepaymentFee + cancellationCosts + otherCosts;

  // Gain = (price - selling costs) - (original price + purchase costs + improvements). Plusvalía is deductible.
  const acquisitionValue = safe(sale.originalPrice) + safe(sale.originalCosts) + safe(sale.improvements);
  const capitalGain = price - agencyCommission - otherCosts - plusvalia - acquisitionValue;

  // Reinvestment exemption: proportional to the amount reinvested over the amount obtained
  // (sale price minus the old loan paid off).
  const obtained = price - outstanding;
  const exemptRatio = sale.reinvestHabitual && capitalGain > 0 && obtained > 0
    ? Math.min(1, Math.max(0, reinvestment) / obtained)
    : 0;
  const over65Exempt = sale.sellerOver65 && sale.familyHome;
  const abatement = abatementRatio(sale, saleYear);
  const taxableShare = over65Exempt ? 0 : (1 - exemptRatio) * (1 - abatement);
  const taxableGain = Math.max(0, capitalGain) * taxableShare;
  // Each owner pays on their own share, with their own brackets.
  const taxByOwner = owners(sale).map(({ label, share }) => {
    const gain = capitalGain * share;
    const taxable = taxableGain * share;
    return { label, share: round2(share * 100), gain: round2(gain), taxable: round2(taxable), tax: round2(calculateSavingsTax(taxable)) };
  });
  const incomeTax = taxByOwner.reduce((t, o) => t + o.tax, 0);

  const netProceeds = price - outstanding - saleCosts - plusvalia - incomeTax;

  return {
    agencyCommission: round2(agencyCommission),
    earlyRepaymentFee: round2(earlyRepaymentFee),
    cancellationCosts,
    otherCosts: round2(otherCosts),
    plusvalia: round2(plusvalia),
    totalSaleCosts: round2(saleCosts + plusvalia + incomeTax),
    capitalGain: round2(capitalGain),
    exemptRatio,
    taxableGain: round2(taxableGain),
    incomeTax: round2(incomeTax),
    netProceeds: round2(netProceeds),
    plusvaliaCalc,
    abatementRatio: abatement,
    over65Exempt,
    taxByOwner,
    taxReturnYear: saleYear + 1,
    foralTerritory: region !== undefined && FORAL.includes(region),
  };
}

/** What goes into the new home: its price plus its purchase taxes and costs (cash needed minus down payment). */
export const purchaseReinvestment = (propertyPrice: number, purchase: CalculationResult | null) =>
  safe(propertyPrice) + (purchase ? purchase.cashNeeded - purchase.downPayment : 0);

export interface CombinedResult {
  /** Savings + sale proceeds. */
  available: number;
  /** available - cash needed for the purchase. */
  balance: number;
  /** Loan needed if all available cash goes to the purchase. */
  loanNeeded: number;
  /** Lowest sale price that covers the purchase cash with the current loan. */
  breakEvenSalePrice: number | null;
}

/** Links the sale with the purchase: does the sale pay for the new home? */
export function combineSaleAndPurchase(
  sale: SaleData,
  purchase: CalculationResult,
  propertyPrice: number,
  savings = 0,
  options: SaleOptions = {}
): CombinedResult {
  const ownSavings = Math.max(0, safe(savings));
  const reinvestment = purchaseReinvestment(propertyPrice, purchase);
  const proceedsAt = (salePrice: number) => ownSavings + calculateSale({ ...sale, salePrice }, reinvestment, options).netProceeds;
  const available = proceedsAt(sale.salePrice);
  const balance = available - purchase.cashNeeded;
  // Costs other than the down payment must be paid in cash; the rest lowers the loan.
  const costsInCash = purchase.cashNeeded - purchase.downPayment;
  const loanNeeded = Math.max(0, propertyPrice - Math.max(0, available - costsInCash));

  // Net proceeds grow with the sale price: bisect for the lowest price that covers the purchase.
  const covers = (price: number) => proceedsAt(price) >= purchase.cashNeeded;
  const breakEvenSalePrice = covers(LIMITS.MAX_AMOUNT)
    ? Math.ceil(bisect(price => !covers(price), 0, LIMITS.MAX_AMOUNT) / 100) * 100
    : null;

  return {
    available: round2(available),
    balance: round2(balance),
    loanNeeded: Math.round(loanNeeded),
    breakEvenSalePrice,
  };
}
