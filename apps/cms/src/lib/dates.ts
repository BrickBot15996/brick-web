/**
 * Dates in the CMS. The team works in Romania, so every date and time an editor sees or types is Europe/Bucharest,
 * whatever the browser's own zone is. Date-only values are plain "YYYY-MM-DD" strings (no zone). Date-times are ISO
 * strings in UTC ("2026-03-14T08:00:00.000Z"): what is stored never depends on where the editor sits.
 */
export const ZONE = 'Europe/Bucharest';

const parts = new Intl.DateTimeFormat('en-GB', { timeZone: ZONE, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

/** Wall-clock fields in Bucharest for an instant. */
function wall(ms: number) {
  const p = Object.fromEntries(parts.formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
  return { y: +p.year, mo: +p.month, d: +p.day, h: +p.hour, mi: +p.minute };
}

/** ISO instant → "YYYY-MM-DDTHH:mm" for a datetime-local input, read in Bucharest. '' for an empty or bad value. */
export function isoToInput(iso: string | null | undefined): string {
  if (!iso) return '';
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return '';
  const w = wall(ms);
  const z = (n: number, l = 2) => String(n).padStart(l, '0');
  return `${z(w.y, 4)}-${z(w.mo)}-${z(w.d)}T${z(w.h)}:${z(w.mi)}`;
}

/** "YYYY-MM-DDTHH:mm" typed as Bucharest wall-clock → ISO instant (UTC). '' stays ''. */
export function inputToIso(local: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(local);
  if (!m) return '';
  const [y, mo, d, h, mi] = m.slice(1).map(Number);
  const target = Date.UTC(y, mo - 1, d, h, mi);
  // Find the instant whose Bucharest wall clock reads `target`: start from it as if UTC, then correct by the zone's offset (twice, for DST edges).
  let guess = target;
  for (let i = 0; i < 2; i++) {
    const w = wall(guess);
    guess += target - Date.UTC(w.y, w.mo - 1, w.d, w.h, w.mi);
  }
  return new Date(guess).toISOString();
}

/** "14 Mar 2026" from "YYYY-MM-DD" (a date, no zone). */
export function formatDate(date: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(date);
  if (!m) return date;
  return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])).toLocaleDateString('en-GB', { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' });
}

/** "14 Mar 2026, 10:00" for an ISO instant, in Bucharest. */
export function formatDateTime(iso: string): string {
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return iso;
  return new Intl.DateTimeFormat('en-GB', { timeZone: ZONE, day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(ms)).replace(',', ',');
}

// ───────── typed day-first dates (DD/MM/YYYY) ─────────
// The browser's own date control follows the browser's language (MM/DD/YYYY on an American-English one), so the CMS
// types dates itself, always day first, and keeps the same stored values as before.

/** Keeps digits only and lays them out as "DD/MM/YYYY" (or "DD/MM/YYYY HH:mm" with `time`) while typing. */
export function maskDmy(raw: string, time = false): string {
  const d = raw.replace(/\D/g, '').slice(0, time ? 12 : 8);
  let out = d.slice(0, 2);
  if (d.length > 2) out += '/' + d.slice(2, 4);
  if (d.length > 4) out += '/' + d.slice(4, 8);
  if (time && d.length > 8) out += ' ' + d.slice(8, 10);
  if (time && d.length > 10) out += ':' + d.slice(10, 12);
  return out;
}

const realDay = (y: number, mo: number, d: number) => {
  const t = new Date(Date.UTC(y, mo - 1, d));
  return y >= 1000 && t.getUTCFullYear() === y && t.getUTCMonth() === mo - 1 && t.getUTCDate() === d;
};

/** "YYYY-MM-DD" → "DD/MM/YYYY"; '' for an empty or bad value. */
export function dmyFromDate(date: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(date);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : '';
}

/** "DD/MM/YYYY" → "YYYY-MM-DD", or null when it is not a real calendar day. */
export function dateFromDmy(text: string): string | null {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(text.trim());
  if (!m || !realDay(+m[3], +m[2], +m[1])) return null;
  return `${m[3]}-${m[2]}-${m[1]}`;
}

/** "YYYY-MM-DDTHH:mm" (a datetime-local value) → "DD/MM/YYYY HH:mm"; '' when empty. */
export function dmyFromLocal(local: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(local);
  return m ? `${m[3]}/${m[2]}/${m[1]} ${m[4]}:${m[5]}` : '';
}

/** "DD/MM/YYYY HH:mm" → "YYYY-MM-DDTHH:mm", or null when it is not a real day and time. */
export function localFromDmy(text: string): string | null {
  const m = /^(\d{2})\/(\d{2})\/(\d{4}) (\d{2}):(\d{2})$/.exec(text.trim());
  if (!m || !realDay(+m[3], +m[2], +m[1]) || +m[4] > 23 || +m[5] > 59) return null;
  return `${m[3]}-${m[2]}-${m[1]}T${m[4]}:${m[5]}`;
}

// ───────── partial dates: a day, a month or a year ─────────

/** "14/03/2026", "03/2026" or "2026" (also typed without slashes) → "2026-03-14", "2026-03" or "2026"; null when it is none of them. */
export function dateFromPartial(text: string): string | null {
  const t = text.trim().replace(/[.\- ]/g, '/');
  const m = /^(?:(?:(\d{1,2})\/)?(\d{1,2})\/)?(\d{4})$/.exec(t) ?? /^(?:(\d{2})?(\d{2}))(\d{4})$/.exec(t);
  if (!m) return null;
  const [, d, mo, y] = m;
  // Years outside this range are a date still being typed ("1403" on the way to 14/03).
  if (+y < 1900 || +y > 2199 || !realDay(+y, +(mo ?? 1), +(d ?? 1))) return null;
  return [y, mo?.padStart(2, '0'), d?.padStart(2, '0')].filter(Boolean).join('-');
}

/** The other way: "2026-03" → "03/2026". */
export const partialFromDate = (date: string) => (/^\d{4}(-\d{2}){0,2}$/.test(date) ? date.split('-').reverse().join('/') : '');
