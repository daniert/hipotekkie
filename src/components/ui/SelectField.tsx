import { useId, type ReactNode } from 'react';

interface Props<T extends string> {
  label: string;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
  help?: ReactNode;
}

/** Labelled native select with help text, matching NumberField. */
export function SelectField<T extends string>({ label, value, options, onChange, help }: Props<T>) {
  const id = useId();
  return (
    <div>
      <div className="field-label"><label htmlFor={id}>{label}</label></div>
      <select id={id} className="input" value={value} onChange={e => onChange(e.target.value as T)} aria-describedby={help ? `${id}-help` : undefined}>
        {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
      {help && <p id={`${id}-help`} className="mt-1.5 text-[13px] leading-snug text-muted">{help}</p>}
    </div>
  );
}
