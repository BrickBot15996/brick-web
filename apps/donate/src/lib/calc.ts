/** Item progress and the hero's impact line: pure, so the build and the browser agree on every number. */
import { eur, type Locale } from './money';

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
/** "3 of 8 funded · 5 to go" / "€520 of €1,300 · €780 to go" */
export function progressText(it: ItemLite, st: ItemState, locale: Locale, t: Strings): string {
  return it.kind === 'unit'
    ? fill(t.fundedOf, { u: st.units, q: it.quantity }) + ' · ' + fill(t.toGo, { n: st.unitsToGo })
    : fill(t.of, { a: eur(st.raisedCents, locale), b: eur(it.goalCents, locale) }) + ' · ' + fill(t.toGo, { n: eur(st.remainingCents, locale) });
}

export interface OpenUnit { name: string; unitLabel: string; unitPriceCents: number; unitsToGo: number }
/** "€50 funds 2 of the drive motors", from the open unit item with the largest unit price not above the amount. */
export function impactLine(amountCents: number, units: OpenUnit[], firstOpenName: string, locale: Locale): string {
  const amt = eur(amountCents, locale);
  const fit = units.filter((u) => u.unitsToGo > 0 && u.unitPriceCents <= amountCents).sort((a, b) => b.unitPriceCents - a.unitPriceCents)[0];
  if (fit) {
    const n = Math.min(Math.floor(amountCents / fit.unitPriceCents), fit.unitsToGo);
    // lowercase a plain first word ("Drive motors" → "drive motors"), keep acronyms ("STEAM kits")
    const name = /^\p{Lu}\p{Ll}/u.test(fit.name) ? fit.name[0].toLocaleLowerCase(locale) + fit.name.slice(1) : fit.name;
    return locale === 'en' ? `${amt} funds ${n} of the ${name}` : `${amt} finanțează ${n} din ${name}`;
  }
  return locale === 'en' ? `${amt} goes toward ${firstOpenName}` : `${amt} merg către ${firstOpenName}`;
}

/** Form 230 can be filed from 1 January to 25 May, every year (the CMS dates drive the website; here the window is fixed by law). */
export function form230Open(d: Date): boolean {
  const m = d.getMonth(), day = d.getDate();
  return m < 4 || (m === 4 && day <= 25);
}
