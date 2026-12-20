/** Item progress pure, so the build and the browser agree on every number. */

export interface ItemLite {
  id: string; kind: 'unit' | 'single'; unitPriceCents: number; quantity: number; goalCents: number;
}
export interface ItemState {
  raisedCents: number;
  /** unit items: units funded and units still to fund */
  units: number; unitsToGo: number;
  /** what is still needed, in cents (single: goal - raised; unit: unitsToGo × unit price) */
  remainingCents: number;
  pct: number;
  done: boolean;
}

export function itemState(it: ItemLite, raisedCents: number, funded: boolean): ItemState {
  const raised = Math.max(0, raisedCents);
  const units = it.kind === 'unit' ? Math.min(it.quantity, Math.floor(raised / it.unitPriceCents)) : 0;
  const unitsToGo = it.kind === 'unit' ? it.quantity - units : 0;
  const remainingCents = it.kind === 'unit' ? unitsToGo * it.unitPriceCents : Math.max(0, it.goalCents - raised);
  const pct = Math.min(100, Math.round((raised / it.goalCents) * 100));
  return { raisedCents: raised, units, unitsToGo, remainingCents, pct, done: funded || remainingCents === 0 };
}

export const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k]));

export interface Strings { fundedOf: string; of: string; toGo: string }
/** "3 of 8 funded · 5 to go" / "€520 of €1,300 · €780 to go"; `fmt` formats cents (EUR on EN, RON on RO). */
export function progressText(it: ItemLite, st: ItemState, fmt: (cents: number) => string, t: Strings): string {
  return it.kind === 'unit'
    ? fill(t.fundedOf, { u: st.units, q: it.quantity }) + ' · ' + fill(t.toGo, { n: st.unitsToGo })
    : fill(t.of, { a: fmt(st.raisedCents), b: fmt(it.goalCents) }) + ' · ' + fill(t.toGo, { n: fmt(st.remainingCents) });
}

/** Form 230 can be filed from 1 January to 25 May, every year (the CMS dates drive the website; here the window is fixed by law). */
export function form230Open(d: Date): boolean {
  const m = d.getMonth(), day = d.getDate();
  return m < 4 || (m === 4 && day <= 25);
}
