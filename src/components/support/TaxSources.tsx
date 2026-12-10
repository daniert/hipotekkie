import { REGIONAL_TAX_DATA, TAX_DATA_UPDATED } from '../../data/regional-data';
import type { RegionalTaxData } from '../../types';
import { formatPercent } from '../../utils/format';

const pct = (n: number) => formatPercent(n, n % 1 === 0 ? 0 : 2);

function itpSummary(itp: RegionalTaxData['itp']) {
  const rates = itp.map(b => b.rate);
  return rates.length === 1 ? pct(rates[0] ?? 0) : `${pct(Math.min(...rates))} a ${pct(Math.max(...rates))} por tramos`;
}

const regions = Object.values(REGIONAL_TAX_DATA).sort((a, b) => a.name.localeCompare(b.name, 'es'));

export const TaxSources = () => (
  <div className="text-sm">
    <p className="text-muted">
      Tipos generales vigentes en {TAX_DATA_UPDATED}. No incluyen tipos reducidos. Si ves un dato desfasado, avísanos.
    </p>
    <div className="mt-3 overflow-x-auto">
      <table className="w-full min-w-[34rem] text-left">
        <caption className="sr-only">Impuestos aplicados y su fuente, por comunidad</caption>
        <thead>
          <tr className="text-xs text-muted">
            <th scope="col" className="py-1.5 font-medium">Comunidad</th>
            <th scope="col" className="py-1.5 pl-3 font-medium">Segunda mano</th>
            <th scope="col" className="py-1.5 pl-3 font-medium">Obra nueva</th>
            <th scope="col" className="py-1.5 pl-3 font-medium">Fuente</th>
          </tr>
        </thead>
        <tbody>
          {regions.map(region => (
            <tr key={region.name} className="border-t border-line align-top">
              <th scope="row" className="py-1.5 font-medium">{region.name}</th>
              <td className="py-1.5 pl-3 tabular-nums">ITP {itpSummary(region.itp)}</td>
              <td className="py-1.5 pl-3 tabular-nums">
                {region.newProperty.vatLabel} {pct(region.newProperty.vat)} + AJD {pct(region.newProperty.ajd)}
              </td>
              <td className="py-1.5 pl-3">
                <a href={region.source.url} target="_blank" rel="noreferrer">{region.source.label}</a>
                {!region.source.official && <span className="ml-1 text-warn">(no oficial)</span>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  </div>
);
