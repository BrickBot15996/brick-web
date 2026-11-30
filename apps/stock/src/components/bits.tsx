import { Glyph } from '../lib/icons';
import { STATUS_LABEL } from '../lib/data';
import type { Bucket, Status } from '../lib/data';

/** The status lamp: Available solid and lit, In use a yellow ring, Broken faint, In shipment a dashed ring. */
export function StatusLamp({ status }: { status: Status }) {
  return <i className={`lamp lamp--${status}`} aria-hidden="true" />;
}

/** Sum of a part's buckets per status, only the statuses that have pieces. */
export function statusTotals(buckets: Bucket[]): { status: Status; quantity: number }[] {
  const m = new Map<Status, number>();
  for (const b of buckets) m.set(b.status, (m.get(b.status) ?? 0) + b.quantity);
  return (['available', 'in_use', 'broken', 'in_shipment'] as Status[]).filter((s) => (m.get(s) ?? 0) > 0).map((s) => ({ status: s, quantity: m.get(s)! }));
}

/** "12 total: 7 available, 3 in use, 1 broken, 1 in shipment" for screen readers. */
export function describeBuckets(total: number, buckets: Bucket[]): string {
  if (total === 0) return '0 total';
  return `${total} total: ${statusTotals(buckets).map((t) => `${t.quantity} ${STATUS_LABEL[t.status].toLowerCase()}`).join(', ')}`;
}

/** Where a part lives, for the one-line meta: the place of its largest bucket (ties: the earlier status), then " +N" for N other places. Null when no place is noted. */
export function placeOf(buckets: Bucket[]): string | null {
  const order = ['available', 'in_use', 'broken', 'in_shipment'];
  const placed = buckets.filter((b) => b.location && b.quantity > 0).sort((x, y) => y.quantity - x.quantity || order.indexOf(x.status) - order.indexOf(y.status));
  if (placed.length === 0) return null;
  const top = placed[0].location!;
  const others = new Set(placed.map((b) => b.location!)).size - 1;
  return others > 0 ? `${top} +${others}` : top;
}

/** The 22px segmented bar: one segment per status that has pieces, its count printed inside, flex-grow = count, 28px minimum. */
export function StatusBar({ buckets, total }: { buckets: Bucket[]; total: number }) {
  if (total === 0) return <div className="sbars sbars--empty" aria-hidden="true" />;
  return (
    <div className="sbars" aria-hidden="true">
      {statusTotals(buckets).map((t) => <i key={t.status} className={`sbars__seg sbars__seg--${t.status}`} style={{ flexGrow: t.quantity }}>{t.quantity}</i>)}
    </div>
  );
}

/** −/+ buttons, 48px each, in a container whose radius the buttons nest in (concentric). */
export function Stepper({ label, onMinus, onPlus, minusDisabled, plusDisabled }: { label: string; onMinus: () => void; onPlus: () => void; minusDisabled?: boolean; plusDisabled?: boolean }) {
  return (
    <span className="step" role="group" aria-label={label}>
      <button type="button" className="step__b" aria-label={`One less ${label}`} disabled={minusDisabled} onClick={onMinus}><Glyph name="minus" /></button>
      <button type="button" className="step__b" aria-label={`One more ${label}`} disabled={plusDisabled} onClick={onPlus}><Glyph name="plus" /></button>
    </span>
  );
}

/** A whole-number field that reads as the big count: tap it to type a number, or use the steppers beside it. */
export function CountInput({ value, onChange, label, max }: { value: number; onChange: (n: number) => void; label: string; max?: number }) {
  return (
    <input
      className="count" inputMode="numeric" pattern="[0-9]*" aria-label={label} value={value}
      onFocus={(e) => e.currentTarget.select()}
      onChange={(e) => {
        const digits = e.target.value.replace(/\D/g, '').slice(0, 7);
        const n = digits === '' ? 0 : Number(digits);
        onChange(max != null ? Math.min(n, max) : n);
      }}
    />
  );
}
