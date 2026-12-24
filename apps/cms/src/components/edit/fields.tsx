import { Fragment, useEffect, useId, useRef, useState } from 'react';
import { AutoTextarea, FieldShell, Icon, Tag, describe, fid } from '@brickbot/ui';
import type { ReactNode } from 'react';
import { getPath, missingIn, setPath, useForm } from '../../lib/form';
import type { Bilingual } from '../../lib/data';

import { KIND_FILTER } from './FileField';
import type { FileFieldKind } from './FileField';
import { MediaPicker } from './MediaPicker';
import { FilePreview } from './FilePreview';
import { suggestAlt, takePicked } from '../../lib/data/alt';
import { fileKind } from '../../lib/cdn';

export { ImageField } from './FileField';
export { fid } from '@brickbot/ui';

/**
 * The field set of the list → edit pattern. Each field takes a dotted `name` ("name.en", "stats.0.value") and reads
 * and writes the surrounding editor's form, so a module's editor just lists them. Labels sit above in the Label style;
 * errors and hints sit under the field; text that is not required says "Optional".
 */

export function TextField({ name, label, hint, optional, type = 'text', inputMode, placeholder, multiline, className }: {
  name: string; label: string; hint?: ReactNode; optional?: boolean; type?: 'text' | 'url' | 'email'; inputMode?: 'url' | 'text' | 'numeric'; placeholder?: string; multiline?: boolean; className?: string;
}) {
  const form = useForm();
  const id = fid(name);
  const value = (getPath(form.values, name) as string | undefined) ?? '';
  const error = form.errors[name];
  const common = {
    id, value, placeholder, 'aria-invalid': error ? true : undefined, 'aria-describedby': describe(id, hint, error),
    onChange: (e: React.ChangeEvent<HTMLInputElement & HTMLTextAreaElement>) => form.set(name, e.target.value),
    onBlur: () => form.blur(name),
  };
  return (
    <FieldShell id={id} label={label} optional={optional} hint={hint} error={error} className={className}>
      {multiline ? <AutoTextarea className="input input--area" {...common} /> : <input className="input" type={type} inputMode={inputMode ?? (type === 'url' ? 'url' : undefined)} autoComplete="off" spellCheck={type === 'text'} {...common} />}
    </FieldShell>
  );
}

/**
 * The address of a page. `saved` is the address stored now ('' or undefined for a new record) and `suggest` the one the
 * name would give. A saved address never changes by itself: a button offers the new one, and a note warns about old links.
 */
export function SlugField({ name, label = 'Page address', hint, prefix, onManualEdit, saved, suggest }: { name: string; label?: string; hint?: ReactNode; prefix?: string; onManualEdit?: () => void; saved?: string; suggest?: string }) {
  const form = useForm();
  // The suggestion is offered only after a rename: unasked, it would invite breaking old links.
  const opened = useRef(suggest);
  const id = fid(name);
  const value = (getPath(form.values, name) as string | undefined) ?? '';
  const error = form.errors[name];
  return (
    <FieldShell id={id} label={label} hint={hint} error={error}>
      <span className="slug">
        {prefix && <span className="slug__pre" aria-hidden="true">{prefix}</span>}
        <input id={id} className="input slug__in" value={value} autoComplete="off" spellCheck={false} aria-invalid={error ? true : undefined} aria-describedby={describe(id, hint, error)}
          onChange={(e) => { onManualEdit?.(); form.set(name, e.target.value); }} onBlur={() => form.blur(name)} />
      </span>
      {saved && suggest && suggest !== value && suggest !== opened.current && (
        <button type="button" className="btn btn--ghost btn--sm slug__use" onClick={() => { onManualEdit?.(); form.set(name, suggest); }}>Use “{suggest}”</button>
      )}
      {saved && value !== saved && <p className="field__warn" role="status"><Icon name="alert" /><span>Old links to this page stop working.</span></p>}
    </FieldShell>
  );
}

export function SelectField({ name, label, hint, options, placeholder, optional }: {
  name: string; label: string; hint?: ReactNode; options: { value: string; label: string }[]; placeholder?: string; optional?: boolean;
}) {
  const form = useForm();
  const id = fid(name);
  const value = (getPath(form.values, name) as string | undefined) ?? '';
  const error = form.errors[name];
  return (
    <FieldShell id={id} label={label} hint={hint} error={error} optional={optional}>
      <select id={id} className="input input--select" value={value} aria-invalid={error ? true : undefined} aria-describedby={describe(id, hint, error)}
        onChange={(e) => { form.set(name, e.target.value); form.blur(name); }}>
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </FieldShell>
  );
}

/** English and Romanian side by side, each column under its own label; a missing language is flagged on its own column. Phones stack EN above RO. */
export function BilingualField({ name, label, hint, optional, multiline, softMax, placeholder, markdown, image }: {
  name: string; label: string; hint?: ReactNode; optional?: boolean; multiline?: boolean;
  /** Alt text fields: the photo's library key. Adds a Suggest button, and a photo just picked is described on its own. */
  image?: string | null;
  /** A soft character count: it informs, it never blocks. */
  softMax?: number; placeholder?: string;
  /** Long copy that takes formatting, stored as Markdown (use BilingualMarkdownField). */
  markdown?: boolean;
}) {
  const form = useForm();
  const base = fid(name);
  const pair = (getPath(form.values, name) as Bilingual | undefined) ?? { en: '', ro: '' };
  // The gap is read from the settled values: it appears after the typing pause, on blur or on save, never mid-word.
  const gap = missingIn((getPath(form.settled, name) as Bilingual | undefined) ?? pair);
  const ai = useAltSuggest(name, image);
  return (
    <div className="field field--bi" role="group" aria-label={label} aria-describedby={hint ? `${base}-hint` : undefined}>
      <div className="bi">
        {(['en', 'ro'] as const).map((lang) => {
          const path = `${name}.${lang}`;
          const id = fid(path);
          const error = form.errors[path];
          const flagged = gap === lang && !error;
          const text = pair[lang];
          const common = {
            id, value: text, placeholder: lang === 'en' ? placeholder : undefined,
            'aria-invalid': error ? true : undefined,
            'aria-describedby': [error ? `${id}-err` : '', flagged ? `${id}-gap` : ''].filter(Boolean).join(' ') || undefined,
            'data-missing': gap === lang ? true : undefined,
            onChange: (e: React.ChangeEvent<HTMLInputElement & HTMLTextAreaElement>) => form.set(path, e.target.value),
            onBlur: () => form.blur(path),
          };
          return (
            <div className="bi__col" key={lang}>
              <div className="bi__lab">
                {lang === 'en'
                  ? <label className="field__label" htmlFor={id}>{label}<span className="sr-only">,</span> <span className="bi__lang">English</span></label>
                  : <label className="field__label" htmlFor={id}><span className="bi__again">{label}, </span><span className="bi__lang">Romanian</span></label>}
                {lang === 'en' && optional && <span className="field__opt">Optional</span>}
                {lang === 'en' && markdown && <Tag>Formatting</Tag>}
                {lang === 'en' && ai.can && <button type="button" className="field__suggest" onClick={ai.run} disabled={ai.busy} aria-describedby={ai.note ? `${base}-ai` : undefined}>{ai.busy ? 'Describing…' : pair.en.trim() || pair.ro.trim() ? 'Replace with a suggestion' : 'Suggest from photo'}</button>}
              </div>
              <div className="bi__body">
                {multiline ? <AutoTextarea className={`input input--area${markdown ? ' input--long' : ''}`} lang={lang} {...common} /> : <input className="input" lang={lang} autoComplete="off" {...common} />}
                {error && <p className="field__error" id={`${id}-err`}>{error}</p>}
                {flagged && <p className="field__gap" id={`${id}-gap`}><Icon name="alert" />{lang === 'ro' ? 'Romanian is missing.' : 'English is missing.'}</p>}
                {softMax !== undefined && (
                  <p className={`field__count tnum ${text.trim().length > softMax ? 'field__count--over' : ''}`} aria-hidden={text.trim().length <= softMax}>
                    {text.trim().length} / {softMax}{text.trim().length > softMax ? ' · try one short sentence' : ''}
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </div>
      {ai.note && <p className={`field__hint${ai.failed ? ' field__ai--err' : ''}`} id={`${base}-ai`} role="status">{ai.note}</p>}
      {hint && <p className="field__hint" id={`${base}-hint`}>{hint}</p>}
    </div>
  );
}

/** Alt text suggestions for one BilingualField (lib/data/alt.ts). */
function useAltSuggest(name: string, image: string | null | undefined) {
  const form = useForm();
  const [busy, setBusy] = useState(false);
  const [shown, setShown] = useState<Bilingual | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const can = !!image && fileKind(image) !== 'svg' && fileKind(image) !== 'video' && fileKind(image) !== 'pdf';
  const run = async (onlyIfEmpty = false) => {
    if (!image) return;
    setBusy(true); setFailed(null);
    try {
      const alt = await suggestAlt(image);
      const now = (form.get(name) as Bilingual | undefined) ?? { en: '', ro: '' };
      // A suggestion that arrives after the editor started typing never overwrites them.
      if (onlyIfEmpty && (now.en.trim() || now.ro.trim())) return;
      form.set(name, alt);
      setShown(alt);
    } catch (e) {
      setFailed(e instanceof Error ? e.message : 'No suggestion this time.');
    } finally { setBusy(false); }
  };
  useEffect(() => {
    if (!can || !image || !takePicked(image)) return;
    const now = (form.get(name) as Bilingual | undefined) ?? { en: '', ro: '' };
    if (!now.en.trim() && !now.ro.trim()) void run(true);
  }, [image]); // eslint-disable-line react-hooks/exhaustive-deps
  const cur = (form.get(name) as Bilingual | undefined) ?? { en: '', ro: '' };
  const untouched = shown && cur.en === shown.en && cur.ro === shown.ro;
  const note = failed ?? (untouched ? 'Suggested from the photo. Check it says what matters before saving.' : null);
  return { can, busy, run: () => void run(), note, failed: !!failed };
}

/**
 * Longer copy in both languages: one plain textarea per language, stored as Markdown text. A short "Formatting" tag
 * beside the label says it takes some; the hint (if any) sits under it. Use it for descriptions, never for names.
 */
export function BilingualMarkdownField(props: Omit<React.ComponentProps<typeof BilingualField>, 'multiline' | 'markdown'>) {
  return <BilingualField {...props} multiline markdown hint={props.hint ?? 'Formatting: **bold**, *italic*, lines starting with “-” make a list, [link text](https://…). A blank line starts a new paragraph.'} />;
}

/**
 * A repeatable group: add, remove (with undo), move up and down. Items fold to one line; a new one opens and takes
 * focus, one with an error opens. Items need a stable `k` (see `uid`).
 */
export function Repeater({ name, label, hint, itemLabel, addLabel, max, empty, blank, pick, summary, thumb, children }: {
  name: string; label: string; hint?: ReactNode; itemLabel: string; addLabel: string; max?: number; empty: string;
  blank: () => { k: string };
  /**
   * For a list of photos: the add button opens the media picker (several at once) instead of adding an empty row, and
   * each chosen file becomes a row built by `make`. Cancelling adds nothing.
   */
  pick?: { folders: string[]; make: (key: string) => { k: string }; kind?: FileFieldKind; tile?: 'light' | 'dark' };
  /** The item's title on its bar; empty falls back to "Card 2". */
  summary?: (index: number) => string;
  /** A media key shown beside the title. */
  thumb?: (index: number) => string | null;
  children: (index: number) => ReactNode;
}) {
  const form = useForm();
  const items = (getPath(form.values, name) as { k: string }[] | undefined) ?? [];
  const root = useRef<HTMLDivElement>(null);
  const [note, setNote] = useState('');
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
  const [gone, setGone] = useState<{ item: { k: string }; at: number } | null>(null);
  const focusNext = useRef<string | null>(null);
  const reveal = useRef<string | null>(null);
  const id = useId();
  const full = max !== undefined && items.length >= max;
  const [picking, setPicking] = useState(false);
  const error = form.errors[name];
  // An item the form has removed and undone (or discarded back) needs no undo any more.
  const undo = gone && !items.some((it) => it.k === gone.item.k) ? gone : null;

  const paths = Object.keys(form.errors);
  const bad = items.filter((_, i) => paths.some((p) => p.startsWith(`${name}.${i}.`))).map((it) => it.k).join(' ');
  useEffect(() => { if (bad) setOpen((o) => new Set([...o, ...bad.split(' ')])); }, [bad, form.invalid]);

  useEffect(() => {
    if (reveal.current) {
      const li = root.current?.querySelector<HTMLElement>(`[data-k="${reveal.current}"]`);
      reveal.current = null;
      li?.scrollIntoView({ block: 'nearest' });
      li?.querySelector<HTMLElement>('.rep__fields :is(input:not([type="file"]), textarea, select, button)')?.focus({ preventScroll: true });
    }
    if (!focusNext.current) return;
    const el = root.current?.querySelector<HTMLElement>(`[data-act="${focusNext.current}"]:not(:disabled)`);
    focusNext.current = null;
    el?.focus();
  });

  const put = (next: unknown[]) => form.update((v) => setPath(v, name, next));
  const toggle = (k: string) => setOpen((o) => { const n = new Set(o); if (!n.delete(k)) n.add(k); return n; });
  const add = (added: { k: string }[]) => {
    if (!added.length) return;
    put([...items, ...added]);
    setOpen((o) => new Set([...o, ...added.map((a) => a.k)]));
    reveal.current = added[0].k;
  };
  const swap = (i: number, to: number) => {
    const k = items[i].k;
    const arr = [...items];
    [arr[i], arr[to]] = [arr[to], arr[i]];
    put(arr);
    setNote(`${itemLabel} moved to position ${to + 1} of ${items.length}.`);
    const dir = to < i ? 'up' : 'down';
    // If the item hit the end it can't go further that way, so land on the other arrow.
    const end = (dir === 'up' && to === 0) || (dir === 'down' && to === items.length - 1);
    focusNext.current = `${k}:${end ? (dir === 'up' ? 'down' : 'up') : dir}`;
  };
  const remove = (i: number) => {
    setGone({ item: items[i], at: i });
    put(items.filter((_, j) => j !== i));
    focusNext.current = 'undo';
  };
  const restore = () => {
    if (!undo) return;
    put([...items.slice(0, undo.at), undo.item, ...items.slice(undo.at)]);
    setNote(`${itemLabel} restored.`);
    focusNext.current = `${undo.item.k}:head`;
    setGone(null);
  };
  const goneRow = undo && (
    <li className="rep__gone" key="gone">
      <span role="status">{itemLabel} {undo.at + 1} removed.</span>
      <button type="button" className="btn btn--ghost btn--sm" data-act="undo" disabled={full} onClick={restore}>Undo</button>
    </li>
  );

  return (
    <div className="field rep" role="group" aria-labelledby={`${id}-l`} ref={root}>
      <span className="field__label" id={`${id}-l`}>{label}{max !== undefined && <span className="field__opt tnum"> {items.length} of {max}</span>}</span>
      {hint && <p className="field__hint">{hint}</p>}
      {items.length === 0 && !undo && <p className="rep__empty">{empty}</p>}
      <ol className="rep__list">
        {items.map((it, i) => {
          const isOpen = open.has(it.k);
          const n = `${itemLabel.toLowerCase()} ${i + 1}`;
          const pic = thumb?.(i);
          return (
            <Fragment key={it.k}>
              {undo?.at === i && goneRow}
              <li className="rep__item" data-k={it.k} data-folded={isOpen ? undefined : ''}>
                <div className="rep__bar">
                  <button type="button" className="rep__head" data-act={`${it.k}:head`} aria-expanded={isOpen} aria-controls={`${id}-${it.k}`} onClick={() => toggle(it.k)}>
                    <Icon name="down" />
                    {pic && <span className="rep__thumb"><FilePreview value={pic} tile="dark" /></span>}
                    <span className="rep__n">{summary?.(i).trim() || `${itemLabel} ${i + 1}`}</span>
                  </button>
                  <span className="rep__btns">
                    <button type="button" className="iconbtn iconbtn--sm" data-act={`${it.k}:up`} aria-label={`Move ${n} up`} disabled={i === 0} onClick={() => swap(i, i - 1)}><Icon name="up" /></button>
                    <button type="button" className="iconbtn iconbtn--sm" data-act={`${it.k}:down`} aria-label={`Move ${n} down`} disabled={i === items.length - 1} onClick={() => swap(i, i + 1)}><Icon name="down" /></button>
                    <button type="button" className="iconbtn iconbtn--sm" aria-label={`Remove ${n}`} onClick={() => remove(i)}><Icon name="trash" /></button>
                  </span>
                </div>
                <div className="rep__fields" id={`${id}-${it.k}`} hidden={!isOpen}>{children(i)}</div>
              </li>
            </Fragment>
          );
        })}
        {undo && undo.at >= items.length && goneRow}
      </ol>
      <button type="button" className="btn btn--ghost btn--sm rep__add" data-act="add" disabled={full} onClick={() => { if (pick) setPicking(true); else add([blank()]); }}>
        <Icon name="plus" />{full ? `Up to ${max} ${label.toLowerCase()}` : addLabel}
      </button>
      {error && <p className="field__error">{error}</p>}
      <p className="sr-only" role="status">{note}</p>
      {pick && picking && (
        <MediaPicker multiple prefixes={pick.folders} kinds={KIND_FILTER[pick.kind ?? 'image']} current={null} tile={pick.tile ?? 'dark'} onClose={() => setPicking(false)}
          onPick={(keys) => {
            const room = max === undefined ? keys.length : Math.max(0, max - items.length);
            add(keys.slice(0, room).map(pick.make));
            setNote(`${Math.min(room, keys.length)} added.`);
            setPicking(false);
          }} />
      )}
    </div>
  );
}

/** A titled group of fields inside an editor. `off` greys it out and disables everything in it. */
export function Section({ id, title, note, off, offNote, children }: { id?: string; title: string; note?: ReactNode; off?: boolean; offNote?: string; children: ReactNode }) {
  const own = useId();
  const at = id ?? own;
  return (
    <fieldset className="esec" id={at} data-title={title} aria-labelledby={`${at}-t`} disabled={off}>
      <h3 className="esec__title" id={`${at}-t`} tabIndex={-1}>{title}</h3>
      {off && offNote && <p className="esec__off">{offNote}</p>}
      {note && <p className="esec__note">{note}</p>}
      <div className="esec__body">{children}</div>
    </fieldset>
  );
}

/** A calm note inside an editor, for a state the editor should explain (not an error). `warn` for something to watch out for. */
export function Callout({ warn, children }: { warn?: boolean; children: ReactNode }) {
  return <p className={`callout${warn ? ' callout--warn' : ''}`}><Icon name={warn ? 'alert' : 'info'} /><span>{children}</span></p>;
}
