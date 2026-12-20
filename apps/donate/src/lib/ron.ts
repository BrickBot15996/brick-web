/** Romanian pages show RON: the EUR cents of the catalogue converted at BNR's rate, rounded UP to a multiple of 5. Shared by the build and the browser. */

/** Integer arithmetic on the rate's 4 decimals, so 3320.0000000000005 never rounds up to 3325. */
export function ronFromEurCents(cents: number, eurRon: number): number {
  return Math.ceil((cents * Math.round(eurRon * 1e4)) / 5e6) * 5;
}

/** RON typed by the visitor → EUR cents for the donate request (Stripe is still in EUR). */
export const eurCentsFromRon = (ron: number, eurRon: number): number => Math.round((ron / eurRon) * 100);

/** "3.320 RON" (ro-RO grouping, no decimals). */
export function formatRon(ron: number): string {
  return `${new Intl.NumberFormat('ro-RO', { maximumFractionDigits: 0, useGrouping: 'always' }).format(ron)}\u00a0RON`; // non-breaking: the number never wraps away from its currency
}

/** "5,3491" and "21.12.2026" for the footnote. */
export const fmtRate = (eurRon: number) => new Intl.NumberFormat('ro-RO', { minimumFractionDigits: 4, maximumFractionDigits: 4 }).format(eurRon);
export const fmtDate = (iso: string) => iso.split('-').reverse().join('.');
