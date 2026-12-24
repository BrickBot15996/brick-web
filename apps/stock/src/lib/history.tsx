import type { ReactNode } from 'react';
import { STATUS_LABEL } from './data';
import type { EventVerb, Status, StockEvent } from './data';

/** The filter groups of the History screen and the verbs each one stands for. */
export type VerbGroup = 'counts' | 'moves' | 'parts' | 'shipments' | 'types';
export const VERB_GROUPS: { id: VerbGroup; label: string; verbs: EventVerb[] }[] = [
  { id: 'counts', label: 'Counts', verbs: ['adjusted'] },
  { id: 'moves', label: 'Moves', verbs: ['moved'] },
  { id: 'parts', label: 'Parts', verbs: ['added', 'merged', 'edited', 'deleted'] },
  { id: 'shipments', label: 'Shipments', verbs: ['imported', 'batch_status', 'batch_deleted'] },
  { id: 'types', label: 'Types', verbs: ['type_created', 'type_renamed', 'type_deleted'] },
];

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const str = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v : null);
const rec = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const status = (s: Status | null) => (s ? STATUS_LABEL[s] : null);

export interface Line {
  /** The sentence after the member's name, with the item in bold. */
  what: ReactNode;
  /** The small tag. */
  tag: string;
}

const B = ({ children }: { children: ReactNode }) => <b>{children}</b>;

/** "Available · B1" for where pieces went; just the status when no place is noted. Old events may carry a bucket's place here, new ones the part's shelf. */
function where(s: Status | null, l: string | null): string {
  return [status(s), l].filter(Boolean).join(' · ');
}

/** One sentence per verb, from the columns each RPC fills in (see supabase/migrations/…_stock.sql). */
export function describeEvent(e: StockEvent): Line {
  const d = e.detail;
  const part = e.partName ?? 'a part';
  const q = e.quantity ?? 0;
  const label = str(d.label);
  switch (e.verb) {
    case 'added':
      return { tag: 'Added', what: q > 0
        ? <>added {q} × <B>{part}</B>{where(e.toStatus, e.toLocation) && ` · ${where(e.toStatus, e.toLocation)}`}</>
        : <>added <B>{part}</B>, no pieces yet</> };
    case 'merged': {
      const from = str(d.from_name);
      // From the edit dialog or a deleted type: two parts became one. From Add part: pieces joined an existing bucket.
      if (from) return { tag: 'Merged', what: <>merged <B>{from}</B> into <B>{part}</B>{q > 0 && ` · ${plural(q, 'piece')}`}</> };
      return { tag: 'Added', what: <>added {q} × <B>{part}</B>{where(e.toStatus, e.toLocation) && ` · ${where(e.toStatus, e.toLocation)}`}</> };
    }
    case 'adjusted': {
      const now = typeof d.to === 'number' ? ` · now ${d.to}` : '';
      const w = where(e.toStatus, e.toLocation);
      return { tag: 'Count', what: q < 0
        ? <>removed {-q} × <B>{part}</B>{w && ` from ${w}`}{now}</>
        : <>added {q} × <B>{part}</B>{w && ` to ${w}`}{now}</> };
    }
    case 'moved': {
      const bits: string[] = [];
      const [fs, ts] = [status(e.fromStatus), status(e.toStatus)];
      if (fs && ts && e.fromStatus !== e.toStatus) bits.push(`${fs} → ${ts}`);
      else if (ts && !fs) bits.push(`to ${ts}`);
      else if (fs && !ts) bits.push(`from ${fs}`);
      else if (ts) bits.push(ts);
      const [fl, tl] = [e.fromLocation, e.toLocation];
      if (fl && tl && fl !== tl) bits.push(`${fl} → ${tl}`);
      else if (tl && !fl) bits.push(`to ${tl}`);
      else if (fl && !tl) bits.push(`from ${fl}`);
      else if (tl) bits.push(tl);
      const ft = str(d.from_type), tt = str(d.to_type);
      if (rec(d).from_type !== undefined && ft !== tt) bits.push(`type ${ft ?? 'none'} → ${tt ?? 'none'}`);
      return { tag: 'Move', what: <>moved {q} × <B>{part}</B>{bits.length > 0 && ` · ${bits.join(' · ')}`}</> };
    }
    case 'edited': {
      const b = rec(d.before), a = rec(d.after);
      const renamed = str(b.name) && str(a.name) && b.name !== a.name;
      const retyped = (str(b.type) ?? null) !== (str(a.type) ?? null);
      // The shelf is a column of the part now; events from before that have no shelf keys, so they never read as a shelf change.
      const shelfFrom = str(b.location) ?? e.fromLocation, shelfTo = str(a.location) ?? e.toLocation;
      const shelfMoved = (shelfFrom ?? null) !== (shelfTo ?? null);
      if (shelfMoved && !renamed && !retyped) {
        if (shelfTo && shelfFrom) return { tag: 'Shelf', what: <>moved <B>{part}</B> to shelf <B>{shelfTo}</B></> };
        if (shelfTo) return { tag: 'Shelf', what: <>set the shelf of <B>{part}</B> to <B>{shelfTo}</B></> };
        return { tag: 'Shelf', what: <>cleared the shelf of <B>{part}</B></> };
      }
      if (renamed && !retyped && !shelfMoved) return { tag: 'Edit', what: <>renamed <B>{String(b.name)}</B> to <B>{String(a.name)}</B></> };
      if (retyped && !renamed && !shelfMoved) return { tag: 'Edit', what: <>changed the type of <B>{part}</B> · {str(b.type) ?? 'none'} → {str(a.type) ?? 'none'}</> };
      return { tag: 'Edit', what: <>edited <B>{str(b.name) ?? part}</B>{renamed && <> to <B>{String(a.name)}</B></>}{retyped && ` · type ${str(b.type) ?? 'none'} → ${str(a.type) ?? 'none'}`}{shelfMoved && ` · shelf ${shelfTo ?? 'none'}`}</> };
    }
    case 'deleted':
      return { tag: 'Delete', what: <>deleted <B>{part}</B>{` · ${plural(q, 'piece')}`}</> };
    case 'imported': {
      const rows = typeof d.rows === 'number' ? d.rows : null;
      return { tag: 'Import', what: <>imported {label ? <B>{label}</B> : 'a shipment'}{rows != null && ` · ${plural(rows, 'part')}`}{q > 0 && ` · ${plural(q, 'piece')}`}</> };
    }
    case 'batch_status':
      return { tag: 'Shipment', what: <>marked shipment {label ? <B>{label}</B> : null}{label ? ' ' : ''}{status(e.toStatus) ?? ''}{q > 0 && ` · ${plural(q, 'piece')}`}</> };
    case 'batch_deleted':
      return { tag: 'Shipment', what: <>deleted shipment {label ? <B>{label}</B> : null}{q > 0 && ` · ${plural(q, 'piece')}`}</> };
    case 'type_created':
      return { tag: 'Type', what: <>created type <B>{str(d.name) ?? 'a type'}</B>{d.via === 'import' && ' while importing'}</> };
    case 'type_renamed':
      return { tag: 'Type', what: <>renamed type <B>{str(d.from) ?? 'a type'}</B> to <B>{str(d.name) ?? 'another name'}</B></> };
    case 'type_deleted': {
      const bits = [typeof d.untyped === 'number' && d.untyped > 0 ? `${plural(d.untyped, 'part')} now with no type` : '', typeof d.merged === 'number' && d.merged > 0 ? `${plural(d.merged, 'part')} merged` : ''].filter(Boolean);
      return { tag: 'Type', what: <>deleted type <B>{str(d.name) ?? 'a type'}</B>{bits.length > 0 && ` · ${bits.join(' · ')}`}</> };
    }
  }
}

/** The text a screen reader should get for a row, without the markup. */
export function plainEvent(who: string, line: Line): string {
  const flat = (n: ReactNode): string => (typeof n === 'string' || typeof n === 'number' ? String(n) : Array.isArray(n) ? n.map(flat).join('') : n && typeof n === 'object' && 'props' in n ? flat((n as { props: { children?: ReactNode } }).props.children) : '');
  return `${who} ${flat(line.what)}`;
}
