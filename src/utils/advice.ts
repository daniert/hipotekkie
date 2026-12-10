import type { CalculationResult, MortgageData, PersonalData } from '../types';
import { DEFAULT_VALUES, THRESHOLDS } from './constants';
import { extraEquityNeeded, getOldestAge, maxLtv, simulateMortgage } from './calculations';
import { formatEuro, formatNumber, formatPercent } from './format';
import { isFiniteNumber, isPositive, safe } from './math';

/** 1 = act first, 3 = nice to have. */
export type TipPriority = 1 | 2 | 3;

export interface Tip {
  id: string;
  priority: TipPriority;
  kind: 'negotiate' | 'warning';
  title: string;
  /** Why it matters for this user, with their own figures. */
  why: string;
  /** Estimated saving over the life of the loan, when it can be computed. */
  saving?: number;
}

export interface AdviceInput {
  mortgageData: MortgageData;
  /** With the sale proceeds already counted as savings, if there is a sale. */
  personalData: PersonalData;
  result: CalculationResult;
}

type Rule = (input: AdviceInput & { oldestAge: number }) => Tip | null;

const interest = (m: MortgageData, changes?: Partial<MortgageData>) => simulateMortgage(m, changes).totalInterest;

/** Reference first-phase TIN a well-negotiated mortgage of this type would get today. */
function marketRate(m: MortgageData): number {
  return m.interestType === 'variable' ? safe(m.euribor) + DEFAULT_VALUES.TYPICAL_SPREAD : DEFAULT_VALUES.TYPICAL_FIXED_RATE;
}

const DEBT_RANGE = `${DEFAULT_VALUES.COMFORTABLE_DEBT_RATIO}-${DEFAULT_VALUES.MAX_AFFORDABILITY_RATIO} %`;

/** The easiest concession to obtain. */
const openingCommissionRule: Rule = ({ result }) =>
  result.openingCommissionCost > 0
    ? {
        id: 'opening-commission',
        priority: 1,
        kind: 'negotiate',
        title: 'Pide quitar la comisión de apertura',
        why: `Te cuesta ${formatEuro(result.openingCommissionCost)} al firmar. Hoy la mayoría de bancos la eliminan si se lo pides, sobre todo si tienes otra oferta. Es lo más fácil de conseguir.`,
        saving: result.openingCommissionCost,
      }
    : null;

const rateAboveMarketRule: Rule = ({ mortgageData: m, result }) => {
  const market = marketRate(m);
  const diff = result.effectiveRate - market;
  if (diff < THRESHOLDS.RATE_GAP_MIN) return null;
  const lowered = m.interestType === 'variable' ? { spread: safe(m.spread) - diff } : { interestRate: m.interestRate - diff };
  const saving = interest(m) - interest(m, lowered);
  const what = m.interestType === 'variable'
    ? `Euríbor + ${formatPercent(safe(m.spread))} de diferencial (las buenas ofertas rondan Euríbor + ${formatPercent(DEFAULT_VALUES.TYPICAL_SPREAD)})`
    : `un tipo ${m.interestType === 'mixed' ? 'fijo inicial' : 'fijo'} del ${formatPercent(result.effectiveRate)} (las buenas ofertas rondan ${formatPercent(market)})`;
  return {
    id: 'rate-above-market',
    priority: diff >= THRESHOLDS.RATE_GAP_HIGH ? 1 : 2,
    kind: 'negotiate',
    title: 'Pide un tipo de interés más bajo',
    why: `Tienes ${what}; es una referencia orientativa, no un dato oficial. Conseguir ese nivel te ahorraría unos ${formatEuro(saving)} en intereses. ` +
      'Pide a 2 o 3 bancos la FEIN (Ficha Europea de Información Normalizada, la oferta por escrito que el banco debe respetar) y enséñalas: es tu mejor argumento.',
    saving,
  };
};

/** LTV above what banks finance: needs more equity before negotiating anything. */
const ltvTooHighRule: Rule = ({ mortgageData: m, result }) => {
  const limit = maxLtv(m);
  if (result.ltvRatio <= limit) return null;
  return {
    id: 'ltv-too-high',
    priority: 1,
    kind: 'warning',
    title: `Aporta ${formatEuro(extraEquityNeeded(m))} más de entrada`,
    why: `Pides el ${formatPercent(result.ltvRatio, 0)} del precio y los bancos suelen financiar hasta el ${limit} %. Sin bajar al ${limit} % casi nadie te la concederá, ` +
      'salvo con el aval ICO (menores de 36 o familias con hijos, con límite de ingresos) o una garantía adicional (otra vivienda o un avalista).',
  };
};

const affordabilityHighRule: Rule = ({ mortgageData: m, result }) => {
  if (result.affordabilityRatio <= DEFAULT_VALUES.MAX_AFFORDABILITY_RATIO) return null;
  return {
    id: 'affordability-high',
    priority: 1,
    kind: 'warning',
    title: 'La cuota se come demasiado de tus ingresos',
    why: `Destinas el ${formatPercent(result.affordabilityRatio, 0)} de tus ingresos a la cuota; los bancos no suelen aceptar más del ${DEBT_RANGE}. ` +
      `Opciones: más entrada, un plazo algo más largo${m.termYears < 35 ? '' : ' (ya está cerca del máximo)'} o añadir otro titular.`,
  };
};

/** Low LTV and comfortable ratio: leverage. */
const strongProfileRule: Rule = ({ mortgageData: m, result }) =>
  result.ltvRatio <= THRESHOLDS.STRONG_PROFILE_LTV && result.affordabilityRatio <= DEFAULT_VALUES.COMFORTABLE_DEBT_RATIO && isPositive(m.loanAmount)
    ? {
        id: 'strong-profile',
        priority: 2,
        kind: 'negotiate',
        title: 'Tu perfil es muy atractivo: úsalo',
        why: `Pides solo el ${formatPercent(result.ltvRatio, 0)} del precio y la cuota es el ${formatPercent(result.affordabilityRatio, 0)} de tus ingresos. Para el banco eres poco riesgo, así que puedes exigir mejor tipo con menos productos vinculados.`,
      }
    : null;

/** Does the rate cut pay for the linked products? */
const bonusRule: Rule = ({ mortgageData: m }) => {
  const saving = bonusSaving(m);
  if (!saving || !isPositive(saving.cost)) return null;
  const { saved, cost, net } = saving;
  return net < 0
    ? {
        id: 'bonus-not-worth',
        priority: 1,
        kind: 'negotiate',
        title: 'Las bonificaciones te salen caras',
        why: `Bajar ${formatNumber(m.bonusRateReduction, 2)} puntos el tipo te ahorra unos ${formatEuro(saved)} de intereses, pero los productos vinculados cuestan ${formatEuro(cost)} en todo el plazo. Pierdes ${formatEuro(-net)}: pide el tipo sin vincular o productos más baratos.`,
        saving: -net,
      }
    : {
        id: 'bonus-worth',
        priority: 3,
        kind: 'negotiate',
        title: 'Las bonificaciones compensan, pero revísalas',
        why: `Te ahorran unos ${formatEuro(net)} netos en todo el plazo. Comprueba cada año el precio de los seguros vinculados: si suben, puede dejar de compensar.`,
      };
};

/** Linked life insurance: usually much cheaper outside the bank. */
const linkedInsuranceRule: Rule = ({ mortgageData: m, result }) =>
  result.mandatoryCosts.lifeInsurance > 0
    ? {
        id: 'linked-insurance',
        priority: 2,
        kind: 'negotiate',
        title: 'Compara el seguro de vida fuera del banco',
        why: `Calculamos unos ${formatEuro(result.mandatoryCosts.lifeInsurance)} al año. El del banco suele costar bastante más que uno externo. Por ley puedes contratarlo con otra aseguradora${isPositive(m.bonusRateReduction) ? ': calcula si la bonificación que te dan compensa el sobrecoste' : ', aunque el banco te lo ofrezca'}.`,
      }
    : null;

/** Shorter term if the budget allows it. */
const shorterTermRule: Rule = ({ mortgageData: m, result, oldestAge }) => {
  const shorter = m.termYears - THRESHOLDS.SHORTER_TERM_STEP;
  if (shorter < THRESHOLDS.SHORTER_TERM_MIN || result.affordabilityRatio <= 0) return null;
  if (oldestAge + m.termYears > DEFAULT_VALUES.MAX_AGE_AT_END) return null; // the age tip takes over
  if (m.interestType === 'mixed' && shorter <= m.fixedYears) return null;
  const short = simulateMortgage(m, { termYears: shorter });
  const payment = short.phases[0]?.monthlyPayment ?? 0;
  const ratio = (payment / result.monthlyPayment) * result.affordabilityRatio;
  if (!isPositive(payment) || ratio > DEFAULT_VALUES.COMFORTABLE_DEBT_RATIO) return null;
  const saving = interest(m) - short.totalInterest;
  if (saving < THRESHOLDS.SHORTER_TERM_MIN_SAVING) return null;
  const retires = oldestAge + m.termYears > THRESHOLDS.RETIREMENT_AGE && oldestAge + shorter <= THRESHOLDS.RETIREMENT_AGE;
  return {
    id: 'shorter-term',
    priority: 3,
    kind: 'negotiate',
    title: `Valora un plazo de ${shorter} años`,
    why: `La cuota subiría a ${formatEuro(payment)} (${formatPercent(ratio, 0)} de tus ingresos, aún cómodo) y pagarías unos ${formatEuro(saving)} menos de intereses.${retires ? ' Además acabarías de pagar antes de jubilarte.' : ''}`,
    saving,
  };
};

/** Age at the end of the loan close to the bank's limit. */
const ageRule: Rule = ({ mortgageData: m, oldestAge }) => {
  const ageAtEnd = oldestAge + m.termYears;
  if (ageAtEnd <= THRESHOLDS.AGE_WARNING_AT_END) return null;
  const maxTerm = DEFAULT_VALUES.MAX_AGE_AT_END - oldestAge;
  if (ageAtEnd > DEFAULT_VALUES.MAX_AGE_AT_END) {
    const canShorten = maxTerm >= THRESHOLDS.SHORTER_TERM_STEP;
    return {
      id: 'age-over-limit',
      priority: 1,
      kind: 'warning',
      title: canShorten ? `Pide un plazo de ${maxTerm} años como máximo` : 'Por edad, es difícil que te den hipoteca',
      why: `Terminarías con ${ageAtEnd} años y la mayoría de bancos no pasan de ${DEFAULT_VALUES.MAX_AGE_AT_END}. ` +
        (canShorten
          ? 'Calcula con ese plazo: la cuota subirá, comprueba que sigue siendo asumible.'
          : 'Valora añadir un titular más joven o pedir menos dinero.'),
    };
  }
  return {
    id: 'age-at-end',
    priority: 2,
    kind: 'warning',
    title: 'Acabarías de pagar cerca del límite de edad',
    why: `Terminarías con ${ageAtEnd} años; muchos bancos no pasan de ${DEFAULT_VALUES.MAX_AGE_AT_END}. Puede que te ofrezcan menos plazo o peores condiciones: tenlo previsto antes de negociar.`,
  };
};

/** Variable rate: exposure to Euribor. */
const variableRiskRule: Rule = ({ mortgageData: m }) =>
  m.interestType !== 'fixed'
    ? {
        id: 'variable-risk',
        priority: 3,
        kind: 'warning',
        title: m.interestType === 'mixed' ? 'Pregunta también por fijo' : 'Pregunta también por fijo o mixto',
        why: m.interestType === 'mixed'
          ? `Desde el año ${m.fixedYears + 1} pagarás Euríbor + diferencial: si el Euríbor sube un punto, tu cuota sube con él. Pide también la oferta a fijo para comparar el coste total.`
          : 'Con variable, si el Euríbor sube un punto, tu cuota sube con él. Pide la oferta a fijo y mixta del mismo banco para comparar: a veces la diferencia es pequeña y te quitas el riesgo.',
      }
    : null;

/** Not enough cash for the purchase, or room for more equity. */
const savingsRule: Rule = ({ mortgageData: m, personalData: p, result }) => {
  const { savings } = p;
  if (!isFiniteNumber(savings)) return null;
  const gap = savings - result.cashNeeded;
  const extra = extraEquityNeeded(m);
  if (gap < 0) {
    return {
      id: 'savings-short',
      priority: 1,
      kind: 'warning',
      title: `Te faltan ${formatEuro(-gap)} para comprar`,
      why: `Necesitas ${formatEuro(result.cashNeeded)} al firmar (entrada + impuestos y gastos) y tienes ${formatEuro(savings)}. El banco no financia los impuestos: resuélvelo antes de negociar.` +
        (extra > 0 ? ` Ojo: si además el banco te pide más entrada, te faltarían ${formatEuro(-gap + extra)} en total.` : ''),
    };
  }
  if (gap > result.cashNeeded * THRESHOLDS.EXTRA_SAVINGS_SHARE && result.ltvRatio > THRESHOLDS.STRONG_PROFILE_LTV) {
    return {
      id: 'savings-extra',
      priority: 3,
      kind: 'negotiate',
      title: 'Podrías aportar más entrada',
      why: `Te sobrarían ${formatEuro(gap)}. Aportar parte (dejando un colchón) baja el % financiado, y por debajo del 60-70 % los bancos suelen mejorar el tipo.`,
    };
  }
  return null;
};

const rules: Rule[] = [
  openingCommissionRule,
  rateAboveMarketRule,
  ltvTooHighRule,
  affordabilityHighRule,
  strongProfileRule,
  bonusRule,
  linkedInsuranceRule,
  shorterTermRule,
  ageRule,
  variableRiskRule,
  savingsRule,
];

/**
 * Interest saved by the bonus rate cut vs what the linked products cost over the term.
 * Null when there is no bonus.
 */
export function bonusSaving(m: MortgageData): { saved: number; cost: number; net: number } | null {
  const cost = safe(m.bonusAnnualCost) * m.termYears;
  if (!isPositive(m.bonusRateReduction)) return null;
  const saved = interest(m, { bonusRateReduction: 0 }) - interest(m);
  return { saved, cost, net: saved - cost };
}

/** Applies every rule and returns the tips sorted by priority, then by saving. */
export function getAdvice(input: AdviceInput): Tip[] {
  const withAge = { ...input, oldestAge: getOldestAge(input.personalData) };
  return rules
    .map(rule => rule(withAge))
    .filter((tip): tip is Tip => tip !== null)
    .sort((a, b) => a.priority - b.priority || (b.saving ?? 0) - (a.saving ?? 0));
}
