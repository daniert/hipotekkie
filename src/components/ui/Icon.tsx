export const Icon = ({ d, className = 'size-5' }: { d: string; className?: string }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} aria-hidden="true">
    <path strokeLinecap="round" strokeLinejoin="round" d={d} />
  </svg>
);

/** Brand mark: a house with a keyhole door, on the accent tile. Same drawing as public/favicon.svg. */
export const Logo = ({ className = 'size-10' }: { className?: string }) => (
  <svg className={className} viewBox="0 0 32 32" aria-hidden="true">
    <rect width="32" height="32" rx="9" className="fill-accent" />
    <path d="M7 15.2 16 7.8l9 7.4v9.3a1.2 1.2 0 0 1-1.2 1.2H8.2A1.2 1.2 0 0 1 7 24.5z" className="fill-on-accent" />
    <circle cx="16" cy="17.3" r="2.3" className="fill-accent" />
    <path d="M14.9 18.6h2.2l.7 4.4h-3.6z" className="fill-accent" />
  </svg>
);
