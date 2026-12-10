import { useMortgageStore } from '../../store/mortgage-store';
import type { BenefitsResult } from '../../utils/benefits';
import { formatEuro } from '../../utils/format';

/** Advantages the buyers may have by personal situation or type of home, deduced from their data. */
export const BenefitsPanel = ({ benefits, isNewProperty }: { benefits: BenefitsResult; isNewProperty: boolean }) => {
  const toggle = useMortgageStore(s => s.toggleBenefit);
  const applicable = benefits.regional.filter(r => r.applies && r.saving > 0);
  const others = benefits.regional.filter(r => !r.applies || r.saving === 0);
  if (applicable.length === 0 && benefits.national.length === 0 && others.length === 0) return null;

  return (
    <section aria-labelledby="benefits-title" className="space-y-2">
      <h3 id="benefits-title" className="section-title">Ventajas que podrías tener</h3>
      {applicable.map(r => (
        <div key={r.benefit.id} className="rounded-xl bg-ok-soft p-3 text-sm" data-testid="benefit">
          <p className="font-semibold text-ok">{r.benefit.label}: ahorras unos {formatEuro(r.saving)} de {isNewProperty ? 'AJD' : 'ITP'}</p>
          <p className="mt-1">{r.benefit.conditions} Según tus datos, cumples las condiciones.</p>
          <label className="mt-2 flex items-center gap-2 font-medium">
            <input type="checkbox" checked={r.applied} onChange={e => toggle(r.benefit.id, e.target.checked)} />
            Aplicarlo en el cálculo
          </label>
          <p className="mt-1 text-[12px] text-muted">{r.benefit.article}. Comprueba los requisitos exactos (renta, plazos, mantener la vivienda) antes de contar con ello.</p>
        </div>
      ))}
      {benefits.national.map(n => (
        <div key={n.id} className="rounded-xl bg-accent-soft p-3 text-sm" data-testid="benefit">
          <p className="font-semibold">{n.title}</p>
          <p className="mt-1">{n.text}</p>
          <p className="mt-1 text-[12px] text-muted">Fuente: <a className="underline" href={n.source.url} target="_blank" rel="noreferrer">{n.source.label}</a></p>
        </div>
      ))}
      {others.length > 0 && (
        <details className="disclosure">
          <summary><span>Otras ventajas de tu comunidad ({others.length})</span></summary>
          <div className="disclosure-body">
            <ul className="space-y-2 text-sm">
              {others.map(r => (
                <li key={r.benefit.id}>
                  <strong>{r.benefit.label}.</strong> {r.benefit.conditions}{' '}
                  <span className="text-muted">{r.applies ? '(no rebaja este impuesto en tu caso)' : '(con tus datos no aplica)'}</span>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-[12px] text-muted">
              Fuente: <a className="underline" href={benefits.source.url} target="_blank" rel="noreferrer">{benefits.source.label}</a>. Solo vivienda habitual.
            </p>
          </div>
        </details>
      )}
    </section>
  );
};
