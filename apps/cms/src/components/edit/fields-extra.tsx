import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';
import { getPath, useForm } from '../../lib/form';
import { dateFromDmy, dateFromPartial, partialFromDate, dmyFromDate, dmyFromLocal, inputToIso, isoToInput, localFromDmy, maskDmy, ZONE } from '../../lib/dates';
import { FieldShell, Icon, describe, fid } from '@brickbot/ui';

/**
 * More fields for the same editors. Like the ones in fields.tsx they take a dotted `name`, read and write the
 * surrounding editor's form, and show errors from the module's `validate`. What each stores:
 *   NumberField      number | null          DateField      "YYYY-MM-DD" | ''      DateTimeField  ISO instant (UTC) | ''
 *   ToggleField      boolean                TagPicker      string[] of option values
 *   PartialDateField "YYYY-MM-DD" | "YYYY-MM" | "YYYY" | ''
 */

// ───────── number ─────────

const parseNumber = (t: string): number | null => {
  const s = t.trim().replace(',', '.');
  if (s === '') return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
};

/**
 * A number with an optional unit shown inside the field (€, %, min). `min`, `max` and `step` guide the browser (mobile
 * keypad, arrow keys) but never block typing: range rules belong in the module's `validate`, so the error appears
 * after the typing pause like every other field. An empty field stores null.
 */
export function NumberField({ name, label, hint, optional, unit, min, max, step = 1, placeholder, integer }: {
  name: string; label: string; hint?: ReactNode; optional?: boolean;
  /** Suffix inside the field, e.g. "€". */
  unit?: string; min?: number; max?: number; step?: number; placeholder?: string;
  /** Whole numbers only: the mobile keypad has no decimal key. */
  integer?: boolean;
}) {
  const form = useForm();
  const id = fid(name);
  const value = (getPath(form.values, name) as number | null | undefined) ?? null;
  const error = form.errors[name];
  const [text, setText] = useState(value === null ? '' : String(value));
  useHold(name, text.trim() !== '' && parseNumber(text) === null ? 'Enter a number.' : null);
  // Follow the form when it changes under us (discard, reset), but not while the typed text already means the same number.
  useEffect(() => { if (parseNumber(text) !== value) setText(value === null ? '' : String(value)); }, [value]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => setText(value === null ? '' : String(value)), [form.resets]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <FieldShell id={id} label={label} optional={optional} hint={hint} error={error}>
      <span className={`numf ${unit ? 'numf--unit' : ''}`}>
        <input id={id} className="input tnum" type="text" inputMode={integer ? 'numeric' : 'decimal'} autoComplete="off" placeholder={placeholder} aria-label={unit ? `${label} (${unit})` : undefined}
          min={min} max={max} step={step} value={text} aria-invalid={error ? true : undefined} aria-describedby={describe(id, hint, error)}
          onChange={(e) => { setText(e.target.value); form.set(name, parseNumber(e.target.value)); }} onBlur={() => form.blur(name)}
          onKeyDown={(e) => {
            if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
            e.preventDefault();
            const cur = parseNumber(text) ?? 0;
            const next = Math.round((cur + (e.key === 'ArrowUp' ? step : -step)) * 1e6) / 1e6;
            setText(String(next));
            form.set(name, next);
          }} />
        {unit && <span className="numf__unit" aria-hidden="true">{unit}</span>}
      </span>
    </FieldShell>
  );
}

// ───────── dates ─────────

/**
 * The typed, day-first control behind DateField and DateTimeField: "DD/MM/YYYY" (plus " HH:mm" with `time`), with a calendar
 * button that opens the browser's own picker. `value` and `onValue` use the native formats ("YYYY-MM-DD" or
 * "YYYY-MM-DDTHH:mm"); a half-typed or impossible date is not written to the form and says so on blur.
 */
function DmyInput({ id, name, value, onValue, time, min, max, invalid, describedBy, onBlur }: {
  id: string; name: string; value: string; onValue: (v: string) => void; time?: boolean; min?: string; max?: string;
  invalid: boolean; describedBy?: string; onBlur: () => void;
}) {
  const form = useForm();
  const toText = time ? dmyFromLocal : dmyFromDate;
  const parse = time ? localFromDmy : dateFromDmy;
  const [text, setText] = useState(toText(value));
  const native = useRef<HTMLInputElement>(null);
  // Follow the form when it changes under us (discard, reset, picker), but not while the typed text already means this value.
  useEffect(() => { if ((parse(text) ?? '') !== value) setText(toText(value)); }, [value, form.resets]); // eslint-disable-line react-hooks/exhaustive-deps
  useHold(name, text === '' ? null : typedError(text, time));
  return (
    <span className="dtf">
      <input id={id} className="input input--date tnum" type="text" inputMode="numeric" autoComplete="off" spellCheck={false}
        placeholder={time ? 'DD/MM/YYYY HH:mm' : 'DD/MM/YYYY'} value={text} aria-invalid={invalid ? true : undefined} aria-describedby={describedBy}
        onChange={(e) => {
          const next = maskDmy(e.target.value, time);
          setText(next);
          if (next === '') onValue('');
          else { const v = parse(next); if (v) onValue(v); }
        }}
        onBlur={onBlur} />
      <button type="button" className="iconbtn dtf__pick" aria-label="Open calendar" onClick={() => { try { native.current?.showPicker(); } catch { native.current?.focus(); } }}>
        <Icon name="calendar" />
      </button>
      <input ref={native} className="dtf__native" type={time ? 'datetime-local' : 'date'} min={min} max={max} value={value} tabIndex={-1} aria-hidden="true"
        onChange={(e) => { onValue(e.target.value); setText(toText(e.target.value)); }} />
    </span>
  );
}

/** Keeps the form from saving while `message` stands; lifted when the field goes away. */
function useHold(name: string, message: string | null) {
  const { hold } = useForm();
  useEffect(() => hold(name, message), [hold, name, message]);
  useEffect(() => () => hold(name, null), [hold, name]);
}

/** What a half-typed date means for the reader, shown under the field once the editor leaves it. */
const typedError = (text: string, time?: boolean) => (time ? localFromDmy(text) : dateFromDmy(text)) ? null : `Use ${time ? 'DD/MM/YYYY HH:mm' : 'DD/MM/YYYY'}, for example ${time ? '14/03/2026 10:00' : '14/03/2026'}.`;

/** A calendar date ("YYYY-MM-DD", no time zone), typed and shown as DD/MM/YYYY. */
export function DateField({ name, label, hint, optional, min, max }: {
  name: string; label: string; hint?: ReactNode; optional?: boolean; min?: string; max?: string;
}) {
  const form = useForm();
  const id = fid(name);
  const value = (getPath(form.values, name) as string | undefined) ?? '';
  const [typed, setTyped] = useState<string | null>(null);
  const error = form.errors[name] ?? typed ?? undefined;
  return (
    <FieldShell id={id} label={label} optional={optional} hint={hint} error={error}>
      <DmyInput id={id} name={name} value={value} min={min} max={max} invalid={Boolean(error)} describedBy={describe(id, hint, error)}
        onValue={(v) => { setTyped(null); form.set(name, v); }}
        onBlur={() => { const t = (document.getElementById(id) as HTMLInputElement | null)?.value ?? ''; setTyped(t === '' ? null : typedError(t)); form.blur(name); }} />
    </FieldShell>
  );
}

/** A date that may be only a month or a year: typed DD/MM/YYYY, MM/YYYY or YYYY; stores "YYYY-MM-DD", "YYYY-MM" or "YYYY". */
export function PartialDateField({ name, label, hint, optional, min, max }: {
  name: string; label: string; hint?: ReactNode; optional?: boolean; min?: string; max?: string;
}) {
  const form = useForm();
  const id = fid(name);
  const value = (getPath(form.values, name) as string | undefined) ?? '';
  const [text, setText] = useState(partialFromDate(value));
  const [bad, setBad] = useState(false);
  const native = useRef<HTMLInputElement>(null);
  useEffect(() => { if ((dateFromPartial(text) ?? '') !== value) { setText(partialFromDate(value)); setBad(false); } }, [value, form.resets]); // eslint-disable-line react-hooks/exhaustive-deps
  const unread = text.trim() === '' || dateFromPartial(text) ? null : 'Use DD/MM/YYYY, MM/YYYY or just the year, for example 14/03/2026.';
  useHold(name, unread);
  const error = form.errors[name] ?? ((bad && unread) || undefined);
  return (
    <FieldShell id={id} label={label} optional={optional} hint={hint} error={error}>
      <span className="dtf">
        <input id={id} className="input input--date tnum" type="text" inputMode="numeric" autoComplete="off" spellCheck={false} placeholder="DD/MM/YYYY" value={text}
          aria-invalid={error ? true : undefined} aria-describedby={describe(id, hint, error)}
          onChange={(e) => {
            setText(e.target.value);
            setBad(false);
            const v = dateFromPartial(e.target.value);
            if (v || !e.target.value) form.set(name, v ?? '');
          }}
          onBlur={() => {
            const v = dateFromPartial(text);
            if (v) setText(partialFromDate(v));
            setBad(!v && text.trim() !== '');
            form.blur(name);
          }} />
        <button type="button" className="iconbtn dtf__pick" aria-label="Open calendar" onClick={() => { try { native.current?.showPicker(); } catch { native.current?.focus(); } }}>
          <Icon name="calendar" />
        </button>
        <input ref={native} className="dtf__native" type="date" min={min} max={max} value={value.length === 10 ? value : ''} tabIndex={-1} aria-hidden="true"
          onChange={(e) => { form.set(name, e.target.value); setText(partialFromDate(e.target.value)); setBad(false); }} />
      </span>
    </FieldShell>
  );
}

/**
 * A date and time typed as DD/MM/YYYY HH:mm, always read and written as Bucharest time (Europe/Bucharest, EET/EEST) whatever
 * the browser's zone. Stores an ISO instant in UTC; empty stores ''. A small note under the field says which zone applies.
 */
export function DateTimeField({ name, label, hint, optional, min, max }: {
  name: string; label: string; hint?: ReactNode; optional?: boolean; min?: string; max?: string;
}) {
  const form = useForm();
  const id = fid(name);
  const iso = (getPath(form.values, name) as string | undefined) ?? '';
  const [typed, setTyped] = useState<string | null>(null);
  const error = form.errors[name] ?? typed ?? undefined;
  const note = <>{hint ? <>{hint} </> : null}<span className="field__zone">Bucharest time ({ZONE.replace('_', ' ')}).</span></>;
  return (
    <FieldShell id={id} label={label} optional={optional} hint={note} error={error}>
      <DmyInput id={id} name={name} time value={isoToInput(iso)} min={min} max={max} invalid={Boolean(error)} describedBy={describe(id, true, error)}
        onValue={(v) => { setTyped(null); form.set(name, v === '' ? '' : inputToIso(v)); }}
        onBlur={() => { const t = (document.getElementById(id) as HTMLInputElement | null)?.value ?? ''; setTyped(t === '' ? null : typedError(t, true)); form.blur(name); }} />
    </FieldShell>
  );
}

// ───────── toggle ─────────

/**
 * An on/off switch (role="switch"), space or enter toggles. The label sits beside it in plain case, the hint under.
 * Use it for a state ("Featured", "Current season"), not for choosing between two things (use SelectField).
 */
export function ToggleField({ name, label, hint }: { name: string; label: string; hint?: ReactNode }) {
  const form = useForm();
  const id = fid(name);
  const on = Boolean(getPath(form.values, name));
  const error = form.errors[name];
  return (
    <div className="field tgl">
      <div className="tgl__row">
        <button id={id} type="button" role="switch" aria-checked={on} className="tgl__btn" aria-describedby={describe(id, hint, error)} onClick={() => { form.set(name, !on); form.blur(name); }}>
          <span className="tgl__track" aria-hidden="true"><span className="tgl__knob" /></span>
        </button>
        <label className="tgl__label" htmlFor={id}>{label}</label>
      </div>
      {hint && <p className="field__hint" id={`${id}-hint`}>{hint}</p>}
      {error && <p className="field__error" id={`${id}-err`}>{error}</p>}
    </div>
  );
}

// ───────── tags ─────────

const norm = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

/**
 * Pick several from a fixed list (topics, projects). Chosen ones sit as chips you can remove; type to filter the rest,
 * arrows move, Enter adds, Backspace on an empty field removes the last chip, Escape closes the list. `max` caps the
 * count. Options come from the module (usually a query); an unknown stored value still shows, by its raw text.
 */
export function TagPicker({ name, label, hint, optional, options, placeholder = 'Type to find…', max, emptyText = 'Nothing else to add.' }: {
  name: string; label: string; hint?: ReactNode; optional?: boolean;
  options: { value: string; label: string }[];
  placeholder?: string; max?: number; emptyText?: string;
}) {
  const form = useForm();
  const id = fid(name);
  const listId = useId();
  const value = (getPath(form.values, name) as string[] | undefined) ?? [];
  const error = form.errors[name];
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [note, setNote] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const full = max !== undefined && value.length >= max;
  const labelOf = (v: string) => options.find((o) => o.value === v)?.label ?? v;

  const shown = useMemo(() => {
    const n = norm(q.trim());
    return options.filter((o) => !value.includes(o.value) && (!n || norm(o.label).includes(n)));
  }, [options, value, q]);
  useEffect(() => { setActive(0); }, [q, value.length]);
  useEffect(() => { if (open) document.getElementById(`${listId}-o${active}`)?.scrollIntoView({ block: 'nearest' }); }, [active, open, listId]);

  const add = (v: string) => {
    if (full) return;
    form.set(name, [...value, v]);
    form.blur(name);
    setQ('');
    setNote(`${labelOf(v)} added.`);
  };
  const remove = (v: string) => {
    form.set(name, value.filter((x) => x !== v));
    setNote(`${labelOf(v)} removed.`);
    input.current?.focus();
  };

  const key = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      setOpen(true);
      if (shown.length) setActive((i) => (e.key === 'ArrowDown' ? (i + 1) % shown.length : (i - 1 + shown.length) % shown.length));
    } else if (e.key === 'Enter') {
      if (open && shown[active]) { e.preventDefault(); add(shown[active].value); }
      else e.preventDefault();
    } else if (e.key === 'Escape') {
      if (open) { e.preventDefault(); e.stopPropagation(); setOpen(false); }
    } else if (e.key === 'Backspace' && q === '' && value.length) {
      remove(value[value.length - 1]);
    }
  };

  const expanded = open && !full;
  return (
    <FieldShell id={id} label={label} optional={optional} hint={hint} error={error}>
      <div className="tags" data-invalid={error ? true : undefined} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) { setOpen(false); form.blur(name); } }}>
        <ul className="tags__chips" aria-label={`${label}, chosen`}>
          {value.map((v) => (
            <li key={v} className="tagc">
              <span>{labelOf(v)}</span>
              <button type="button" className="tagc__x" aria-label={`Remove ${labelOf(v)}`} onClick={() => remove(v)}><Icon name="close" /></button>
            </li>
          ))}
        </ul>
        <input ref={input} id={id} className="tags__in" type="text" role="combobox" aria-expanded={expanded} aria-controls={listId} aria-autocomplete="list" aria-invalid={error ? true : undefined}
          aria-activedescendant={expanded && shown.length ? `${listId}-o${active}` : undefined} aria-describedby={describe(id, hint, error)}
          placeholder={full ? `Up to ${max}` : value.length ? '' : placeholder} disabled={full} autoComplete="off" spellCheck={false} value={q}
          onChange={(e) => { setQ(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)} onClick={() => setOpen(true)} onKeyDown={key} />
        <div className="tags__list" id={listId} role="listbox" aria-label={`${label} options`} hidden={!expanded}>
          {shown.map((o, i) => (
            <div key={o.value} id={`${listId}-o${i}`} role="option" aria-selected={i === active} className="tags__opt"
              onPointerMove={() => i !== active && setActive(i)} onPointerDown={(e) => e.preventDefault()} onClick={() => add(o.value)}>
              {o.label}
            </div>
          ))}
          {!shown.length && <p className="tags__empty">{q.trim() ? <>Nothing matches <b>{q.trim()}</b>.</> : emptyText}</p>}
        </div>
      </div>
      <p className="sr-only" role="status" aria-live="polite">{note}</p>
    </FieldShell>
  );
}
