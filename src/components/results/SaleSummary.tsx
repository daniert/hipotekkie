import { plusvaliaCoefficients } from '../../utils/sale';
import { useMortgageStore } from '../../store/mortgage-store';
import type { CalculationResult, MortgageData, SaleData, SaleResult } from '../../types';
import type { CombinedResult } from '../../utils/sale';
import { isFiniteNumber } from '../../utils/math';
import { VAT_RATE } from '../../utils/constants';
import { formatEuro, formatPercent } from '../../utils/format';
import { LabelWithTip, Row } from '../ui/Row';

/** Ignore suggested loan cuts smaller than this (€). */
const MIN_LOAN_CUT = 100;

interface Props {
  sale: SaleResult;
  saleData: SaleData;
  combined: CombinedResult | null;
  purchase: CalculationResult | null;
  mortgageData: MortgageData;
  /** The user's own savings, without the sale. */
  savings: number;
}

/** What is left from selling the current home, and how it fits with the purchase. */
export const SaleSummary = ({ sale, saleData, combined, purchase, mortgageData, savings }: Props) => {
  const setMortgageData = useMortgageStore(s => s.setMortgageData);
  const price = mortgageData.propertyPrice;
  const ownSavings = isFiniteNumber(savings) ? savings : 0;
  const canLowerLoan = combined && combined.loanNeeded < mortgageData.loanAmount - MIN_LOAN_CUT;

  return (
    <section aria-labelledby="sale-title" className="space-y-3">
      <h3 id="sale-title" className="section-title">Venta de tu vivienda</h3>

      <div className="rounded-xl bg-subtle p-4">
        <p className="text-sm text-muted">Te queda limpio de la venta</p>
        <p className={`text-3xl font-semibold tracking-tight tabular-nums ${sale.netProceeds < 0 ? 'text-bad' : ''}`}>{formatEuro(sale.netProceeds)}</p>
        <p className="mt-1 text-sm text-muted">
          De {formatEuro(saleData.salePrice)}, se van {formatEuro(sale.totalSaleCosts)} en gastos e impuestos
          {saleData.outstandingMortgage > 0 && ` y ${formatEuro(saleData.outstandingMortgage)} en cancelar la hipoteca`}.
        </p>
      </div>

      {sale.netProceeds < 0 && (
        <p role="alert" className="rounded-lg bg-bad-soft px-3 py-2 text-sm font-medium text-bad">
          La venta no cubre la hipoteca pendiente y los gastos: tendrías que poner {formatEuro(-sale.netProceeds)}.
        </p>
      )}

      {combined && purchase && (
        <div>
          <h4 className="text-sm font-semibold">Venta + compra</h4>
          <dl className="divide-y divide-line">
            {ownSavings > 0 && <Row label="Tus ahorros" value={formatEuro(ownSavings)} />}
            <Row label="Neto de la venta" value={formatEuro(sale.netProceeds)} />
            <Row label="Dinero que necesitas al comprar" value={`− ${formatEuro(purchase.cashNeeded)}`} />
            <Row
              label={combined.balance >= 0 ? 'Te sobra' : 'Te falta'}
              value={<span className={combined.balance >= 0 ? 'text-ok' : 'text-bad'}>{formatEuro(Math.abs(combined.balance))}</span>}
              strong
            />
          </dl>

          <div className="mt-2 space-y-2 text-sm">
            {combined.breakEvenSalePrice !== null && (
              <p className="rounded-lg bg-subtle px-3 py-2">
                Precio mínimo de venta para cubrir la compra con la nueva hipoteca simulada:{' '}
                <strong className="font-semibold tabular-nums">{formatEuro(combined.breakEvenSalePrice)}</strong>
                {saleData.salePrice > 0 && (
                  <span className="text-muted">
                    {' '}({combined.breakEvenSalePrice <= saleData.salePrice
                      ? `margen para negociar: ${formatEuro(saleData.salePrice - combined.breakEvenSalePrice)}`
                      : `${formatEuro(combined.breakEvenSalePrice - saleData.salePrice)} más de lo que pides`})
                  </span>
                )}
              </p>
            )}
            {canLowerLoan && (
              <div className="rounded-lg bg-accent-soft px-3 py-2">
                <p>
                  Si metes todo en la compra, te basta un préstamo de unos{' '}
                  <strong className="font-semibold tabular-nums">{formatEuro(combined.loanNeeded)}</strong> en vez de{' '}
                  {formatEuro(mortgageData.loanAmount)}
                  {price > 0 && ` (${formatPercent((combined.loanNeeded / price) * 100, 0)} del precio)`}.
                </p>
                <button type="button" className="btn btn-secondary mt-2" onClick={() => setMortgageData({ loanAmount: combined.loanNeeded })}>
                  Usar ese importe en la hipoteca
                </button>
              </div>
            )}
            <p className="text-[13px] leading-snug text-muted">
              Si firmas la compra antes de cobrar la venta, el banco puede pedirte un préstamo puente o una hipoteca de cambio de casa.
            </p>
          </div>
        </div>
      )}

      <details className="disclosure">
        <summary>
          <span>Gastos e impuestos de la venta: <span className="tabular-nums">{formatEuro(sale.totalSaleCosts)}</span></span>
        </summary>
        <div className="disclosure-body">
          <dl className="divide-y divide-line">
            {sale.agencyCommission > 0 && (
              <Row label={`Inmobiliaria (${formatPercent(saleData.agencyCommissionRate, 1)} + IVA del ${VAT_RATE} %)`} value={formatEuro(sale.agencyCommission)} />
            )}
            {sale.earlyRepaymentFee > 0 && <Row label="Comisión por amortización anticipada" value={formatEuro(sale.earlyRepaymentFee)} />}
            {sale.cancellationCosts > 0 && <Row label="Cancelación registral de la hipoteca" value={formatEuro(sale.cancellationCosts)} />}
            <Row label="Certificado energético y otros" value={formatEuro(sale.otherCosts)} />
            <Row label="Plusvalía municipal" value={formatEuro(sale.plusvalia)} />
            <Row
              label={
                <LabelWithTip
                  term="el IRPF de la venta"
                  tip="Ganancia = venta − gastos de venta − (precio de compra + sus gastos + mejoras). Tributa del 19 al 30 % por tramos. Si reinviertes en tu nueva vivienda habitual, la parte reinvertida queda exenta. Por prudencia no se restan la comisión por amortización anticipada ni la cancelación de la hipoteca, cuya deducción es discutible."
                >
                  IRPF de la ganancia
                </LabelWithTip>
              }
              value={formatEuro(sale.incomeTax)}
            />
          </dl>
          <dl className="mt-3 divide-y divide-line rounded-lg bg-subtle px-3 py-1">
            <Row label={sale.capitalGain >= 0 ? 'Ganancia patrimonial' : 'Pérdida patrimonial'} value={formatEuro(Math.abs(sale.capitalGain))} />
            {sale.exemptRatio > 0 && <Row label="Exenta por reinversión" value={formatPercent(sale.exemptRatio * 100, 0)} />}
            <Row label="Base que tributa" value={formatEuro(sale.taxableGain)} />
          </dl>
          {sale.plusvaliaCalc && (
            <p className="mt-3 text-sm">
              {sale.plusvaliaCalc.method === 'none'
                ? 'Plusvalía municipal: no la pagas porque vendes por menos de lo que compraste (pide que lo acrediten).'
                : `Plusvalía municipal (${sale.plusvaliaCalc.years} años): método objetivo ${formatEuro(sale.plusvaliaCalc.objective)}, método real ${formatEuro(sale.plusvaliaCalc.real)}. ` +
                  `Pagas el ${sale.plusvaliaCalc.method === 'real' ? 'real' : 'objetivo'}, el más bajo. Se paga al ayuntamiento en los 30 días siguientes a la venta.`}
              {plusvaliaCoefficients().unverified && ' Coeficientes de 2026 pendientes de confirmar en el BOE: tómalo como estimación.'}
            </p>
          )}
        </div>
      </details>

      <section aria-labelledby="sale-tax-title" className="rounded-xl bg-subtle p-4 text-sm">
        <h4 id="sale-tax-title" className="font-semibold">Lo que pagarás a Hacienda en la renta de {sale.taxReturnYear}</h4>
        <p className="mt-1 text-muted">No afecta a la hipoteca, pero tenlo apartado: la ganancia de la venta se declara y se paga en la declaración de la renta del año siguiente (de abril a junio).</p>
        {sale.over65Exempt ? (
          <p className="mt-2 font-medium text-ok">Nada: con 65 años o más, la ganancia por vender tu vivienda habitual está exenta.</p>
        ) : (
          <>
            <dl className="mt-2 divide-y divide-line">
              {sale.taxByOwner.map(o => (
                <Row key={o.label} label={`${o.label} (${formatPercent(o.share, 0)} de la vivienda)`} value={`${formatEuro(o.tax)} · base ${formatEuro(o.taxable)}`} />
              ))}
              {sale.taxByOwner.length > 1 && <Row label="Total" value={formatEuro(sale.incomeTax)} strong />}
            </dl>
            {sale.exemptRatio > 0 && sale.exemptRatio < 1 && (
              <p className="mt-2">Reinviertes solo el {formatPercent(sale.exemptRatio * 100, 0)} de lo que obtienes (precio menos hipoteca pendiente): el resto de la ganancia tributa. Tienes 2 años para reinvertir.</p>
            )}
            {sale.abatementRatio > 0 && (
              <p className="mt-2">Por haberla comprado antes de 1995, los coeficientes de abatimiento eliminan el {formatPercent(sale.abatementRatio * 100, 0)} de la ganancia (límite vitalicio de 400.000 € de ventas).</p>
            )}
          </>
        )}
        {sale.foralTerritory && (
          <p className="mt-2 rounded-lg bg-warn-soft px-3 py-2 text-warn">País Vasco y Navarra tienen su propio IRPF con otra escala del ahorro: aquí se usa la estatal como aproximación. Consulta tu hacienda foral.</p>
        )}
        <p className="mt-2 text-[12px] text-muted">Orientativo, con la escala del ahorro estatal (19 % a 30 %). Fuentes: Ley 35/2006 del IRPF, arts. 33.4.b, 35, 38 y DT 9ª; RD 439/2007, art. 41.</p>
      </section>
    </section>
  );
};
