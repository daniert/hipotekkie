import type {
  MortgageData,
  PersonalData,
  MandatoryCosts,
  OptionalCosts,
  CalculationResult,
  ValidationResult,
  CostOverrides,
  RatePhase,
  AmortizationYear,
  TaxBracket,
  RegionId,
} from '../types';
import { DEFAULT_VALUES, LIMITS, THRESHOLDS } from './constants';
import { getRegion, isRegionId } from '../data/regional-data';
import { bisect, isFiniteNumber, isPositive, round2, safe } from './math';
import { formatNumber } from './format';

export function getTotalMonthlyIncome(personalData: PersonalData): number {
  return personalData.applicants.reduce((total, applicant) => total + safe(applicant.monthlyIncome), 0);
}

export function getOldestAge(personalData: PersonalData): number {
  return Math.max(0, ...personalData.applicants.map(applicant => safe(applicant.age)));
}

/** Loan as a % of the price (0 when there is no price). */
export const loanToValue = (propertyPrice: number, loanAmount: number) =>
  isPositive(propertyPrice) ? (safe(loanAmount) / propertyPrice) * 100 : 0;

export function maxLtv(mortgageData: MortgageData): number {
  return mortgageData.isSecondHome ? DEFAULT_VALUES.MAX_LTV_SECOND_HOME : DEFAULT_VALUES.MAX_LTV;
}

/** Extra down payment needed to bring the loan down to the bank's maximum LTV (0 if already within it). */
export function extraEquityNeeded(m: MortgageData): number {
  return Math.max(0, safe(m.loanAmount) - (safe(m.propertyPrice) * maxLtv(m)) / 100);
}

export function calculateMonthlyPayment(loanAmount: number, annualInterestRate: number, termYears: number): number {
  const numberOfPayments = Math.round(termYears * 12);
  if (!isPositive(loanAmount) || !isPositive(numberOfPayments)) return 0;

  const monthlyRate = annualInterestRate / 100 / 12;
  if (monthlyRate === 0) return round2(loanAmount / numberOfPayments);

  const factor = Math.pow(1 + monthlyRate, numberOfPayments);
  return round2((loanAmount * monthlyRate * factor) / (factor - 1));
}

const variableRate = (m: MortgageData, euriborShift = 0) => safe(m.euribor) + euriborShift + safe(m.spread);

const withBonus = (rate: number, m: MortgageData, fromYear = 0) => Math.max(0, round2(rate - bonusAt(m, fromYear)));

/**
 * Rate cut in force from `fromYear`: products with their own duration stop cutting the rate when they end.
 * When the total was overridden (a what-if without bonuses), the flat total is used.
 */
function bonusAt(m: MortgageData, fromYear: number): number {
  const active = m.linkedProducts.filter(p => p.active);
  const total = round2(active.reduce((t, p) => t + safe(p.rateReduction), 0));
  if (total !== round2(safe(m.bonusRateReduction))) return safe(m.bonusRateReduction);
  return active.filter(p => !(safe(p.years) > 0) || p.years > fromYear).reduce((t, p) => t + safe(p.rateReduction), 0);
}

/** Splits phases where a product with its own duration ends, so the rate goes up from then on. */
function splitAtProductEnds(m: MortgageData, phases: { years: number; base: number }[]): { years: number; rate: number }[] {
  const ends = [...new Set(m.linkedProducts.filter(p => p.active && safe(p.years) > 0).map(p => p.years))];
  const out: { years: number; rate: number }[] = [];
  let start = 0;
  for (const { years, base } of phases) {
    const cuts = [start, ...ends.filter(e => e > start && e < start + years).sort((a, b) => a - b), start + years];
    for (let i = 0; i < cuts.length - 1; i++) {
      const from = cuts[i] as number;
      const piece = { years: (cuts[i + 1] as number) - from, rate: withBonus(base, m, from) };
      const last = out.at(-1);
      // Same rate as the previous piece (e.g. no bonus in force): one phase, not two.
      if (last && last.rate === piece.rate && i > 0) last.years += piece.years;
      else out.push(piece);
    }
    start += years;
  }
  return out;
}

/** Rate of the first phase (fixed TIN, Euribor + spread, or the fixed part of a mixed loan), bonuses applied. */
export function calculateEffectiveInterestRate(mortgageData: MortgageData): number {
  const base = mortgageData.interestType === 'variable' ? variableRate(mortgageData) : mortgageData.interestRate;
  return withBonus(base, mortgageData);
}

/**
 * Rate phases over the term. Variable loans assume the Euribor stays where it is (plus `euriborShift`);
 * mixed loans switch to Euribor + spread after `fixedYears`.
 */
export function getRatePhases(m: MortgageData, termYears = m.termYears, euriborShift = 0): { years: number; rate: number }[] {
  if (m.interestType === 'fixed') return splitAtProductEnds(m, [{ years: termYears, base: m.interestRate }]);
  const variable = variableRate(m, euriborShift);
  if (m.interestType === 'variable') return splitAtProductEnds(m, [{ years: termYears, base: variable }]);
  const fixedYears = Math.min(safe(m.fixedYears), termYears);
  return splitAtProductEnds(m, [
    { years: fixedYears, base: m.interestRate },
    { years: termYears - fixedYears, base: variable },
  ].filter(p => p.years > 0));
}

export interface LoanSimulation {
  phases: RatePhase[];
  schedule: AmortizationYear[];
  /** Payment of every month, in order. */
  payments: number[];
  totalInterest: number;
}

/** Month-by-month French amortisation; the payment is recalculated at the start of each phase. */
export function simulateLoan(loanAmount: number, termYears: number, ratePhases: { years: number; rate: number }[]): LoanSimulation {
  const totalMonths = Math.round(termYears * 12);
  const empty = { phases: [], schedule: [], payments: [], totalInterest: 0 };
  if (!isPositive(loanAmount) || !isPositive(totalMonths) || totalMonths > LIMITS.MAX_TERM_YEARS * 12) return empty;

  const phases: RatePhase[] = [];
  const payments: number[] = [];
  const schedule: AmortizationYear[] = [];
  let balance = loanAmount;
  let month = 0;
  let totalInterest = 0;
  let year: AmortizationYear = { year: 1, interest: 0, principal: 0, balance };

  for (const phase of ratePhases) {
    const phaseMonths = Math.round(phase.years * 12);
    const payment = calculateMonthlyPayment(balance, phase.rate, (totalMonths - month) / 12);
    phases.push({ fromYear: month / 12 + 1, toYear: (month + phaseMonths) / 12, rate: phase.rate, monthlyPayment: payment });
    const monthlyRate = phase.rate / 100 / 12;
    for (let i = 0; i < phaseMonths && month < totalMonths; i++, month++) {
      const interest = balance * monthlyRate;
      const isLast = month === totalMonths - 1;
      const principal = isLast ? balance : Math.min(balance, payment - interest);
      payments.push(isLast ? round2(principal + interest) : payment);
      balance -= principal;
      totalInterest += interest;
      year.interest += interest;
      year.principal += principal;
      if ((month + 1) % 12 === 0 || isLast) {
        schedule.push({ year: year.year, interest: round2(year.interest), principal: round2(year.principal), balance: round2(Math.max(0, balance)) });
        year = { year: year.year + 1, interest: 0, principal: 0, balance };
      }
    }
  }
  return { phases, schedule, payments, totalInterest: round2(totalInterest) };
}

/** Simulates the user's loan, optionally with some fields changed or the Euribor shifted. */
export function simulateMortgage(m: MortgageData, changes: Partial<MortgageData> = {}, euriborShift = 0): LoanSimulation {
  const next = { ...m, ...changes };
  return simulateLoan(next.loanAmount, next.termYears, getRatePhases(next, next.termYears, euriborShift));
}

/** Transfer tax (ITP) for a resale home, applying progressive brackets. */
export function calculateTransferTax(propertyPrice: number, brackets: TaxBracket[]): number {
  let tax = 0;
  let lower = 0;
  for (const bracket of brackets) {
    const upper = bracket.upTo ?? Infinity;
    if (propertyPrice > lower) tax += ((Math.min(propertyPrice, upper) - lower) * bracket.rate) / 100;
    lower = upper;
  }
  return tax;
}

export interface PurchaseOptions {
  isNewProperty?: boolean;
  /** VPO: reduced IVA/IGIC/IPSI where the region has one (new homes only). */
  isProtectedHousing?: boolean;
  overrides?: CostOverrides;
  /** Purchase taxes already known (e.g. with a regional benefit applied). */
  taxes?: { propertyTransferTax?: number; ajd?: number };
}

export function calculateMandatoryCosts(
  propertyPrice: number,
  loanAmount: number,
  region: RegionId,
  { isNewProperty = false, isProtectedHousing = false, overrides = {}, taxes = {} }: PurchaseOptions = {}
): MandatoryCosts {
  if (!isRegionId(region)) throw new Error('No tenemos los impuestos de esa comunidad. Elige otra de la lista.');
  const regionalData = getRegion(region);

  const price = Math.max(0, safe(propertyPrice));
  const loan = Math.max(0, safe(loanAmount));

  let propertyTransferTax = 0;
  let vat = 0;
  let ajd = 0;

  if (isNewProperty) {
    const vatRate = (isProtectedHousing ? regionalData.newProperty.protectedVat : undefined) ?? regionalData.newProperty.vat;
    vat = (price * vatRate) / 100;
    ajd = (price * regionalData.newProperty.ajd) / 100;
  } else {
    propertyTransferTax = calculateTransferTax(price, regionalData.itp);
  }

  if (taxes.propertyTransferTax !== undefined && !isNewProperty) propertyTransferTax = taxes.propertyTransferTax;
  if (taxes.ajd !== undefined && isNewProperty) ajd = taxes.ajd;

  // Buyer pays the purchase deed; since 2019 the bank pays the mortgage deed (notary + registry).
  const notaryFees = Math.min(
    DEFAULT_VALUES.NOTARY_FEES.BASE + (price / 100000) * DEFAULT_VALUES.NOTARY_FEES.RATE_PER_100K,
    DEFAULT_VALUES.NOTARY_FEES.MAX
  );
  const registryFees = Math.min(
    DEFAULT_VALUES.REGISTRY_FEES.BASE + (price / 100000) * DEFAULT_VALUES.REGISTRY_FEES.RATE_PER_100K,
    DEFAULT_VALUES.REGISTRY_FEES.MAX
  );

  const homeInsurance = (price * DEFAULT_VALUES.HOME_INSURANCE_RATE) / 100;
  const lifeInsurance = (loan * DEFAULT_VALUES.LIFE_INSURANCE_RATE) / 100;

  const withOverride = (key: keyof CostOverrides, estimate: number) => {
    const value = overrides[key];
    return isFiniteNumber(value) && value >= 0 ? value : Math.round(estimate);
  };

  return {
    propertyTransferTax: Math.round(propertyTransferTax),
    vat: Math.round(vat),
    ajd: Math.round(ajd),
    notaryFees: withOverride('notaryFees', notaryFees),
    registryFees: withOverride('registryFees', registryFees),
    managementFees: withOverride('managementFees', DEFAULT_VALUES.MANAGEMENT_FEES),
    // The bank pays the mortgage deed (Ley 5/2019): 0 unless the user says otherwise.
    mortgageNotaryFees: withOverride('mortgageNotaryFees', 0),
    mortgageRegistryFees: withOverride('mortgageRegistryFees', 0),
    mortgageManagementFees: withOverride('mortgageManagementFees', 0),
    homeInsurance: withOverride('homeInsurance', homeInsurance),
    lifeInsurance: withOverride('lifeInsurance', lifeInsurance),
    appraisalCost: withOverride('appraisalCost', DEFAULT_VALUES.APPRAISAL_COST),
  };
}

/** One-off costs paid at signing (insurance premiums are yearly and excluded). */
export function sumUpfrontMandatoryCosts(costs: MandatoryCosts): number {
  return costs.propertyTransferTax + costs.vat + costs.ajd + costs.notaryFees + costs.registryFees + costs.managementFees +
    costs.mortgageNotaryFees + costs.mortgageRegistryFees + costs.mortgageManagementFees + costs.appraisalCost;
}

export function calculateOptionalCosts(customCosts: Partial<OptionalCosts> = {}): OptionalCosts {
  return {
    // Usually paid by the seller, so it is never assumed.
    realEstateCommission: safe(customCosts.realEstateCommission),
    mediationFees: safe(customCosts.mediationFees),
    movingCosts: safe(customCosts.movingCosts),
    renovationCosts: safe(customCosts.renovationCosts),
    utilityChanges: safe(customCosts.utilityChanges),
  };
}

/**
 * TAE (Spanish APR) as the annualised internal rate of return of the loan: the borrower receives `net`
 * and then pays `flows[i]` in month i + 1. Only loan-related costs belong in the flows
 * (opening commission, appraisal, insurance, linked products), never purchase taxes.
 */
export function aprFromCashFlows(net: number, flows: number[]): number {
  if (!isPositive(net) || flows.length === 0 || !flows.every(f => f > 0)) return 0;

  // Discount factors built by multiplication: no Math.pow per flow.
  const presentValue = (r: number) => {
    const discount = 1 / (1 + r);
    let factor = 1;
    let pv = 0;
    for (const f of flows) {
      factor *= discount;
      pv += f * factor;
    }
    return pv;
  };

  // presentValue decreases with r: find the r where it equals net.
  const low = -0.0099;
  const monthly = presentValue(low) < net ? low : bisect(r => presentValue(r) > net, low, 1);
  return round2((Math.pow(1 + monthly, 12) - 1) * 100) || 0; // no -0
}

const fmt = (n: number) => formatNumber(n, 1, 0);

/** Validation messages shared with the forms, so the same problem always reads the same. */
export const MESSAGES = {
  priceRequired: 'Indica el precio de la vivienda.',
  loanRequired: 'Indica cuánto vas a pedir al banco.',
  loanAbovePrice: (ltv: number) => `El préstamo no puede superar el precio de la vivienda (ahora financias el ${fmt(ltv)} %).`,
  termRange: `El plazo debe estar entre ${LIMITS.MIN_TERM_YEARS} y ${LIMITS.MAX_TERM_YEARS} años.`,
  incomeRequired: 'Indica tus ingresos netos mensuales para valorar si te darían la hipoteca.',
  ageRange: `Indica la edad de cada titular (entre ${LIMITS.MIN_AGE} y ${LIMITS.MAX_AGE} años).`,
} as const;

type Issues = { errors: string[]; warnings: string[] };

function validateLoan(m: MortgageData, { errors, warnings }: Issues) {
  const { propertyPrice, loanAmount, termYears } = m;
  if (!isPositive(propertyPrice)) errors.push(MESSAGES.priceRequired);
  if (!isPositive(loanAmount)) errors.push(MESSAGES.loanRequired);
  else if (loanAmount < DEFAULT_VALUES.MIN_LOAN_AMOUNT) {
    errors.push(`El préstamo debe ser de al menos ${fmt(DEFAULT_VALUES.MIN_LOAN_AMOUNT)} €.`);
  }
  if (!(termYears >= LIMITS.MIN_TERM_YEARS && termYears <= LIMITS.MAX_TERM_YEARS)) errors.push(MESSAGES.termRange);

  const rates = getRatePhases(m, Math.max(1, safe(termYears))).map(p => p.rate);
  const rawRates = [m.interestType !== 'variable' ? m.interestRate : 0, m.interestType !== 'fixed' ? variableRate(m) : 0];
  if (![calculateEffectiveInterestRate(m), ...rates, ...rawRates].every(r => r >= 0 && r <= LIMITS.MAX_INTEREST_RATE)) {
    errors.push(`El tipo de interés debe estar entre 0 % y ${LIMITS.MAX_INTEREST_RATE} %.`);
  }

  const bonus = safe(m.bonusRateReduction);
  const rateWithoutBonus = calculateEffectiveInterestRate({ ...m, bonusRateReduction: 0 });
  if (bonus > 0 && bonus > rateWithoutBonus) {
    errors.push(`La rebaja por bonificaciones (${fmt(bonus)} puntos) no puede ser mayor que el tipo de interés (${fmt(rateWithoutBonus)} %).`);
  } else if (bonus > THRESHOLDS.UNUSUAL_BONUS) {
    warnings.push(`Una rebaja de ${fmt(bonus)} puntos por bonificaciones es poco habitual (suele ser de 0,1 a 1 punto). Revisa la oferta.`);
  }
  if (m.interestType === 'mixed' && !(m.fixedYears >= 1 && m.fixedYears < termYears)) {
    errors.push('En una hipoteca mixta, los años a tipo fijo deben ser al menos 1 y menos que el plazo.');
  }
}

function validateLtv(m: MortgageData, { errors, warnings }: Issues) {
  if (!isPositive(m.propertyPrice) || !isPositive(m.loanAmount)) return;
  const ltv = loanToValue(m.propertyPrice, m.loanAmount);
  const limit = maxLtv(m);
  if (ltv > 100) {
    errors.push(MESSAGES.loanAbovePrice(ltv));
  } else if (ltv > limit) {
    warnings.push(
      `Financias el ${fmt(ltv)} % del precio. Para ${m.isSecondHome ? 'una segunda vivienda' : 'vivienda habitual'} ` +
        `los bancos suelen financiar hasta el ${limit} %: necesitarías aportar ${fmt(Math.round(extraEquityNeeded(m)))} € más` +
        (m.isSecondHome ? '.' : ' (salvo con el aval ICO, para menores de 36 o familias con hijos y con límite de ingresos).')
    );
  }
}

function validateAffordability(m: MortgageData, p: PersonalData, { errors, warnings }: Issues) {
  const totalIncome = getTotalMonthlyIncome(p);
  if (!isPositive(totalIncome)) {
    errors.push(MESSAGES.incomeRequired);
    return;
  }
  if (errors.length > 0) return;
  // Same first payment as the results (phases and bonuses included).
  const payment = simulateMortgage(m).phases[0]?.monthlyPayment ?? 0;
  const ratio = ((payment + safe(p.monthlyDebts)) / totalIncome) * 100;
  if (ratio > DEFAULT_VALUES.MAX_AFFORDABILITY_RATIO) {
    warnings.push(
      `La cuota más tus otras deudas suponen el ${fmt(ratio)} % de tus ingresos; ` +
        `los bancos no suelen aceptar más del ${DEFAULT_VALUES.COMFORTABLE_DEBT_RATIO}-${DEFAULT_VALUES.MAX_AFFORDABILITY_RATIO} %. ` +
        'Prueba con un plazo más largo, un préstamo menor o más titulares.'
    );
  }
}

function validateAge(m: MortgageData, p: PersonalData, { errors, warnings }: Issues) {
  if (p.applicants.some(a => !(a.age >= LIMITS.MIN_AGE && a.age <= LIMITS.MAX_AGE))) {
    errors.push(MESSAGES.ageRange);
    return;
  }
  if (!(m.termYears > 0)) return;
  const oldestAge = getOldestAge(p);
  const ageAtEnd = oldestAge + m.termYears;
  if (ageAtEnd > DEFAULT_VALUES.MAX_AGE_AT_END) {
    const maxTerm = DEFAULT_VALUES.MAX_AGE_AT_END - oldestAge;
    warnings.push(
      `El titular de más edad terminaría de pagar con ${ageAtEnd} años; muchos bancos ponen el límite en ${DEFAULT_VALUES.MAX_AGE_AT_END}. ` +
        (maxTerm >= LIMITS.MIN_TERM_YEARS ? `El plazo máximo orientativo sería de ${maxTerm} años.` : 'Será difícil conseguir financiación.')
    );
  }
}

export function validateMortgage(mortgageData: MortgageData, personalData: PersonalData): ValidationResult {
  const issues: Issues = { errors: [], warnings: [] };
  validateLoan(mortgageData, issues);
  validateLtv(mortgageData, issues);
  validateAffordability(mortgageData, personalData, issues);
  validateAge(mortgageData, personalData, issues);
  return { isValid: issues.errors.length === 0, ...issues };
}

export function calculateMortgage(
  mortgageData: MortgageData,
  personalData: PersonalData,
  optionalCosts: Partial<OptionalCosts> = {},
  isNewProperty = false,
  costOverrides: CostOverrides = {},
  taxes: PurchaseOptions['taxes'] = {}
): CalculationResult {
  const price = Math.max(0, safe(mortgageData.propertyPrice));
  const loan = Math.max(0, safe(mortgageData.loanAmount));
  const termYears = Math.max(0, safe(mortgageData.termYears));
  const effectiveRate = safe(calculateEffectiveInterestRate(mortgageData));

  const simulation = simulateLoan(loan, termYears, getRatePhases(mortgageData, termYears));
  const monthlyPayment = simulation.phases[0]?.monthlyPayment ?? 0;
  const bonusAnnualCost = Math.max(0, safe(mortgageData.bonusAnnualCost));

  const mandatoryCosts = calculateMandatoryCosts(price, loan, personalData.region, {
    isNewProperty,
    isProtectedHousing: mortgageData.isProtectedHousing,
    overrides: costOverrides,
    taxes,
  });
  const optional = calculateOptionalCosts(optionalCosts);

  const totalMandatoryCosts = sumUpfrontMandatoryCosts(mandatoryCosts);
  const totalOptionalCosts = (Object.values(optional) as number[]).reduce((sum, cost) => sum + cost, 0);
  const annualInsurance = mandatoryCosts.homeInsurance + mandatoryCosts.lifeInsurance;

  const openingCommissionCost = (loan * safe(mortgageData.openingCommission)) / 100;
  const downPayment = Math.max(0, price - loan);
  // Rent-to-own: rents already paid are discounted from the price, so less cash at signing.
  const rentCredit = mortgageData.acquisitionType === 'rentToOwn' ? Math.min(downPayment, Math.max(0, safe(mortgageData.rentCredit))) : 0;
  const cashNeeded = downPayment - rentCredit + totalMandatoryCosts + totalOptionalCosts + openingCommissionCost;

  const totalOperationCost =
    price + simulation.totalInterest + totalMandatoryCosts + totalOptionalCosts + openingCommissionCost +
    (annualInsurance + bonusAnnualCost) * termYears;

  const monthlyExtras = (annualInsurance + bonusAnnualCost) / 12;
  const realApr = aprFromCashFlows(
    loan - openingCommissionCost - mandatoryCosts.appraisalCost,
    simulation.payments.map(p => p + monthlyExtras)
  );

  const totalIncome = getTotalMonthlyIncome(personalData);
  const affordabilityRatio = totalIncome > 0 ? ((monthlyPayment + safe(personalData.monthlyDebts)) / totalIncome) * 100 : 0;

  return {
    monthlyPayment: round2(monthlyPayment),
    effectiveRate,
    phases: simulation.phases,
    schedule: simulation.schedule,
    bonusAnnualCost,
    totalInterest: simulation.totalInterest,
    totalMandatoryCosts: round2(totalMandatoryCosts),
    totalOptionalCosts: round2(totalOptionalCosts),
    openingCommissionCost: round2(openingCommissionCost),
    annualInsurance: round2(annualInsurance),
    totalOperationCost: round2(totalOperationCost),
    cashNeeded: round2(cashNeeded),
    downPayment: round2(downPayment),
    realApr,
    affordabilityRatio: round2(affordabilityRatio),
    ltvRatio: round2(loanToValue(price, loan)),
    mandatoryCosts,
    optionalCosts: optional,
  };
}

export interface EuriborScenario {
  shift: number;
  euribor: number;
  /** Payment of the variable phase (after the fixed years in a mixed loan). */
  payment: number;
  totalInterest: number;
}

/** Total interest under Euribor scenarios (variable and mixed loans; fixed ones don't change). */
export function euriborScenarios(m: MortgageData, shifts = [-1, 0, 1, 2]): EuriborScenario[] {
  return shifts.map(shift => {
    const sim = simulateMortgage(m, {}, shift);
    return {
      shift,
      euribor: round2(safe(m.euribor) + shift),
      payment: sim.phases.at(-1)?.monthlyPayment ?? 0,
      totalInterest: sim.totalInterest,
    };
  });
}

export interface Affordability {
  maxPrice: number;
  loan: number;
  payment: number;
  limitedBy: 'income' | 'savings';
  /** Cash needed at signing for `maxPrice` (down payment + purchase costs + commission). */
  cashNeeded: number;
}

/**
 * Most expensive home the user can buy: the loan is capped by the debt ratio (payment + debts <= 35 % of income)
 * and the LTV limit; if savings are given, they must cover the down payment and the purchase costs.
 * Without savings, `cashNeeded` says how much cash the result still requires.
 */
export function calculateAffordability(
  mortgageData: MortgageData,
  personalData: PersonalData,
  isNewProperty: boolean,
  costOverrides: CostOverrides = {}
): Affordability | null {
  const income = getTotalMonthlyIncome(personalData);
  const maxPayment = (income * DEFAULT_VALUES.MAX_AFFORDABILITY_RATIO) / 100 - safe(personalData.monthlyDebts);
  const termYears = mortgageData.termYears;
  if (!isPositive(maxPayment) || !(termYears >= LIMITS.MIN_TERM_YEARS && termYears <= LIMITS.MAX_TERM_YEARS)) return null;
  if (!isRegionId(personalData.region)) return null;

  // Payment per euro borrowed, from the first phase (what banks assess).
  const reference = 100000;
  const perEuro = (simulateMortgage(mortgageData, { loanAmount: reference }).phases[0]?.monthlyPayment ?? 0) / reference;
  if (!isPositive(perEuro)) return null;
  const maxLoanByIncome = maxPayment / perEuro;
  const ltv = maxLtv(mortgageData) / 100;
  const { savings } = personalData;

  const loanFor = (price: number) => Math.min(maxLoanByIncome, price * ltv);
  const cashFor = (price: number) => {
    const loan = loanFor(price);
    const costs = calculateMandatoryCosts(price, loan, personalData.region, {
      isNewProperty,
      isProtectedHousing: mortgageData.isProtectedHousing,
      overrides: costOverrides,
    });
    return price - loan + sumUpfrontMandatoryCosts(costs) + (loan * safe(mortgageData.openingCommission)) / 100;
  };

  let maxPrice = maxLoanByIncome / ltv;
  let limitedBy: Affordability['limitedBy'] = 'income';
  if (isFiniteNumber(savings)) {
    // cashFor grows with price: find the largest price the savings cover.
    const bySavings = bisect(price => cashFor(price) <= savings, 0, Math.max(maxPrice * 4, savings * 20, 1));
    if (bySavings < maxPrice) {
      maxPrice = bySavings;
      limitedBy = 'savings';
    }
  }

  maxPrice = Math.floor(maxPrice / 1000) * 1000;
  const loan = Math.floor(loanFor(maxPrice) / 100) * 100;
  return { maxPrice, loan, payment: round2(loan * perEuro), limitedBy, cashNeeded: Math.round(cashFor(maxPrice)) };
}
