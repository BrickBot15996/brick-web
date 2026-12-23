/** How an award from the CMS reads on the site: which award it is, the result, and what kind of award that is. */
import type { Award } from '@brickbot/content';

type Locale = 'en' | 'ro';
export type AwardKind = 'student' | 'judged' | 'alliance' | 'placement';
export interface AwardParts { kind: AwardKind; title: string; result: string; event: string }

const deans = /dean.?s list/i;
const upper = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function awardParts(a: Award, locale: Locale): AwardParts {
  const name = a.award[locale].trim();
  const event = a.event[locale].trim();
  // Dean's List honours individual students. The CMS may hold it as the event, with a bare "Finalist" as the award.
  if ([a.type ?? '', a.award.en, a.event.en].some((s) => deans.test(s))) {
    return { kind: 'student', title: 'Dean’s List', result: upper(name.replace(deans, '').replace(/^[\s,]+|[\s,]+$/g, '')) || 'Finalist', event: deans.test(a.event.en) ? '' : event };
  }
  // "Think Award, 2nd place", "Control Award winners", "Câștigători Control Award"
  const award = name.match(/\S+ Award/)?.[0];
  if (award) return { kind: 'judged', title: award, result: upper(name.replace(award, '').replace(/^[\s,]+|[\s,]+$/g, '')), event };
  // A bare "Winners" / "Finalists" is the alliance's result in the robot matches.
  if (/^winners$/i.test(a.award.en.trim())) return { kind: 'alliance', title: locale === 'en' ? 'Winning alliance' : 'Alianța câștigătoare', result: '', event };
  if (/^finalists$/i.test(a.award.en.trim())) return { kind: 'alliance', title: locale === 'en' ? 'Finalist alliance' : 'Alianța finalistă', result: '', event };
  return { kind: /alliance/i.test(a.award.en) ? 'alliance' : 'placement', title: name, result: '', event };
}

/** The award on one line, for the tables. */
export function awardText(a: Award, locale: Locale): string {
  const p = awardParts(a, locale);
  if (p.kind === 'student') return locale === 'en' ? `${p.title} ${p.result} (student award)` : `${p.result} ${p.title} (premiu individual)`;
  return p.kind === 'alliance' ? p.title : a.award[locale];
}
