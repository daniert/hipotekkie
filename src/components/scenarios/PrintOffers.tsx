import { useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { ShareableInputs } from '../../types';
import { getRegion } from '../../data/regional-data';
import { INTEREST_TYPE_LABELS } from '../../utils/constants';
import { productYears } from '../../utils/defaults';
import { formatEuro, formatNumber, formatPercent } from '../../utils/format';
import { computeResults } from '../../utils/results';
import { joinInputs, type SavedHome, type SavedOffer } from '../../utils/scenarios';

const Line = ({ label, value }: { label: string; value: ReactNode }) => (
  <div className="flex justify-between gap-4 border-b border-neutral-200 py-1">
    <dt className="text-neutral-600">{label}</dt>
    <dd className="text-right font-medium tabular-nums">{value}</dd>
  </div>
);

const Block = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="break-inside-avoid">
    <h3 className="mb-1 text-[11pt] font-semibold">{title}</h3>
    {children}
  </section>
);

/** One offer on its own sheet: the conditions to negotiate, what they cost and room for notes. No page numbers. */
const OfferSheet = ({ shared, home, offer, date }: { shared: ShareableInputs; home: SavedHome; offer: SavedOffer; date: string }) => {
  const inputs = joinInputs(shared, home.home, offer.offer);
  const { result, validation, linkedProducts } = computeResults(inputs);
  const m = inputs.mortgageData;
  const region = getRegion(inputs.personalData.region);
  const term = m.termYears;
  const rate =
    m.interestType === 'fixed' ? formatPercent(m.interestRate)
    : m.interestType === 'variable' ? `Euríbor + ${formatPercent(m.spread)}`
    : `${formatPercent(m.interestRate)} los ${m.fixedYears} primeros años, luego Euríbor + ${formatPercent(m.spread)}`;
  const products = m.linkedProducts;

  return (
    <article className="print-sheet text-[10pt] text-black" aria-label={`Oferta ${offer.name}`}>
      <header className="mb-4 border-b-2 border-black pb-2">
        <p className="text-[9pt] text-neutral-600">{home.name} · simulación del {date}</p>
        <h2 className="text-[18pt] font-semibold">{offer.name}</h2>
      </header>

      <div className="grid grid-cols-2 gap-x-8 gap-y-4">
        <Block title="Vivienda">
          <dl>
            <Line label="Precio" value={formatEuro(m.propertyPrice)} />
            <Line label="Tipo" value={inputs.isNewProperty ? 'Obra nueva' : 'Segunda mano'} />
            <Line label="Comunidad" value={region.name} />
            {m.isSecondHome && <Line label="Uso" value="Segunda vivienda" />}
          </dl>
        </Block>

        <Block title="Condiciones del préstamo">
          <dl>
            <Line label="Importe" value={formatEuro(m.loanAmount)} />
            {result && <Line label="Financiación" value={formatPercent(result.ltvRatio, 0)} />}
            <Line label="Plazo" value={`${term} años`} />
            <Line label={`Tipo (${INTEREST_TYPE_LABELS[m.interestType].toLowerCase()})`} value={rate} />
            {m.interestType !== 'fixed' && <Line label="Euríbor usado" value={formatPercent(m.euribor, 3)} />}
            <Line label="Comisión de apertura" value={formatPercent(m.openingCommission)} />
          </dl>
        </Block>
      </div>

      {products.length > 0 && (
        <Block title="Productos vinculados">
          <table className="mt-1 w-full tabular-nums">
            <thead className="text-left text-[9pt] text-neutral-600">
              <tr>
                <th className="py-1 font-normal">Producto</th>
                <th className="py-1 text-right font-normal">Rebaja</th>
                <th className="py-1 text-right font-normal">Coste anual</th>
                <th className="py-1 text-right font-normal">Pago único</th>
                <th className="py-1 text-right font-normal">Duración</th>
                <th className="py-1 text-right font-normal">Balance</th>
              </tr>
            </thead>
            <tbody>
              {products.map(p => {
                const v = linkedProducts?.products.find(x => x.id === p.id);
                return (
                  <tr key={p.id} className={`border-t border-neutral-200 ${p.active ? '' : 'text-neutral-500'}`}>
                    <td className="py-1">{p.name}{p.active ? '' : ' (no incluido)'}</td>
                    <td className="py-1 text-right">{formatNumber(p.rateReduction, 2)} p.</td>
                    <td className="py-1 text-right">{formatEuro(p.annualCost)}</td>
                    <td className="py-1 text-right">{formatEuro(p.upfrontCost)}</td>
                    <td className="py-1 text-right">{productYears(p, term)} años</td>
                    <td className="py-1 text-right">{v ? `${v.net >= 0 ? 'Ganas' : 'Pierdes'} ${formatEuro(Math.abs(v.net))}` : '—'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p className="mt-1 text-[8.5pt] text-neutral-600">Balance: intereses que ahorra la rebaja menos lo que cuesta el producto mientras dura.</p>
        </Block>
      )}

      {result ? (
        <div className="mt-4 grid grid-cols-2 gap-x-8 gap-y-4">
          <Block title="Lo que pagarías">
            <dl>
              {result.phases.map(ph => (
                <Line
                  key={ph.fromYear}
                  label={result.phases.length > 1 ? `Cuota años ${ph.fromYear}–${ph.toYear} (${formatPercent(ph.rate)})` : `Cuota (${formatPercent(ph.rate)})`}
                  value={`${formatEuro(ph.monthlyPayment, 2)}/mes`}
                />
              ))}
              <Line label="TAE estimada" value={formatPercent(result.realApr)} />
              <Line label="Intereses totales" value={formatEuro(result.totalInterest)} />
              {result.bonusAnnualCost > 0 && <Line label={`Productos vinculados (${term} años)`} value={formatEuro(result.bonusAnnualCost * term)} />}
              <Line label={`Seguros (${term} años)`} value={formatEuro(result.annualInsurance * term)} />
            </dl>
          </Block>
          <Block title="Al firmar y en total">
            <dl>
              <Line label="Entrada" value={formatEuro(result.downPayment)} />
              <Line label="Impuestos y gastos de compra" value={formatEuro(result.totalMandatoryCosts)} />
              <Line label="Comisión de apertura" value={formatEuro(result.openingCommissionCost)} />
              <Line label="Dinero necesario al firmar" value={formatEuro(result.cashNeeded)} />
              <Line label="Coste total de la operación" value={formatEuro(result.totalOperationCost)} />
            </dl>
          </Block>
        </div>
      ) : (
        <Block title="Faltan datos">
          <ul className="list-disc pl-5">{validation.errors.map(e => <li key={e}>{e}</li>)}</ul>
        </Block>
      )}

      <section className="mt-6 break-inside-avoid">
        <h3 className="text-[11pt] font-semibold">Notas de la negociación</h3>
        {Array.from({ length: 6 }, (_, i) => <div key={i} className="h-8 border-b border-neutral-300" />)}
      </section>

      <p className="mt-4 text-[8pt] text-neutral-500">
        Cálculo orientativo de Hipotekkie: la TAE y los gastos son estimaciones. La oferta vinculante es la FEIN del banco.
      </p>
    </article>
  );
};

/** Every offer of a home, one sheet each, for the browser's print dialog («Guardar como PDF»). Calls onDone after printing. */
export const PrintOffers = ({ shared, home, onDone }: { shared: ShareableInputs; home: SavedHome; onDone: () => void }) => {
  useEffect(() => {
    // A tick later, so the sheets are painted (and StrictMode's double effect prints once).
    const timer = window.setTimeout(() => {
      window.addEventListener('afterprint', onDone, { once: true });
      window.print();
    });
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('afterprint', onDone);
    };
  }, [onDone]);
  const date = new Date().toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' });
  return createPortal(
    <div className="print-root" aria-hidden="true">
      {home.offers.map(o => <OfferSheet key={o.id} shared={shared} home={home} offer={o} date={date} />)}
    </div>,
    document.body,
  );
};
