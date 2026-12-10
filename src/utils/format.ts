// es-ES omits the thousands separator for 4-digit numbers by default; force it for consistency.
const grouping = { useGrouping: 'always' } as unknown as Intl.NumberFormatOptions;

export const formatEuro = (amount: number, decimals = 0) =>
  `${(Number.isFinite(amount) ? amount : 0).toLocaleString('es-ES', {
    ...grouping,
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })} €`;

/** `minDecimals` below `decimals` drops trailing zeros ("80" instead of "80,0"). */
export const formatNumber = (value: number, decimals = 0, minDecimals = decimals) =>
  (Number.isFinite(value) ? value : 0).toLocaleString('es-ES', {
    ...grouping,
    minimumFractionDigits: minDecimals,
    maximumFractionDigits: decimals,
  });

// Non-breaking space so "4,11 %" never wraps between number and sign.
export const formatPercent = (value: number, decimals = 2) => `${formatNumber(value, decimals)}\u00a0%`;

/** Input formatting: thousands separators, up to `decimals` decimals. */
export const formatInput = (value: number | undefined | null, decimals: number, group = true) =>
  value == null || Number.isNaN(value)
    ? ''
    : value.toLocaleString('es-ES', { ...(group ? grouping : { useGrouping: false }), maximumFractionDigits: decimals });

/**
 * Accepts "250.000", "250000", "3,5" or "3.5". In fields that allow decimals, a single dot
 * followed by up to `decimals` digits is read as a decimal point; otherwise dots are thousands.
 */
export const parseSpanishNumber = (raw: string, decimals = 2): number | undefined => {
  let text = raw.replace(/[^\d.,-]/g, '');
  if (text === '' || text === '-') return undefined;
  if (text.includes(',')) {
    text = text.replace(/\./g, '').replace(',', '.');
  } else if (!(decimals > 0 && new RegExp(`^-?\\d+\\.\\d{1,${decimals}}$`).test(text))) {
    text = text.replace(/\./g, '');
  }
  const n = Number(text);
  return Number.isFinite(n) ? n : undefined;
};
