import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { useViewStore } from '../../store/view-store';

export interface TabItem {
  id: string;
  label: string;
  content: ReactNode;
}


/**
 * Accessible tabs (WAI-ARIA tabs pattern: arrows, Home, End). Panels stay mounted and are only hidden, so state
 * and scroll position survive switching. With view "all" every panel is shown one after another.
 */
export const Tabs = ({ label, items, storageKey, fill = false }: { label: string; items: TabItem[]; storageKey: string; /** Tabs share the width evenly (narrow columns). */ fill?: boolean }) => {
  const view = useViewStore(s => s.view);
  const base = useId();
  const [active, setActive] = useState(() => {
    const saved = sessionStorage.getItem(storageKey);
    return items.some(i => i.id === saved) ? (saved as string) : (items[0]?.id ?? '');
  });
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const current = items.some(i => i.id === active) ? active : (items[0]?.id ?? '');

  if (view === 'all') return <div className="space-y-6">{items.map(i => <div key={i.id}>{i.content}</div>)}</div>;

  const select = (id: string, focus = false) => {
    setActive(id);
    sessionStorage.setItem(storageKey, id);
    if (focus) refs.current[items.findIndex(i => i.id === id)]?.focus();
  };
  const onKey = (e: KeyboardEvent, index: number) => {
    const next = { ArrowRight: index + 1, ArrowLeft: index - 1, Home: 0, End: items.length - 1 }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    const item = items[(next + items.length) % items.length];
    if (item) select(item.id, true);
  };

  return (
    <div>
      <div role="tablist" aria-label={label} className={`tabs sticky top-0 z-20 -mx-1 mb-4 gap-1 px-1 py-1.5 ${fill ? 'grid auto-cols-fr grid-flow-col' : 'flex flex-wrap'}`}>
        {items.map((item, i) => (
          <button
            key={item.id}
            ref={el => { refs.current[i] = el; }}
            type="button"
            role="tab"
            id={`${base}-tab-${item.id}`}
            aria-controls={`${base}-panel-${item.id}`}
            aria-selected={item.id === current}
            tabIndex={item.id === current ? 0 : -1}
            className={`tab ${fill ? 'justify-center px-2' : ''}`}
            onClick={() => select(item.id)}
            onKeyDown={e => onKey(e, i)}
          >
            {item.label}
          </button>
        ))}
      </div>
      {items.map(item => (
        <div
          key={item.id}
          role="tabpanel"
          id={`${base}-panel-${item.id}`}
          aria-labelledby={`${base}-tab-${item.id}`}
          hidden={item.id !== current}
          className="space-y-6"
        >
          {item.content}
        </div>
      ))}
    </div>
  );
};
