import { useEffect, useState } from 'react';
import type { CalculationResult, MortgageData } from '../../types';
import type { Verdict } from '../../utils/results';
import { DEFAULT_VALUES } from '../../utils/constants';
import { formatEuro, formatPercent } from '../../utils/format';
import { Icon } from '../ui/Icon';
import { ICONS } from '../ui/icons';
import { LabelWithTip } from '../ui/Row';
import { TONE_CLASSES, levelClass } from './tones';

export const TAE_TIP =
  'Tasa anual equivalente: el coste anual del préstamo con intereses, comisión de apertura, tasación, los seguros que indicas y los productos vinculados. ' +
  'No incluye los impuestos de compra. Es una estimación: la TAE de la FEIN de cada banco solo incluye los gastos que ese banco exige.';

/** One short sentence for screen readers, announced only once the figures settle. */
const LiveSummary = ({ text }: { text: string }) => {
  const [announced, setAnnounced] = useState(text);
  useEffect(() => {
    const timer = window.setTimeout(() => setAnnounced(text), 500);
    return () => window.clearTimeout(timer);
  }, [text]);
  return <p className="sr-only" aria-live="polite" aria-atomic="true">{announced}</p>;
};

interface Props {
  result: CalculationResult;
  verdict: Verdict;
  mortgageData: MortgageData;
}

/** The answer at a glance: payment, verdict and the three figures that matter most. */
export const PaymentSummary = ({ result, verdict, mortgageData }: Props) => {
  const nextPhase = result.phases[1];
  const payment = formatEuro(result.monthlyPayment, 2);
  return (
    <div>
      <LiveSummary text={`Cuota mensual ${payment}. TAE estimada ${formatPercent(result.realApr)}. ¿Te la darían? ${verdict.label}.`} />
      <div className="rounded-2xl bg-accent-soft p-5 sm:p-6">
        <p className="text-sm font-medium text-muted">Cuota mensual</p>
        <p className="mt-0.5 text-[2.75rem] leading-tight font-semibold tracking-tight tabular-nums">{payment}</p>
        <p className="mt-1 text-sm text-muted">
          TIN {formatPercent(result.effectiveRate)} · {mortgageData.termYears} años
        </p>
        {nextPhase && (
          <p className="mt-1 text-sm text-muted">
            Desde el año {nextPhase.fromYear}: <strong className="font-semibold text-fg">{formatEuro(nextPhase.monthlyPayment, 2)}</strong> al mes
            (TIN {formatPercent(nextPhase.rate)}, si el Euríbor no cambia)
          </p>
        )}
        {result.annualInsurance > 0 && (
          <p className="mt-1 text-sm text-muted">+ unos {formatEuro(result.annualInsurance / 12)} al mes de seguros de hogar y vida</p>
        )}
        <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-semibold ${TONE_CLASSES[verdict.tone]}`}>
            <Icon d={verdict.tone === 'green' ? ICONS.check : ICONS.alert} className="size-4" />
            ¿Te la darían? {verdict.label}
          </span>
          <span className="text-sm">{verdict.text}</span>
        </div>
      </div>

      <dl className="mt-3 grid grid-cols-3 gap-2">
        <div className="rounded-xl border border-line p-3">
          <dt className="text-xs text-muted">Necesitas al firmar</dt>
          <dd className="mt-0.5 text-lg font-semibold tabular-nums">{formatEuro(result.cashNeeded)}</dd>
        </div>
        <div className="rounded-xl border border-line p-3">
          <dt className="text-xs text-muted">Endeudamiento</dt>
          <dd className={`mt-0.5 text-lg font-semibold tabular-nums ${levelClass(result.affordabilityRatio, DEFAULT_VALUES.COMFORTABLE_DEBT_RATIO, DEFAULT_VALUES.MAX_AFFORDABILITY_RATIO)}`}>
            {formatPercent(result.affordabilityRatio, 1)}
          </dd>
        </div>
        <div className="rounded-xl border border-line p-3">
          <dt className="text-xs text-muted">
            <LabelWithTip term="la TAE estimada" tip={TAE_TIP}>TAE estimada</LabelWithTip>
          </dt>
          <dd className="mt-0.5 text-lg font-semibold tabular-nums">{formatPercent(result.realApr)}</dd>
        </div>
      </dl>
    </div>
  );
};
