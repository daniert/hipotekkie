import type { Applicant, LinkedProduct, LinkedProductKind, MortgageData, OptionalCosts, PersonalData, SaleData, ShareableInputs } from '../types';
import { DEFAULT_VALUES, LINKED_PRODUCT_PRESETS } from './constants';
import { DEFAULT_REGION } from '../data/regional-data';

let applicantSeq = 0;
/** Unique within the page; only used as a React key. */
export const newApplicantId = () => `a${Date.now().toString(36)}-${applicantSeq++}`;

export const newApplicant = (data: Partial<Omit<Applicant, 'id'>> = {}): Applicant => ({
  id: newApplicantId(),
  monthlyIncome: NaN,
  age: NaN,
  maritalStatus: 'single',
  regime: 'community',
  partnerIsApplicant: false,
  pendingLiquidation: false,
  children: 0,
  disability: 0,
  ...data,
});

export const newLinkedProduct = (kind: LinkedProductKind = 'other', data: Partial<Omit<LinkedProduct, 'id' | 'kind'>> = {}): LinkedProduct => ({
  id: `p${newApplicantId()}`,
  kind,
  ...LINKED_PRODUCT_PRESETS[kind],
  currentCost: 0,
  upfrontCost: 0,
  years: 0,
  active: true,
  ...data,
});

const num = (n: number) => (Number.isFinite(n) ? n : 0);

/** Years a product lasts within the loan. */
export const productYears = (p: LinkedProduct, termYears: number) => {
  const term = Math.max(0, num(termYears));
  return num(p.years) > 0 ? Math.min(num(p.years), term) : term;
};

/** Extra cost of a product over the loan: (bank price − what you pay today) for its years, plus the upfront payment. */
export const productCost = (p: LinkedProduct, termYears: number) =>
  (num(p.annualCost) - num(p.currentCost)) * productYears(p, termYears) + num(p.upfrontCost);

/**
 * Mortgage data with the bonus totals recomputed from the active linked products. The cost total is a yearly
 * equivalent over the term (upfront payments and shorter products spread out), so every figure that uses it stays consistent.
 */
export function withProductTotals<T extends { linkedProducts: LinkedProduct[]; termYears: number }>(m: T): T & { bonusRateReduction: number; bonusAnnualCost: number } {
  const active = m.linkedProducts.filter(p => p.active);
  const round = (n: number) => Math.round(n * 100) / 100;
  const term = num(m.termYears);
  const total = active.reduce((t, p) => t + productCost(p, term), 0);
  return { ...m, bonusRateReduction: round(active.reduce((t, p) => t + num(p.rateReduction), 0)), bonusAnnualCost: term > 0 ? round(total / term) : 0 };
}

export const defaultMortgageData: MortgageData = {
  propertyPrice: 250000,
  loanAmount: 200000,
  interestRate: 2.9,
  termYears: 30,
  interestType: 'fixed',
  euribor: DEFAULT_VALUES.EURIBOR_12M,
  spread: DEFAULT_VALUES.TYPICAL_SPREAD,
  fixedYears: DEFAULT_VALUES.MIXED_FIXED_YEARS,
  openingCommission: 0,
  linkedProducts: [],
  bonusRateReduction: 0,
  bonusAnnualCost: 0,
  isSecondHome: false,
  isProtectedHousing: false,
  acquisitionType: 'standard',
  rentCredit: 0,
};

const defaultPersonalData = (): PersonalData => ({
  applicants: [newApplicant({ monthlyIncome: 3000, age: 35 })],
  monthlyDebts: 0,
  savings: NaN,
  region: DEFAULT_REGION,
  largeFamily: false,
  singleParent: false,
  genderViolenceVictim: false,
  ruralMunicipality: false,
  municipalityPopulation: NaN,
  appliedBenefits: [],
});

export const defaultOptionalCosts: OptionalCosts = {
  realEstateCommission: 0,
  mediationFees: 0,
  movingCosts: 0,
  renovationCosts: 0,
  utilityChanges: 0,
};

export const defaultSaleData: SaleData = {
  enabled: false,
  salePrice: 220000,
  originalPrice: 150000,
  originalCosts: 15000,
  improvements: 0,
  outstandingMortgage: 60000,
  earlyRepaymentFeeRate: 0,
  agencyCommissionRate: 3,
  plusvaliaMunicipal: 0,
  otherCosts: 0,
  reinvestHabitual: true,
  acquisition: 'purchase',
  statusAtPurchase: 'single',
  statusNow: 'single',
  liquidated: false,
  familyHome: true,
  useAssignedToEx: false,
  coOwners: 1,
  widowUsufruct: false,
  ownershipShare: 100,
  acquisitionYear: 2015,
  sellerOver65: false,
  cadastralValue: 0,
  landSharePercent: 0,
  plusvaliaRate: 0,
};

/** Example inputs shown on first visit and after a reset. */
export const defaultInputs = (): ShareableInputs => ({
  mortgageData: defaultMortgageData,
  personalData: defaultPersonalData(),
  optionalCosts: defaultOptionalCosts,
  isNewProperty: false,
  costOverrides: {},
  saleData: defaultSaleData,
});
