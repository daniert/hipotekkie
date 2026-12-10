import type { MortgageData } from '../../types';
import type { Results } from '../../utils/results';
import { INTEREST_TYPE_LABELS } from '../../utils/constants';
import { formatEuro, formatPercent } from '../../utils/format';
import { DataTable } from './DataTable';

type Props = Pick<Results, 'terms' | 'rateTypes' | 'scenarios'> & { mortgageData: MortgageData };

const shiftLabel = (shift: number) =>
  shift === 0 ? '(actual)' : `(${shift > 0 ? '+' : '−'}${Math.abs(shift)} punto${Math.abs(shift) === 1 ? '' : 's'})`;

/** Same loan with other terms, other rate types and other Euribor values. */
export const Comparisons = ({ terms, rateTypes, scenarios, mortgageData: m }: Props) => (
  <>
    <details className="disclosure">
      <summary><span>Comparar plazos</span></summary>
      <div className="disclosure-body">
        <DataTable
          caption="Cuota e intereses según el plazo"
          columns={['Plazo', 'Cuota', 'Intereses']}
          rows={terms.map(t => ({
            key: t.years,
            current: t.current,
            cells: [`${t.years} años${t.current ? ' (actual)' : ''}`, formatEuro(t.payment, 2), formatEuro(t.totalInterest)],
          }))}
        />
      </div>
    </details>

    <details className="disclosure">
      <summary><span>Fija, variable o mixta</span></summary>
      <div className="disclosure-body">
        <p className="text-[13px] leading-snug text-muted">
          Con tu TIN fijo ({formatPercent(m.interestRate)}), Euríbor {formatPercent(m.euribor, 3)} + diferencial {formatPercent(m.spread)} y{' '}
          {m.fixedYears} años fijos en la mixta. Cambia el tipo de interés del formulario para ajustar cada valor.
        </p>
        <div className="mt-2">
          <DataTable
            caption="Comparativa de tipos de hipoteca"
            columns={['Hipoteca', 'Cuota inicial', 'Intereses']}
            rows={rateTypes.map(r => ({
              key: r.type,
              current: r.current,
              cells: [`${r.label}${r.current ? ' (actual)' : ''}`, formatEuro(r.payment, 2), formatEuro(r.totalInterest)],
            }))}
          />
        </div>
        {scenarios && (
          <>
            <p className="mt-4 text-sm font-semibold">
              Si el Euríbor cambia (tu hipoteca {INTEREST_TYPE_LABELS[m.interestType].toLowerCase()})
            </p>
            <DataTable
              caption="Escenarios de Euríbor"
              columns={['Euríbor', m.interestType === 'mixed' ? 'Cuota tras el fijo' : 'Cuota', 'Intereses']}
              rows={scenarios.map(s => ({
                key: s.shift,
                current: s.shift === 0,
                cells: [`${formatPercent(s.euribor, 2)} ${shiftLabel(s.shift)}`, formatEuro(s.payment, 2), formatEuro(s.totalInterest)],
              }))}
            />
            <p className="mt-2 text-[13px] leading-snug text-muted">
              Cada fila supone que el Euríbor se queda en ese valor todo el plazo. Nadie sabe cómo evolucionará.
            </p>
          </>
        )}
      </div>
    </details>
  </>
);
