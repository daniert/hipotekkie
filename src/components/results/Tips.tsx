import { useState } from 'react';
import type { Tip } from '../../utils/advice';
import { formatEuro } from '../../utils/format';

const VISIBLE = 2;

/** Negotiation tips as short headlines; the reasoning opens on demand. */
export const Tips = ({ tips }: { tips: Tip[] }) => {
  const [showAll, setShowAll] = useState(false);
  if (tips.length === 0) return null;
  return (
    <section aria-labelledby="tips-title">
      <h3 id="tips-title" className="section-title">Consejos para negociar</h3>
      <ol className="space-y-2">
        {tips.map((tip, i) => (
          <li
            key={tip.id}
            className={`rounded-lg border-l-4 bg-subtle ${tip.kind === 'warning' ? 'border-warn' : 'border-accent'} ${!showAll && i >= VISIBLE ? 'hidden' : ''}`}
          >
            <details>
              <summary className="flex flex-col gap-0.5 rounded-r-lg px-3 py-2.5 hover:bg-line/40">
                <span className="text-sm font-semibold">{tip.title}</span>
                {tip.saving !== undefined && tip.saving > 0 && (
                  <span className="text-sm font-semibold text-ok">Ahorro estimado: {formatEuro(tip.saving)}</span>
                )}
                <span className="text-xs text-muted underline underline-offset-2">Por qué</span>
              </summary>
              <p className="px-3 pb-3 text-sm">{tip.why}</p>
            </details>
          </li>
        ))}
      </ol>
      {tips.length > VISIBLE && (
        <button type="button" className="btn btn-ghost mt-1 -ml-2" aria-expanded={showAll} onClick={() => setShowAll(s => !s)}>
          {showAll ? 'Ver menos' : `Ver todos (${tips.length})`}
        </button>
      )}
    </section>
  );
};
