import type { LegalNotice } from '../../utils/legal';

const STYLE = {
  required: { box: 'bg-bad-soft', title: 'text-bad', badge: 'Obligatorio' },
  warning: { box: 'bg-warn-soft', title: 'text-warn', badge: 'Revisa' },
  info: { box: 'bg-subtle', title: '', badge: 'A tener en cuenta' },
} as const;

/** Who has to sign the purchase, the mortgage and the sale. */
export const LegalNotices = ({ notices }: { notices: LegalNotice[] }) => {
  if (notices.length === 0) return null;
  return (
    <section aria-labelledby="legal-title" className="space-y-2">
      <h3 id="legal-title" className="section-title">Quién tiene que firmar</h3>
      <ul className="space-y-2">
        {notices.map(n => (
          <li key={n.id} className={`rounded-xl p-3 text-sm ${STYLE[n.level].box}`} data-testid="legal-notice">
            <p className={`font-semibold ${STYLE[n.level].title}`}>
              <span className="mr-1.5 rounded bg-surface/60 px-1.5 py-0.5 text-[11px] uppercase tracking-wide">{STYLE[n.level].badge}</span>
              {n.scope === 'sale' ? 'Venta · ' : ''}{n.title}
            </p>
            <p className="mt-1">{n.text}</p>
            <p className="mt-1 text-[12px] text-muted">
              Fuente: <a className="underline" href={n.source.url} target="_blank" rel="noreferrer">{n.source.label}</a>. Orientativo: confírmalo con el notario.
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
};
