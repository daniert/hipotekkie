import { useId } from 'react';
import { useMortgageStore, useResults } from '../../store/mortgage-store';
import type { LinkedProductKind } from '../../types';
import { LIMITS, LINKED_PRODUCT_PRESETS } from '../../utils/constants';
import { productYears } from '../../utils/defaults';
import { formatEuro, formatNumber } from '../../utils/format';
import { InfoTip } from '../ui/InfoTip';
import { NumberField } from '../ui/NumberField';

const KINDS = Object.keys(LINKED_PRODUCT_PRESETS) as LinkedProductKind[];

/** Inventory of the bank's linked products: add, remove, switch on and off, and see which ones pay off. */
export const LinkedProductsEditor = () => {
  const products = useMortgageStore(s => s.mortgageData.linkedProducts);
  const termYears = useMortgageStore(s => s.mortgageData.termYears);
  const add = useMortgageStore(s => s.addLinkedProduct);
  const update = useMortgageStore(s => s.updateLinkedProduct);
  const remove = useMortgageStore(s => s.removeLinkedProduct);
  const analysis = useResults().linkedProducts;
  const addId = useId();
  const used = new Set(products.map(p => p.kind));
  const full = products.length >= LIMITS.MAX_LINKED_PRODUCTS;
  const verdictOf = (id: string) => analysis?.products.find(v => v.id === id);
  const bestIds = new Set(analysis?.best.ids ?? []);
  const differs = analysis && products.some(p => p.active !== bestIds.has(p.id));

  return (
    <div>
      <p className="text-[13px] leading-snug text-muted">
        Muchos bancos rebajan el tipo por cada producto que contratas. Añade los de la oferta (o todos los que te propongan) con su rebaja y
        su coste anual: te diremos cuáles compensan y qué combinación te conviene. Activa o desactiva cada uno para comparar.
      </p>

      <div className="mt-4 flex flex-wrap items-end gap-2">
        <label htmlFor={addId} className="sr-only">Producto a añadir</label>
        <select
          id={addId}
          className="input w-auto"
          value=""
          disabled={full}
          onChange={e => e.target.value && add(e.target.value as LinkedProductKind)}
        >
          <option value="">{full ? `Máximo ${LIMITS.MAX_LINKED_PRODUCTS} productos` : '+ Añadir producto…'}</option>
          {KINDS.map(kind => (
            <option key={kind} value={kind}>
              {LINKED_PRODUCT_PRESETS[kind].name}{used.has(kind) && kind !== 'other' ? ' (ya añadido)' : ''}
            </option>
          ))}
        </select>
        {products.length === 0 && (
          <button type="button" className="btn btn-secondary" onClick={() => KINDS.filter(k => k !== 'other').forEach(add)}>
            Añadir los habituales
          </button>
        )}
      </div>

      {products.length > 0 && (
        <ul className="mt-4 space-y-3" aria-label="Productos vinculados">
          {products.map(p => {
            const v = verdictOf(p.id);
            const pays = v ? v.net >= 0 : true;
            return (
              <li key={p.id} className={`rounded-xl p-4 ${p.active ? 'bg-subtle' : 'bg-subtle opacity-70'}`} data-testid="linked-product">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="flex items-center gap-2 font-medium">
                    <input type="checkbox" checked={p.active} onChange={e => update(p.id, { active: e.target.checked })} />
                    <input
                      className="input h-9 w-56 py-1"
                      value={p.name}
                      maxLength={80}
                      aria-label="Nombre del producto"
                      onChange={e => update(p.id, { name: e.target.value })}
                    />
                  </label>
                  <button type="button" className="btn btn-danger-ghost -my-2 -mr-2" onClick={() => remove(p.id)} aria-label={`Quitar ${p.name}`}>
                    Quitar
                  </button>
                </div>
                <div className="mt-3 grid grid-cols-2 items-start gap-x-4 gap-y-3 sm:grid-cols-3">
                  <NumberField label="Rebaja del tipo" unit="puntos" decimals={2} max={5} value={p.rateReduction} onChange={n => update(p.id, { rateReduction: n ?? 0 })} />
                  <NumberField label="Coste anual" unit="€/año" max={LIMITS.MAX_AMOUNT} value={p.annualCost} onChange={n => update(p.id, { annualCost: n ?? 0 })} info={<InfoTip label="el coste anual">Lo que cobra el banco por el producto cada año. Si se paga de una vez, déjalo a 0 y usa «Pago único».</InfoTip>} />
                  <NumberField label="Pagas hoy" unit="€/año" max={LIMITS.MAX_AMOUNT} value={p.currentCost} onChange={n => update(p.id, { currentCost: n ?? 0 })} info={<InfoTip label="lo que pagas hoy">Lo que ya pagas por un producto parecido (tu seguro actual…). Solo cuenta la diferencia con el del banco.</InfoTip>} />
                  <NumberField label="Pago único" unit="€" max={LIMITS.MAX_AMOUNT} value={p.upfrontCost} onChange={n => update(p.id, { upfrontCost: n ?? 0 })} info={<InfoTip label="el pago único">Lo que pagas de una vez al firmar, por ejemplo un seguro de vida de prima única.</InfoTip>} />
                  <NumberField label="Duración" unit="años" placeholder="Todo el plazo" max={LIMITS.MAX_TERM_YEARS} value={p.years === 0 ? undefined : p.years} onChange={n => update(p.id, { years: n ?? 0 })} info={<InfoTip label="la duración">Años que dura el producto y su rebaja. Déjalo vacío si dura todo el préstamo. Al acabar, el tipo vuelve a subir.</InfoTip>} />
                </div>
                {v && (
                  <p className={`mt-2 text-sm ${pays ? 'text-ok' : 'text-warn'}`}>
                    {pays ? 'Compensa' : 'No compensa'}: ahorra {formatEuro(v.saved)} de intereses y cuesta {formatEuro(v.cost)} en {productYears(p, termYears)} años
                    ({v.net >= 0 ? `ganas ${formatEuro(v.net)}` : `pierdes ${formatEuro(-v.net)}`}).
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {analysis && (
        <div className={`mt-4 rounded-xl p-4 text-sm ${differs ? 'bg-warn-soft' : 'bg-ok-soft'}`} role="status">
          {analysis.best.ids.length === 0 ? (
            <p><strong>Ninguna combinación compensa:</strong> te sale mejor no contratar ningún producto y pedir el tipo sin bonificar.</p>
          ) : (
            <p>
              <strong>Combinación recomendada:</strong>{' '}
              {products.filter(p => bestIds.has(p.id)).map(p => p.name).join(', ')}. Ganas {formatEuro(analysis.best.net)} frente a no contratar nada
              (rebaja de {formatNumber(products.filter(p => bestIds.has(p.id)).reduce((t, p) => t + p.rateReduction, 0), 2)} puntos).
            </p>
          )}
          {differs ? (
            <p className="mt-1">
              Con los productos activos ahora ganas {formatEuro(analysis.currentNet)}: cambiando a la recomendada ahorras {formatEuro(analysis.improvement)} más.{' '}
              <button
                type="button"
                className="font-semibold underline"
                onClick={() => products.forEach(p => update(p.id, { active: bestIds.has(p.id) }))}
              >
                Aplicar la recomendada
              </button>
            </p>
          ) : (
            <p className="mt-1">Es la combinación que tienes activa.</p>
          )}
        </div>
      )}
    </div>
  );
};
