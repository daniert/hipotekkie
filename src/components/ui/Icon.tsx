export const Icon = ({ d, className = 'size-5' }: { d: string; className?: string }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} aria-hidden="true">
    <path strokeLinecap="round" strokeLinejoin="round" d={d} />
  </svg>
);

/** Brand mark: a house whose door is a percent sign, on the accent tile. public/favicon.svg scaled 1/16 — keep both in sync. */
export const Logo = ({ className = 'size-10' }: { className?: string }) => (
  <svg className={className} viewBox="0 0 32 32" aria-hidden="true">
    <rect width="32" height="32" rx="8" className="fill-accent" />
    <rect x="20.625" y="7.5" width="2.75" height="4.75" rx="0.5" className="fill-on-accent" />
    <path
      d="M16 5.75 6.25 13.75v11.125a1.625 1.625 0 0 0 1.625 1.625h16.25a1.625 1.625 0 0 0 1.625-1.625V13.75z"
      className="fill-on-accent"
    />
    <g className="fill-accent">
      <circle cx="13.125" cy="17.25" r="1.875" />
      <circle cx="18.875" cy="22.5" r="1.875" />
      <rect x="15" y="14.75" width="2" height="10.25" rx="1" transform="rotate(35 16 19.875)" />
    </g>
  </svg>
);
