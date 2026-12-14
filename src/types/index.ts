import type { COST_OVERRIDE_KEYS, InterestType } from '../utils/constants';
import type { RegionId } from '../data/regional-data';

export type { InterestType, RegionId };

/*
 * Empty number inputs are stored as NaN (not undefined) so every field keeps its type;
 * calculations treat NaN as "not given" (see utils/math: safe, isPositive).
 */

export interface MortgageData {
  propertyPrice: number;
  loanAmount: number;
  interestRate: number;
  termYears: number;
  /** Mixed: `interestRate` for the first `fixedYears`, then Euribor + spread. */
  interestType: InterestType;
  euribor: number;
  spread: number;
  fixedYears: number;
  openingCommission: number;
  /** Bank products that lower the rate; the two totals below are kept in sync with the active ones. */
  linkedProducts: LinkedProduct[];
  /** Total rate cut (percentage points) of the active linked products. */
  bonusRateReduction: number;
  /** Total yearly cost of the active linked products. */
  bonusAnnualCost: number;
  /** Second home / investment: banks usually finance at most 70 %. */
  isSecondHome: boolean;
  /** New officially protected home (VPO): reduced IVA/IGIC when the region has one. */
  isProtectedHousing: boolean;
  /** How the home is acquired. */
  acquisitionType: AcquisitionType;
  /** Rent-to-own: rents already paid that the seller discounts from the price. */
  rentCredit: number;
}

export type AcquisitionType = 'standard' | 'rentToOwn' | 'cooperative' | 'selfBuild';

export type LinkedProductKind = 'payroll' | 'homeInsurance' | 'lifeInsurance' | 'card' | 'pensionPlan' | 'alarm' | 'other';

/** A product the bank asks for in exchange for a lower rate. */
export interface LinkedProduct {
  id: string;
  kind: LinkedProductKind;
  name: string;
  /** Rate cut, in percentage points. */
  rateReduction: number;
  /** Yearly cost of the bank's product. */
  annualCost: number;
  /** What you already pay today for an equivalent product (your current insurance...), per year. */
  currentCost: number;
  /** One-off payment when signing (e.g. a life insurance paid upfront). */
  upfrontCost: number;
  /** Years the product (and its rate cut) lasts; 0 = the whole term. */
  years: number;
  /** Counted in the simulation. */
  active: boolean;
}

export type MaritalStatus = 'single' | 'married' | 'partner' | 'separated' | 'divorced' | 'widowed';
/** community: gananciales and the foral community regimes (Aragón consorcio, Navarra conquistas, Bizkaia comunicación). */
export type MaritalRegime = 'community' | 'separate' | 'participation';

export interface Applicant {
  /** Stable key for lists (applicants can be removed from the middle). */
  id: string;
  monthlyIncome: number;
  age: number;
  maritalStatus: MaritalStatus;
  /** Only meaningful when married or separated (de hecho). */
  regime: MaritalRegime;
  /** The spouse or partner is another applicant of this simulation. */
  partnerIsApplicant: boolean;
  /** Divorced or widowed with the community property not yet divided. */
  pendingLiquidation: boolean;
  /** Dependent children (for benefits). */
  children: number;
  /** Disability degree, % (0 if none). */
  disability: number;
}

export interface PersonalData {
  applicants: Applicant[];
  /** Other monthly loan payments (car, personal loans...). */
  monthlyDebts: number;
  /** NaN when not given. */
  savings: number;
  region: RegionId;
  /** Official large-family title (familia numerosa). */
  largeFamily: boolean;
  singleParent: boolean;
  genderViolenceVictim: boolean;
  /** The home is in a small or depopulated municipality (regional lists). */
  ruralMunicipality: boolean;
  /** Inhabitants of the municipality, NaN if unknown. */
  municipalityPopulation: number;
  /** Ids of the regional benefits the user chose to apply to the taxes. */
  appliedBenefits: string[];
}

export interface MandatoryCosts {
  propertyTransferTax: number;
  vat: number;
  ajd: number;
  notaryFees: number;
  registryFees: number;
  managementFees: number;
  /** Mortgage deed costs: the bank pays them since 2019, so they are 0 unless the user enters them. */
  mortgageNotaryFees: number;
  mortgageRegistryFees: number;
  mortgageManagementFees: number;
  homeInsurance: number;
  lifeInsurance: number;
  appraisalCost: number;
}

export type CostOverrideKey = (typeof COST_OVERRIDE_KEYS)[number];

/** Amounts the user already knows; any missing one falls back to the estimate. */
export type CostOverrides = Partial<Pick<MandatoryCosts, CostOverrideKey>>;

export interface RatePhase {
  fromYear: number;
  toYear: number;
  rate: number;
  monthlyPayment: number;
}

export interface AmortizationYear {
  year: number;
  interest: number;
  principal: number;
  balance: number;
}

export interface OptionalCosts {
  realEstateCommission: number;
  mediationFees: number;
  movingCosts: number;
  renovationCosts: number;
  utilityChanges: number;
}

export interface TaxBracket {
  /** Upper limit in euros; the last bracket has none. */
  upTo?: number;
  rate: number;
}

export interface RegionalTaxData {
  name: string;
  /** Resale homes: ITP, by progressive brackets (a single bracket for a flat rate). */
  itp: TaxBracket[];
  newProperty: {
    vat: number;
    ajd: number;
    /** IVA, IGIC (Canarias) or IPSI (Ceuta y Melilla). */
    vatLabel: 'IVA' | 'IGIC' | 'IPSI';
    /** Rate for officially protected homes (VPO), when it applies. */
    protectedVat?: number;
  };
  /** Where the rates come from. `official: false` marks secondary or partial sources. */
  source: { label: string; url: string; official: boolean };
}

/** Everything the user types: what is saved, shared and calculated from. */
export interface ShareableInputs {
  mortgageData: MortgageData;
  personalData: PersonalData;
  optionalCosts: OptionalCosts;
  isNewProperty: boolean;
  costOverrides: CostOverrides;
  saleData: SaleData;
}

export interface CalculationResult {
  /** First payment (the one banks use for the debt ratio). */
  monthlyPayment: number;
  /** Rate of the first phase, bonuses applied. */
  effectiveRate: number;
  phases: RatePhase[];
  schedule: AmortizationYear[];
  bonusAnnualCost: number;
  totalInterest: number;
  /** One-off purchase costs (taxes, notary, registry, agency, appraisal). Insurance excluded. */
  totalMandatoryCosts: number;
  totalOptionalCosts: number;
  openingCommissionCost: number;
  /** Yearly insurance premiums (home + life). */
  annualInsurance: number;
  /** Price + interest + all one-off costs + insurance over the whole term. */
  totalOperationCost: number;
  /** Equity + one-off costs + opening commission: cash needed at signing. */
  cashNeeded: number;
  downPayment: number;
  /** Estimated TAE: IRR of the loan including commission, appraisal, insurance and linked products. */
  realApr: number;
  affordabilityRatio: number;
  ltvRatio: number;
  mandatoryCosts: MandatoryCosts;
  optionalCosts: OptionalCosts;
}

export interface ValidationResult {
  isValid: boolean;
  errors: string[];
  warnings: string[];
}

/** Sale of the current home, in parallel with the purchase. */
export interface SaleData {
  enabled: boolean;
  salePrice: number;
  /** What you paid when you bought it. */
  originalPrice: number;
  /** Taxes and costs paid when you bought it (ITP/IVA, notary, registry...). */
  originalCosts: number;
  /** Documented improvements (not maintenance). */
  improvements: number;
  outstandingMortgage: number;
  /** % of the outstanding loan charged for early repayment. */
  earlyRepaymentFeeRate: number;
  /** % of the sale price, VAT added on top. */
  agencyCommissionRate: number;
  /** Municipal capital gains tax (IIVTNU), from the town hall. */
  plusvaliaMunicipal: number;
  otherCosts: number;
  /** Old and new homes are both habitual: gain reinvested is tax-exempt. */
  reinvestHabitual: boolean;
  /** How the home was acquired. */
  acquisition: SaleAcquisition;
  /** Seller's marital situation when it was bought (purchase only). */
  statusAtPurchase: 'single' | 'community' | 'separate';
  /** Seller's marital situation today. */
  statusNow: MaritalStatus;
  /** Community property divided after divorce or death (inscribed). */
  liquidated: boolean;
  /** It is (or was until now) the family home. */
  familyHome: boolean;
  /** A court gave the use of the home to the ex-partner or children (art. 96 CC). */
  useAssignedToEx: boolean;
  /** Owners in total (1 = sole owner). Heirs in an undivided inheritance count one each. */
  coOwners: number;
  /** A widow(er) holds the usufruct (inherited homes). */
  widowUsufruct: boolean;
  /** Seller's ownership share, %. */
  ownershipShare: number;
  /** Year it was bought or inherited (for IRPF reductions and plusvalía). */
  acquisitionYear: number;
  /** Seller aged 65+ selling the habitual home: the gain is IRPF-exempt. */
  sellerOver65: boolean;
  /** Plusvalía municipal: cadastral value of the home and land share, municipal rate. 0 = use the amount above. */
  cadastralValue: number;
  landSharePercent: number;
  plusvaliaRate: number;
}

export type SaleAcquisition = 'purchase' | 'inheritance';

export interface SaleResult {
  agencyCommission: number;
  earlyRepaymentFee: number;
  cancellationCosts: number;
  otherCosts: number;
  plusvalia: number;
  /** Everything lost on the way: costs + plusvalía + IRPF. */
  totalSaleCosts: number;
  capitalGain: number;
  exemptRatio: number;
  taxableGain: number;
  incomeTax: number;
  /** Cash left after paying off the old loan, costs and taxes. */
  netProceeds: number;
  /** Plusvalía from the cadastral value (when given): both legal methods; the lower one is paid. */
  plusvaliaCalc: { objective: number; real: number; method: 'objective' | 'real' | 'none'; years: number } | null;
  /** Share of the gain removed by the pre-1995 reduction coefficients (DT 9ª LIRPF). */
  abatementRatio: number;
  /** Seller 65+ selling the habitual home: the whole gain is exempt. */
  over65Exempt: boolean;
  /** IRPF per owner, by ownership share (each pays on their own share, by brackets). */
  taxByOwner: { label: string; share: number; gain: number; taxable: number; tax: number }[];
  /** Year of the tax return where the gain is declared (and paid). */
  taxReturnYear: number;
  /** País Vasco / Navarra have their own IRPF: the common scale is only an approximation there. */
  foralTerritory: boolean;
}
