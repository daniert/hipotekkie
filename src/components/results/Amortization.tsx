import type { AmortizationYear } from '../../types';
import { formatEuro } from '../../utils/format';
import { DataTable } from './DataTable';

const W = 300;
const H = 110;

/** Yearly split between interest and principal. The chart is decorative: the table holds the data. */
export const Amortization = ({ schedule }: { schedule: AmortizationYear[] }) => {
  if (schedule.length === 0) return null;
  const max = Math.max(...schedule.map(y => y.interest + y.principal));
  const bw = W / schedule.length;
  return (
    <details className="disclosure">
      <summary><span>Cuadro de amortización</span></summary>
      <div className="disclosure-body">
        <figure>
          <svg viewBox={`0 0 ${W} ${H}`} className="h-28 w-full" aria-hidden="true">
            {schedule.map((y, i) => {
              const ih = (y.interest / max) * H;
              const ph = (y.principal / max) * H;
              return (
                <g key={y.year}>
                  <rect x={i * bw + 0.5} y={H - ph} width={Math.max(bw - 1, 0.5)} height={ph} className="fill-chart-b" />
                  <rect x={i * bw + 0.5} y={H - ph - ih} width={Math.max(bw - 1, 0.5)} height={ih} className="fill-chart-a" />
                </g>
              );
            })}
          </svg>
          <figcaption className="mt-2 flex flex-wrap gap-x-4 text-xs text-muted">
            <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-chart-a" />Intereses</span>
            <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-chart-b" />Capital amortizado</span>
            <span className="ml-auto">Año 1 → {schedule.length}</span>
          </figcaption>
        </figure>
        <div className="mt-3 max-h-64 overflow-y-auto">
          <DataTable
            small
            caption="Amortización anual: intereses, capital y deuda pendiente"
            columns={['Año', 'Intereses', 'Capital', 'Pendiente']}
            rows={schedule.map(y => ({
              key: y.year,
              cells: [y.year, formatEuro(y.interest), formatEuro(y.principal), formatEuro(y.balance)],
            }))}
          />
        </div>
      </div>
    </details>
  );
};
