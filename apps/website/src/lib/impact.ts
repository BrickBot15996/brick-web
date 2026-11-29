/**
 * How impact numbers read on the site. The CMS stores the real figure (e.g. 200000); below 10,000 it is shown in full
 * with the locale's grouping (1,200 / 1.200), from 10,000 up in short form with a tight unit in both languages
 * (200K, 1.3M / 1,3M). Used for the built text and by the count-up in site.ts, so every frame reads the same way.
 */
export type ImpactLocale = 'en' | 'ro';

const UNITS = [[1e3, 'K'], [1e6, 'M'], [1e9, 'B']] as const;

export function formatImpact(value: number, locale: ImpactLocale): string {
  const n = Math.round(value);
  if (Math.abs(n) < 10_000) return new Intl.NumberFormat(locale).format(n);
  for (let i = 0; i < UNITS.length; i++) {
    const [size, unit] = UNITS[i];
    const x = n / size;
    const digits = Math.abs(x) < 10 ? 1 : 0;
    const rounded = Number(x.toFixed(digits));
    // 999,600 would round to "1000K": move up to the next unit instead.
    if (Math.abs(rounded) >= 1000 && i < UNITS.length - 1) continue;
    return new Intl.NumberFormat(locale, { maximumFractionDigits: digits }).format(rounded) + unit;
  }
  return new Intl.NumberFormat(locale).format(n);
}
