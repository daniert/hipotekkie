export const DEFAULT_VALUES = {
  EURIBOR_12M: 3.314, // 12M Euribor, monthly average of EURIBOR_MONTH (Banco de España)
  TYPICAL_SPREAD: 0.8,
  TYPICAL_FIXED_RATE: 2.6, // Competitive fixed TIN with bonuses, late 2026
  MIXED_FIXED_YEARS: 10,
  MAX_LTV: 80,
  MAX_LTV_SECOND_HOME: 70,
  /** Debt ratio (% of net income) banks usually accept at most. */
  MAX_AFFORDABILITY_RATIO: 35,
  /** Debt ratio below which the payment is considered comfortable. */
  COMFORTABLE_DEBT_RATIO: 30,
  MIN_LOAN_AMOUNT: 30000,
  MAX_AGE_AT_END: 75,

  // Typical costs. Purchase deed only (the bank pays the mortgage deed since 2019).
  NOTARY_FEES: {
    BASE: 500,
    RATE_PER_100K: 150,
    MAX: 2500,
  },
  REGISTRY_FEES: {
    BASE: 300,
    RATE_PER_100K: 80,
    MAX: 1500,
  },
  /** Purchase gestoría is optional for the buyer (Ley 5/2019 art. 14.1.e: the bank pays the mortgage one). */
  MANAGEMENT_FEES: 0,
  APPRAISAL_COST: 350,

  // Insurance
  HOME_INSURANCE_RATE: 0.08, // yearly, % of property price
  LIFE_INSURANCE_RATE: 0.15, // yearly, % of outstanding loan
} as const;

/** Month of the EURIBOR_12M figure, for user-facing copy. */
export const EURIBOR_MONTH = 'noviembre de 2026';

export const LIMITS = {
  MIN_TERM_YEARS: 5,
  MAX_TERM_YEARS: 40,
  MAX_INTEREST_RATE: 15,
  MAX_APPLICANTS: 4,
  MAX_LINKED_PRODUCTS: 10,
  MAX_AMOUNT: 50_000_000,
  MIN_AGE: 18,
  MAX_AGE: 100,
} as const;

/** Thresholds of the verdict and the advice rules. */
export const THRESHOLDS = {
  /** Debt ratio above which a loan is very unlikely. */
  HARD_DEBT_RATIO: 40,
  /** Points over the LTV limit, or years over the age limit, that make a loan very unlikely. */
  HARD_LTV_EXCESS: 10,
  HARD_AGE_EXCESS: 5,
  /** Age at the end from which banks start to shorten terms. */
  AGE_WARNING_AT_END: 70,
  RETIREMENT_AGE: 67,
  /** LTV a bank sees as low risk. */
  STRONG_PROFILE_LTV: 60,
  /** Rate gap (points) over the market reference worth negotiating, and worth doing first. */
  RATE_GAP_MIN: 0.15,
  RATE_GAP_HIGH: 0.75,
  /** Rate cut (points) that is unusually high for bonuses. */
  UNUSUAL_BONUS: 1.5,
  SHORTER_TERM_STEP: 5,
  SHORTER_TERM_MIN: 15,
  /** Minimum interest saving (€) worth suggesting a shorter term. */
  SHORTER_TERM_MIN_SAVING: 1000,
  /** Savings left over (share of cash needed) worth suggesting more equity. */
  EXTRA_SAVINGS_SHARE: 0.2,
} as const;

/** Spanish general VAT, charged on agency fees. */
export const VAT_RATE = 21;

export const INTEREST_TYPES = ['fixed', 'variable', 'mixed'] as const;
export type InterestType = (typeof INTEREST_TYPES)[number];
export const INTEREST_TYPE_LABELS: Record<InterestType, string> = { fixed: 'Fija', variable: 'Variable', mixed: 'Mixta' };

/** Years offered in the term comparison. */
export const COMPARISON_TERMS = [15, 20, 25, 30, 35] as const;

/** Purchase costs the user can replace with their own figure. */
export const COST_OVERRIDE_KEYS = ['notaryFees', 'registryFees', 'managementFees', 'mortgageNotaryFees', 'mortgageRegistryFees', 'mortgageManagementFees', 'appraisalCost', 'homeInsurance', 'lifeInsurance'] as const;

/** Typical linked products, with an orientative rate cut and yearly cost (late 2026 offers). */
export const LINKED_PRODUCT_PRESETS = {
  payroll: { name: 'Nómina domiciliada', rateReduction: 0.3, annualCost: 0 },
  homeInsurance: { name: 'Seguro de hogar del banco', rateReduction: 0.15, annualCost: 150 },
  lifeInsurance: { name: 'Seguro de vida del banco', rateReduction: 0.25, annualCost: 300 },
  card: { name: 'Tarjeta con uso mínimo', rateReduction: 0.1, annualCost: 0 },
  pensionPlan: { name: 'Plan de pensiones', rateReduction: 0.1, annualCost: 0 },
  alarm: { name: 'Alarma del banco', rateReduction: 0.1, annualCost: 240 },
  other: { name: 'Otro producto', rateReduction: 0, annualCost: 0 },
} as const;
