import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from 'react';

interface InfoTipProps {
  /** Accessible name of the term being explained, e.g. "la TAE". */
  label: string;
  children: ReactNode;
}

const WIDTH = 272;
const MARGIN = 8;

/** Fixed position next to the button, kept inside the viewport (and out of any scroll box). */
function place(button: HTMLElement): CSSProperties {
  const r = button.getBoundingClientRect();
  const width = Math.min(WIDTH, window.innerWidth - 2 * MARGIN);
  const left = Math.min(Math.max(r.left + r.width / 2 - width / 2, MARGIN), window.innerWidth - width - MARGIN);
  const below = r.top < 160;
  return below
    ? { left, width, top: r.bottom + MARGIN }
    : { left, width, bottom: window.innerHeight - r.top + MARGIN };
}

/**
 * "i" button with an explanation. Opens on hover, focus or tap; closes on blur, Escape or
 * leaving both the button and the tip, which can itself be hovered (WCAG 1.4.13).
 */
export const InfoTip = ({ label, children }: InfoTipProps) => {
  const [style, setStyle] = useState<CSSProperties | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  const id = useId();
  const open = style !== null;

  const show = () => {
    if (button.current) setStyle(place(button.current));
  };
  const hide = () => setStyle(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && hide();
    // A fixed tip follows its button on scroll (focusing it may scroll the page), and hides if the button leaves the screen.
    const follow = () => {
      const b = button.current;
      if (!b) return;
      const r = b.getBoundingClientRect();
      if (r.bottom < 0 || r.top > window.innerHeight) hide();
      else setStyle(place(b));
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('scroll', follow, true);
    window.addEventListener('resize', follow);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', follow, true);
      window.removeEventListener('resize', follow);
    };
  }, [open]);

  return (
    <span className="relative inline-flex align-middle" onMouseEnter={show} onMouseLeave={hide}>
      <button
        ref={button}
        type="button"
        aria-label={`Qué es ${label}`}
        aria-describedby={id}
        aria-expanded={open}
        onClick={show}
        onFocus={show}
        onBlur={hide}
        className="-m-0.5 inline-flex size-6 items-center justify-center rounded-full p-0.5 text-muted hover:text-accent"
      >
        <span className="flex size-[18px] items-center justify-center rounded-full border border-current text-[11px] font-semibold leading-none">i</span>
      </button>
      <span
        id={id}
        role="tooltip"
        style={style ?? undefined}
        className={`fixed z-50 rounded-lg bg-fg px-3 py-2 text-left text-[13px] font-normal leading-snug tracking-normal text-surface normal-case shadow-lg ${open ? 'block' : 'hidden'}`}
      >
        {children}
      </span>
    </span>
  );
};
