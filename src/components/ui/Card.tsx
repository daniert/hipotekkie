import { useId, useState, type ReactNode } from 'react';
import { Icon } from './Icon';
import { useViewStore } from '../../store/view-store';

interface CardProps {
  title: string;
  subtitle?: string;
  icon: string;
  children: ReactNode;
  action?: ReactNode;
}

const CardIcon = ({ d }: { d: string }) => (
  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent" aria-hidden="true">
    <Icon d={d} />
  </span>
);

export const Card = ({ title, subtitle, icon, children, action }: CardProps) => {
  const headingId = useId();
  return (
    <section className="card" aria-labelledby={headingId}>
      <div className="card-header">
        <CardIcon d={icon} />
        <div className="min-w-0 flex-1">
          <h2 id={headingId} className="card-title">{title}</h2>
          {subtitle && <p className="text-sm text-muted">{subtitle}</p>}
        </div>
        {action}
      </div>
      <div className="card-body">{children}</div>
    </section>
  );
};

interface CollapsibleCardProps extends Omit<CardProps, 'action'> {
  /** Short state shown next to the title while closed, e.g. "1.200 €". */
  summary?: ReactNode;
  /** Initial state only: afterwards the user owns it. */
  defaultOpen?: boolean;
}

/** Optional section: a card that opens and closes, with its current total in the header. */
export const CollapsibleCard = ({ title, subtitle, icon, children, summary, defaultOpen = false }: CollapsibleCardProps) => {
  const headingId = useId();
  const [open, setOpen] = useState(defaultOpen);
  // In a tab the section is already chosen: show it open, without a second click.
  const inTab = useViewStore(s => s.view) === 'tabs';
  if (inTab) {
    const badge = summary !== undefined && <span className="shrink-0 rounded-full bg-subtle px-3 py-1 text-sm font-medium tabular-nums">{summary}</span>;
    return <Card title={title} subtitle={subtitle} icon={icon} action={badge}>{children}</Card>;
  }
  return (
    <section className="card" aria-labelledby={headingId}>
      <details className="card-disclosure" open={open} onToggle={e => setOpen(e.currentTarget.open)}>
        <summary className="card-header rounded-2xl pb-5 hover:bg-subtle/60 sm:pb-6">
          <CardIcon d={icon} />
          <span className="min-w-0 flex-1">
            <span id={headingId} className="card-title block" role="heading" aria-level={2}>{title}</span>
            {subtitle && <span className="block text-sm text-muted">{subtitle}</span>}
          </span>
          {summary !== undefined && (
            <span className="hidden shrink-0 rounded-full bg-subtle px-3 py-1 text-sm font-medium tabular-nums sm:inline">{summary}</span>
          )}
          <span className="chevron text-muted" aria-hidden="true" />
        </summary>
        <div className="card-body pt-0">{children}</div>
      </details>
    </section>
  );
};
