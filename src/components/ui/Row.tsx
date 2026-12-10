import type { ReactNode } from 'react';
import { InfoTip } from './InfoTip';

/** Label/value line of a <dl>. */
export const Row = ({ label, value, strong }: { label: ReactNode; value: ReactNode; strong?: boolean }) => (
  <div className={`flex items-baseline justify-between gap-3 py-1.5 text-sm ${strong ? 'font-semibold' : ''}`}>
    <dt className={strong ? '' : 'text-muted'}>{label}</dt>
    <dd className="text-right whitespace-nowrap tabular-nums">{value}</dd>
  </div>
);

/** A label followed by its explanation tip. */
export const LabelWithTip = ({ children, term, tip }: { children: ReactNode; term: string; tip: ReactNode }) => (
  <span className="inline-flex items-center gap-1">
    {children}
    <InfoTip label={term}>{tip}</InfoTip>
  </span>
);
