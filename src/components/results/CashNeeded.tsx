import type { CalculationResult, RegionalTaxData } from '../../types';
import { formatEuro, formatPercent } from '../../utils/format';
import { Row } from '../ui/Row';
import { TaxNote } from './TaxNote';

interface Props {
  result: CalculationResult;
  region: RegionalTaxData;
  isNewProperty: boolean;
  /** Savings minus cash needed; null when the user gave no savings. */
  savingsGap: number | null;
}

export const CashNeeded = ({ result, region, isNewProperty, savingsGap }: Props) => (
  <section aria-labelledby="cash-title">
    <h3 id="cash-title" className="section-title">Dinero que necesitas al comprar</h3>
    <dl className="divide-y divide-line">
      <Row label={`Entrada (${formatPercent(100 - result.ltvRatio, 0)} del precio)`} value={formatEuro(result.downPayment)} />
      <Row label="Impuestos y gastos de compra" value={formatEuro(result.totalMandatoryCosts)} />
      {result.openingCommissionCost > 0 && <Row label="Comisión de apertura" value={formatEuro(result.openingCommissionCost)} />}
      {result.totalOptionalCosts > 0 && <Row label="Otros gastos" value={formatEuro(result.totalOptionalCosts)} />}
      <Row label="Total al firmar" value={formatEuro(result.cashNeeded)} strong />
    </dl>
    <TaxNote region={region} isNewProperty={isNewProperty} />
    {savingsGap !== null && (
      <p className={`mt-3 rounded-lg px-3 py-2 text-sm font-medium ${savingsGap >= 0 ? 'bg-ok-soft text-ok' : 'bg-bad-soft text-bad'}`}>
        {savingsGap >= 0 ? `Tus ahorros te llegan: te sobran ${formatEuro(savingsGap)}.` : `Te faltan ${formatEuro(-savingsGap)} de ahorros.`}
      </p>
    )}
  </section>
);
