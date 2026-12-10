import type { Results } from '../../utils/results';
import { formatEuro } from '../../utils/format';

/** Whether the bank's linked products pay for themselves. */
export const BonusVerdict = ({ bonus, years }: { bonus: NonNullable<Results['bonus']>; years: number }) => {
  const worth = bonus.net >= 0;
  return (
    <div className={`rounded-xl p-4 text-sm ${worth ? 'bg-ok-soft' : 'bg-warn-soft'}`}>
      <p className={`font-semibold ${worth ? 'text-ok' : 'text-warn'}`}>
        {worth ? 'La bonificación compensa' : 'La bonificación no compensa'}
      </p>
      <p className="mt-0.5">
        Ahorras {formatEuro(bonus.saved)} en intereses y pagas {formatEuro(bonus.cost)} por los productos vinculados en {years} años:{' '}
        {worth ? `ganas ${formatEuro(bonus.net)}.` : `pierdes ${formatEuro(-bonus.net)}.`}
      </p>
    </div>
  );
};
