import { useDeferredValue } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { selectInputs, useMortgageStore } from '../../store/mortgage-store';
import { compareOffers, type ComparisonMetric } from '../../utils/scenarios';
import { formatEuro, formatPercent } from '../../utils/format';

const METRICS: { key: ComparisonMetric; label: string; format: (n: number) => string }[] = [
  { key: 'monthlyPayment', label: 'Cuota', format: formatEuro },
  { key: 'apr', label: 'TAE', format: n => formatPercent(n) },
  { key: 'totalInterest', label: 'Intereses', format: formatEuro },
  { key: 'linkedCost', label: 'Productos vinculados', format: formatEuro },
  { key: 'openingCommission', label: 'Comisión de apertura', format: formatEuro },
  { key: 'cashNeeded', label: 'Dinero al firmar', format: formatEuro },
  { key: 'totalCost', label: 'Coste total', format: formatEuro },
];

/** The active home's offers side by side, best value of each row highlighted. */
export const OffersComparison = () => {
  const home = useMortgageStore(s => s.homes.find(h => h.id === s.activeHomeId));
  const activeOfferId = useMortgageStore(s => s.activeOfferId);
  const shared = useDeferredValue(useMortgageStore(useShallow(selectInputs)));
  const deferredHome = useDeferredValue(home);
  if (!deferredHome || deferredHome.offers.length < 2) return null;
  const { rows, best } = compareOffers(shared, deferredHome);
  const bestRow = rows.find(r => r.id === best.totalCost && r.valid);
  const others = rows.filter(r => r.valid && r.id !== bestRow?.id);

  return (
    <section aria-labelledby="offers-title" className="space-y-2">
      <h3 id="offers-title" className="section-title">Comparar ofertas de {deferredHome.name}</h3>
      <div className="overflow-x-auto">
        <table className="w-full text-sm tabular-nums" aria-label="Comparativa de ofertas">
          <thead>
            <tr>
              <th scope="col" className="text-left font-medium text-muted" />
              {rows.map(r => (
                <th key={r.id} scope="col" className={`px-2 py-1 text-right ${r.id === activeOfferId ? 'text-accent' : ''}`}>{r.name}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {METRICS.map(m => (
              <tr key={m.key}>
                <th scope="row" className="py-1.5 text-left font-normal text-muted">{m.label}</th>
                {rows.map(r => (
                  <td key={r.id} className={`px-2 py-1.5 text-right ${best[m.key] === r.id ? 'font-semibold text-ok' : ''}`}>
                    {r.valid ? m.format(r[m.key]) : '—'}
                    {best[m.key] === r.id && <span className="sr-only"> (la mejor)</span>}
                  </td>
                ))}
              </tr>
            ))}
            {bestRow && (
              <tr>
                <th scope="row" className="py-1.5 text-left font-normal text-muted">Ahorro de la mejor</th>
                {rows.map(r => (
                  <td key={r.id} className="px-2 py-1.5 text-right align-top">
                    {r.id === bestRow.id ? (
                      <span className="font-semibold text-ok">
                        {others.map(o => (
                          <span key={o.id} className="block">{formatEuro(o.totalCost - bestRow.totalCost)} <span className="font-normal text-muted">menos que {o.name}</span></span>
                        ))}
                      </span>
                    ) : r.valid ? (
                      <span className="text-muted">+{formatEuro(r.totalCost - bestRow.totalCost)}</span>
                    ) : '—'}
                  </td>
                ))}
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <p className="text-[12px] text-muted">En verde, la mejor oferta en cada dato. «—»: a la oferta le faltan datos o tiene alguno imposible.</p>
    </section>
  );
};
