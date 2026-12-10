import { useEffect, useState } from 'react';
import { useResults } from '../../store/mortgage-store';
import { formatEuro } from '../../utils/format';
import { Icon } from '../ui/Icon';
import { ICONS } from '../ui/icons';
import { TONE_CLASSES } from './tones';
import { focusFirstInvalidField } from './focus';

/** True while the element with this id is on screen. */
function useOnScreen(id: string) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const target = document.getElementById(id);
    if (!target || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry?.isIntersecting ?? false));
    observer.observe(target);
    return () => observer.disconnect();
  }, [id]);
  return visible;
}

const Kpi = ({ label, value }: { label: string; value: string }) => (
  <span className="min-w-0">
    <span className="block truncate text-xs text-muted">{label}</span>
    <span className="block truncate text-base font-semibold tabular-nums">{value}</span>
  </span>
);

const BAR = 'fixed inset-x-0 bottom-0 z-40 border-t px-4 pt-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] shadow-[0_-4px_16px_rgb(0_0_0/0.08)] xl:hidden';

/** Small screens: the key figures stay visible and lead to the full results. */
export const MobileSummaryBar = () => {
  const { result, verdict } = useResults();
  const resultsVisible = useOnScreen('resultados');

  if (!result || !verdict) {
    return (
      <div className={`${BAR} flex items-center justify-between gap-3 border-warn/40 bg-warn-soft text-warn`}>
        <p className="text-sm font-semibold">Faltan datos para calcular</p>
        <button type="button" className="btn btn-secondary min-h-10" onClick={focusFirstInvalidField}>Revisar</button>
      </div>
    );
  }

  const content = (
    <>
      <Kpi label="Cuota" value={formatEuro(result.monthlyPayment, 2)} />
      <Kpi label="Al firmar" value={formatEuro(result.cashNeeded)} />
      <span className="min-w-0">
        <span className="block text-xs text-muted">¿Te la darían?</span>
        <span className={`mt-0.5 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-sm font-semibold ${TONE_CLASSES[verdict.tone]}`}>
          {verdict.label}
        </span>
      </span>
    </>
  );
  const grid = 'grid grid-cols-[1.15fr_1fr_auto] items-center gap-3';

  return resultsVisible ? (
    <div className={`${BAR} ${grid} border-line bg-surface/95 backdrop-blur`}>{content}</div>
  ) : (
    <a
      href="#resultados"
      className={`${BAR} grid grid-cols-[1.15fr_1fr_auto_auto] items-center gap-3 border-line bg-surface/95 text-fg no-underline backdrop-blur hover:text-fg`}
    >
      {content}
      <span className="flex size-9 items-center justify-center rounded-full bg-accent text-on-accent">
        <Icon d={ICONS.arrowDown} className="size-4" />
        <span className="sr-only">Ver resultados</span>
      </span>
    </a>
  );
};
