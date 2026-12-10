import type { Applicant, MortgageData, PersonalData, SaleData, ShareableInputs } from '../src/types';
import { defaultInputs, defaultSaleData, newApplicant } from '../src/utils/defaults';

let seq = 0;
export const applicant = (monthlyIncome: number, age: number, extra: Partial<Applicant> = {}): Applicant =>
  newApplicant({ monthlyIncome, age, ...extra, ...{ id: `t${seq++}` } });

/** 200 k€ at 3 % fixed over 25 years for a 250 k€ home. */
export const mortgage = (overrides: Partial<MortgageData> = {}): MortgageData => ({
  propertyPrice: 250000,
  loanAmount: 200000,
  interestRate: 3,
  termYears: 25,
  interestType: 'fixed',
  euribor: 2.5,
  spread: 0.8,
  fixedYears: 10,
  openingCommission: 0,
  linkedProducts: [],
  bonusRateReduction: 0,
  bonusAnnualCost: 0,
  isSecondHome: false,
  isProtectedHousing: false,
  acquisitionType: 'standard',
  rentCredit: 0,
  ...overrides,
});

/** One applicant, 35 years old, 4 000 € a month, Madrid, no savings data. */
export const person = (overrides: Partial<PersonalData> = {}): PersonalData => ({
  applicants: [applicant(4000, 35)],
  monthlyDebts: 0,
  savings: NaN,
  region: 'madrid',
  largeFamily: false,
  singleParent: false,
  genderViolenceVictim: false,
  ruralMunicipality: false,
  municipalityPopulation: NaN,
  appliedBenefits: [],
  ...overrides,
});

export const sale = (overrides: Partial<SaleData> = {}): SaleData => ({
  ...defaultSaleData,
  enabled: true,
  salePrice: 300000,
  originalPrice: 200000,
  originalCosts: 20000,
  improvements: 0,
  outstandingMortgage: 100000,
  earlyRepaymentFeeRate: 0,
  agencyCommissionRate: 3,
  plusvaliaMunicipal: 2000,
  otherCosts: 0,
  reinvestHabitual: false,
  ...overrides,
});

export const inputs = (overrides: Partial<ShareableInputs> = {}): ShareableInputs => ({
  ...defaultInputs(),
  mortgageData: mortgage(),
  personalData: person(),
  ...overrides,
});
