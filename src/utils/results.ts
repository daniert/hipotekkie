import type { CalculationResult, MortgageData, PersonalData, SaleResult, ShareableInputs, ValidationResult } from '../types';
import {
  calculateAffordability,
  calculateMortgage,
  euriborScenarios,
  getOldestAge,
  maxLtv,
  simulateMortgage,
  validateMortgage,
  type Affordability,
  type EuriborScenario,
} from './calculations';
import { bonusSaving, getAdvice, type Tip } from './advice';
import { evaluateBenefits, type BenefitsResult } from './benefits';
import { purchaseNotices, saleNotices, type LegalNotice } from './legal';
import { analyzeLinkedProducts, type LinkedProductsAnalysis } from './linked-products';
import { calculateSale, combineSaleAndPurchase, purchaseReinvestment, type CombinedResult } from './sale';
import { COMPARISON_TERMS, DEFAULT_VALUES, INTEREST_TYPES, INTEREST_TYPE_LABELS, THRESHOLDS, type InterestType } from './constants';
import { isFiniteNumber, safe } from './math';

export interface Verdict {
  label: string;
  tone: 'green' | 'amber' | 'red';
  text: string;
}

/** Would a bank grant it? `personalData.savings` must already include any sale proceeds. */
export function getVerdict({ result, validation, mortgageData, personalData }: {
  result: CalculationResult;
  validation: ValidationResult;
  mortgageData: MortgageData;
  personalData: PersonalData;
}): Verdict {
  const ratio = result.affordabilityRatio;
  const ageAtEnd = getOldestAge(personalData) + mortgageData.termYears;
  if (
    ratio > THRESHOLDS.HARD_DEBT_RATIO ||
    result.ltvRatio > maxLtv(mortgageData) + THRESHOLDS.HARD_LTV_EXCESS ||
    ageAtEnd > DEFAULT_VALUES.MAX_AGE_AT_END + THRESHOLDS.HARD_AGE_EXCESS
  ) {
    return { label: 'Difícil', tone: 'red', text: 'Con estos datos es poco probable que un banco la conceda.' };
  }
  if (isFiniteNumber(personalData.savings) && personalData.savings < result.cashNeeded) {
    return { label: 'Ajustada', tone: 'amber', text: 'El banco podría concederla, pero tus ahorros no llegan para la entrada más los gastos.' };
  }
  if (validation.warnings.length > 0 || ratio > DEFAULT_VALUES.COMFORTABLE_DEBT_RATIO) {
    return { label: 'Ajustada', tone: 'amber', text: 'Podría concederse, pero estás cerca de los límites habituales.' };
  }
  return { label: 'Viable', tone: 'green', text: 'Cumple los criterios habituales de los bancos.' };
}

export interface LoanOption {
  payment: number;
  totalInterest: number;
  current: boolean;
}

/** Usual terms plus the user's own, sorted; mixed loans only show terms longer than the fixed years. */
export function comparisonTerms(m: MortgageData): number[] {
  const usual = COMPARISON_TERMS.filter(t => t !== m.termYears && (m.interestType !== 'mixed' || t > m.fixedYears));
  return [...usual, m.termYears].sort((a, b) => a - b);
}

export function compareTerms(m: MortgageData): (LoanOption & { years: number })[] {
  return comparisonTerms(m).map(years => {
    const sim = simulateMortgage(m, { termYears: years });
    return { years, payment: sim.phases[0]?.monthlyPayment ?? 0, totalInterest: sim.totalInterest, current: years === m.termYears };
  });
}

/** The same loan as fixed, variable and mixed, with the user's rate, Euribor, spread and fixed years. */
export function compareRateTypes(m: MortgageData): (LoanOption & { type: InterestType; label: string })[] {
  return INTEREST_TYPES.map(type => {
    const sim = simulateMortgage(m, { interestType: type });
    return {
      type,
      label: INTEREST_TYPE_LABELS[type],
      payment: sim.phases[0]?.monthlyPayment ?? 0,
      totalInterest: sim.totalInterest,
      current: type === m.interestType,
    };
  });
}

/** Personal data with the sale's net proceeds counted as savings (unchanged without a sale). */
export function withSaleProceeds(personalData: PersonalData, sale: SaleResult | null): PersonalData {
  return sale ? { ...personalData, savings: safe(personalData.savings) + sale.netProceeds } : personalData;
}

export interface Results {
  validation: ValidationResult;
  /** Null when the inputs are invalid: never show figures computed from them. */
  result: CalculationResult | null;
  /** Personal data used for the verdict, tips and affordability: savings include the sale proceeds. */
  personalData: PersonalData;
  sale: SaleResult | null;
  combined: CombinedResult | null;
  /** Effective savings minus cash needed; null without savings data. */
  savingsGap: number | null;
  verdict: Verdict | null;
  tips: Tip[];
  affordability: Affordability | null;
  terms: (LoanOption & { years: number })[];
  rateTypes: (LoanOption & { type: InterestType; label: string })[];
  /** Null for fixed loans. */
  scenarios: EuriborScenario[] | null;
  bonus: ReturnType<typeof bonusSaving>;
  linkedProducts: LinkedProductsAnalysis | null;
  /** Who has to sign (marital status, co-owners, inheritance). Shown even when the figures are invalid. */
  legal: LegalNotice[];
  benefits: BenefitsResult | null;
}

const CALCULATION_ERROR = 'Error en el cálculo. Revisa los datos que has introducido.';

/** Every derived figure, from the inputs alone. The single source of truth for the results. */
/** An applicant with neither income nor age yet: just added, still being filled in. */
const isBlankApplicant = (a: { monthlyIncome: number; age: number }) => !Number.isFinite(a.monthlyIncome) && !Number.isFinite(a.age);

export function computeResults(inputs: ShareableInputs): Results {
  const { mortgageData: m, personalData: entered, optionalCosts, isNewProperty, costOverrides, saleData } = inputs;
  // Blank extra applicants don't count (and don't block the results) until something is typed in them.
  const blank = entered.applicants.filter((a, i) => i > 0 && isBlankApplicant(a));
  const raw = blank.length > 0 ? { ...entered, applicants: entered.applicants.filter(a => !blank.includes(a)) } : entered;
  let validation: ValidationResult;
  let result: CalculationResult | null = null;
  let benefits: BenefitsResult | null = null;
  try {
    validation = validateMortgage(m, raw);
    if (blank.length > 0) {
      validation = {
        ...validation,
        warnings: [...validation.warnings, blank.length === 1 ? 'Hay un titular sin datos: no cuenta hasta que indiques sus ingresos o su edad.' : `Hay ${blank.length} titulares sin datos: no cuentan hasta que indiques sus ingresos o su edad.`],
      };
    }
    benefits = evaluateBenefits(m, raw, isNewProperty);
    if (validation.isValid) result = calculateMortgage(m, raw, optionalCosts, isNewProperty, costOverrides, benefits.taxOverrides);
  } catch (error) {
    console.error('Error in calculation:', error);
    validation = { isValid: false, errors: [CALCULATION_ERROR], warnings: [] };
  }

  const saleOptions = { region: raw.region };
  const sale = saleData.enabled ? calculateSale(saleData, purchaseReinvestment(m.propertyPrice, result), saleOptions) : null;
  const personalData = withSaleProceeds(raw, sale);
  const legal = [...purchaseNotices(m, raw), ...saleNotices(saleData, raw.region)];
  const empty = { personalData, sale, combined: null, savingsGap: null, verdict: null, tips: [], affordability: null, terms: [], rateTypes: [], scenarios: null, bonus: null, linkedProducts: null, legal, benefits };
  if (!result) return { validation, result, ...empty };

  return {
    ...empty,
    validation,
    result,
    // The combination adds the proceeds itself: it takes the user's own savings.
    combined: saleData.enabled ? combineSaleAndPurchase(saleData, result, m.propertyPrice, raw.savings, saleOptions) : null,
    savingsGap: isFiniteNumber(personalData.savings) ? personalData.savings - result.cashNeeded : null,
    verdict: getVerdict({ result, validation, mortgageData: m, personalData }),
    tips: getAdvice({ mortgageData: m, personalData, result }),
    affordability: calculateAffordability(m, personalData, isNewProperty, costOverrides),
    terms: compareTerms(m),
    rateTypes: compareRateTypes(m),
    scenarios: m.interestType === 'fixed' ? null : euriborScenarios(m),
    bonus: bonusSaving(m),
    linkedProducts: analyzeLinkedProducts(m),
  };
}
