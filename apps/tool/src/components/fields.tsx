import { getIn, UNITS, type Quantity } from '@margin/engine';
import { useEffect, useId, useState, type ReactNode } from 'react';
import { useStore } from '../state/store';
import { formatNumber, fromDisplay, parseNumber, toDisplay, unitFor } from '../units';

export type Path = (string | number)[];

export function fieldKeyOf(path: Path): string {
  return path.map((p) => (typeof p === 'number' ? '*' : p)).join('.');
}

function samePath(a: Path, b: Path): boolean {
  return a.length === b.length && a.every((x, i) => x === b[i]);
}

function useIssues(path: Path): string[] {
  const { evaluation } = useStore();
  return evaluation.issues.filter((i) => samePath(i.path, path)).map((i) => i.message);
}

interface NumProps {
  path: Path;
  label: string;
  q: Quantity;
  help?: ReactNode;
  allowBlank?: boolean;
  integer?: boolean;
  /** Minimum allowed value in SI (inclusive) */
  min?: number;
  max?: number;
  placeholder?: string;
  testId?: string;
}

export function NumberField({
  path,
  label,
  q,
  help,
  allowBlank,
  integer,
  min,
  max,
  placeholder,
  testId,
}: NumProps) {
  const { design, set, dispatch } = useStore();
  const id = useId();
  const key = fieldKeyOf(path);
  const unit = unitFor(design.units, key, q);
  const raw = getIn(design, path);
  const valueSI = typeof raw === 'number' ? raw : null;
  const shown =
    valueSI === null ? '' : formatNumber(toDisplay(valueSI, q, unit), 6).replace(/,/g, '');
  const [text, setText] = useState(shown);
  const [error, setError] = useState<string | null>(null);
  const [focused, setFocused] = useState(false);
  useEffect(() => {
    if (!focused) setText(shown);
  }, [shown, focused]);
  const issues = useIssues(path);
  const units = UNITS[q];

  const commitText = (): void => {
    const n = parseNumber(text);
    if (n === null) {
      if (allowBlank) {
        setError(null);
        if (valueSI !== null) set(path, null);
      } else setError('This value is required.');
      return;
    }
    if (Number.isNaN(n)) {
      setError('Enter a number, for example 18.6.');
      return;
    }
    if (integer && !Number.isInteger(n)) {
      setError('Enter a whole number.');
      return;
    }
    const si = fromDisplay(n, q, unit);
    if (min !== undefined && si < min - 1e-12) {
      setError(
        `Must be at least ${formatNumber(toDisplay(min, q, unit))}${units.length > 1 || q === 'time' ? ` ${unitShort(q, unit)}` : ''}.`,
      );
      return;
    }
    if (max !== undefined && si > max + 1e-12) {
      setError(
        `Must be at most ${formatNumber(toDisplay(max, q, unit))}${units.length > 1 || q === 'time' ? ` ${unitShort(q, unit)}` : ''}.`,
      );
      return;
    }
    setError(null);
    if (valueSI === null || Math.abs(si - valueSI) > 1e-12 * Math.max(1, Math.abs(si)))
      set(path, si);
  };
  const msg = error ?? issues[0] ?? null;
  const helpId = `${id}-help`;
  const errId = `${id}-err`;
  return (
    <div className={`field${msg ? ' has-error' : ''}`}>
      <label htmlFor={id}>{label}</label>
      <div className="input-row">
        <input
          id={id}
          data-testid={testId}
          inputMode="decimal"
          autoComplete="off"
          value={text}
          placeholder={placeholder ?? (allowBlank ? 'not set' : '')}
          aria-invalid={msg ? true : undefined}
          aria-describedby={
            [help ? helpId : '', msg ? errId : ''].filter(Boolean).join(' ') || undefined
          }
          onFocus={() => setFocused(true)}
          onChange={(e) => setText(e.target.value)}
          onBlur={() => {
            setFocused(false);
            commitText();
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') commitText();
            if (e.key === 'Escape') {
              setText(shown);
              setError(null);
            }
          }}
        />
        {units.length > 1 ? (
          <select
            className="unit"
            aria-label={`Unit for ${label}`}
            value={unit}
            onChange={(e) =>
              dispatch({
                type: 'patch',
                ops: [{ path: ['units', 'overrides', key], value: e.target.value }],
              })
            }
          >
            {units.map((u) => (
              <option key={u.id} value={u.id}>
                {u.label}
              </option>
            ))}
          </select>
        ) : units[0]!.label ? (
          <span className="unit static">{units[0]!.label}</span>
        ) : null}
      </div>
      {help ? (
        <p className="help" id={helpId}>
          {help}
        </p>
      ) : null}
      {msg ? (
        <p className="error" id={errId} role="alert">
          {msg}
        </p>
      ) : null}
    </div>
  );
}

function unitShort(q: Quantity, unit: string): string {
  return UNITS[q].find((u) => u.id === unit)?.label ?? unit;
}

interface SelectProps<T extends string | number> {
  path: Path;
  label: string;
  options: { value: T; label: string }[];
  help?: ReactNode;
  testId?: string;
  onChange?: (v: T) => void;
}

export function SelectField<T extends string | number>({
  path,
  label,
  options,
  help,
  testId,
  onChange,
}: SelectProps<T>) {
  const { design, set } = useStore();
  const id = useId();
  const value = getIn(design, path) as T;
  const issues = useIssues(path);
  return (
    <div className={`field${issues.length ? ' has-error' : ''}`}>
      <label htmlFor={id}>{label}</label>
      <select
        id={id}
        data-testid={testId}
        value={String(value)}
        onChange={(e) => {
          const opt = options.find((o) => String(o.value) === e.target.value);
          if (!opt) return;
          if (onChange) onChange(opt.value);
          else set(path, opt.value);
        }}
      >
        {options.map((o) => (
          <option key={String(o.value)} value={String(o.value)}>
            {o.label}
          </option>
        ))}
      </select>
      {help ? <p className="help">{help}</p> : null}
      {issues[0] ? (
        <p className="error" role="alert">
          {issues[0]}
        </p>
      ) : null}
    </div>
  );
}

export function CheckField({ path, label, help }: { path: Path; label: string; help?: ReactNode }) {
  const { design, set } = useStore();
  const id = useId();
  return (
    <div className="field check">
      <input
        id={id}
        type="checkbox"
        checked={Boolean(getIn(design, path))}
        onChange={(e) => set(path, e.target.checked)}
      />
      <label htmlFor={id}>{label}</label>
      {help ? <p className="help">{help}</p> : null}
    </div>
  );
}

export function TextField({ path, label }: { path: Path; label: string }) {
  const { design, set } = useStore();
  const id = useId();
  const value = String(getIn(design, path) ?? '');
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={() => text !== value && set(path, text)}
        onKeyDown={(e) => e.key === 'Enter' && text !== value && set(path, text)}
      />
    </div>
  );
}
