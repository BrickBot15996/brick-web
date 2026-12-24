/**
 * The date rule of the link cards, shared by the build (lib/links.ts) and the browser (scripts/links.ts): start and end
 * are inclusive calendar days in Bucharest, whatever the zone of the machine or the visitor.
 */
const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Bucharest', year: 'numeric', month: '2-digit', day: '2-digit' });

export const dayKey = (now = new Date()): string => fmt.format(now);

export function isLive(l: { start?: string; end?: string }, day = dayKey()): boolean {
  return (!l.start || day >= l.start) && (!l.end || day <= l.end);
}
