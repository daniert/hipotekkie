import { useId, useState, type ReactNode } from 'react';
import { formatInput, parseSpanishNumber } from '../../utils/format';

interface NumberFieldProps {
  label: string;
  value: number | undefined;
  onChange: (value: number | undefined) => void;
  unit?: string;
  help?: ReactNode;
  error?: string;
  info?: ReactNode;
  /** Max decimals accepted and shown. */
  decimals?: number;
  min?: number;
  max?: number;
  placeholder?: string;
  /** Narrow input for short values (years, %). */
  short?: boolean;
  /** No thousands separator (calendar years). */
  plain?: boolean;
}

/** Text input with Spanish number formatting, linked label, help text and error. */
export const NumberField = ({
  label,
  value,
  onChange,
  unit,
  help,
  error,
  info,
  decimals = 0,
  plain = false,
  min,
  max,
  placeholder,
  short,
}: NumberFieldProps) => {
  const id = useId();
  // Raw text only while editing; otherwise the formatted value, so resets and presets show at once.
  const [draft, setDraft] = useState<string | null>(null);
  // An empty field that was never touched (e.g. a just-added applicant) doesn't shout yet.
  const [touched, setTouched] = useState(false);
  const isEmpty = value === undefined || Number.isNaN(value);
  const visibleError = error && (touched || !isEmpty) ? error : undefined;
  const text = draft ?? formatInput(value, decimals, !plain);

  const commit = (raw: string) => {
    setDraft(raw);
    let n = parseSpanishNumber(raw, decimals);
    if (n !== undefined) {
      n = Math.round(n * 10 ** decimals) / 10 ** decimals;
      if (max !== undefined) n = Math.min(n, max);
      if (min !== undefined && n < min) n = min;
    }
    onChange(n);
  };

  const describedBy = [visibleError ? `${id}-error` : '', help ? `${id}-help` : ''].filter(Boolean).join(' ') || undefined;

  return (
    <div>
      <div className="field-label">
        <label htmlFor={id}>{label}</label>
        {info}
      </div>
      <div className={`relative ${short ? 'max-w-44' : ''}`}>
        <input
          id={id}
          type="text"
          inputMode={decimals > 0 ? 'decimal' : 'numeric'}
          autoComplete="off"
          className={`input ${unit ? (unit.length > 2 ? 'pr-16' : 'pr-9') : ''}`}
          value={text}
          placeholder={placeholder}
          aria-invalid={visibleError ? true : undefined}
          aria-describedby={describedBy}
          onFocus={e => e.target.select()}
          onBlur={() => {
            setDraft(null);
            setTouched(true);
          }}
          onChange={e => commit(e.target.value)}
        />
        {unit && <span className="input-unit" aria-hidden="true">{unit}</span>}
      </div>
      {visibleError && <p id={`${id}-error`} className="field-error">{visibleError}</p>}
      {help && <p id={`${id}-help`} className="field-help">{help}</p>}
    </div>
  );
};
