/** Shared by the build and the browser: euros only, whole when they are whole. */
export type Locale = 'en' | 'ro';

export function eur(cents: number, locale: Locale): string {
  const whole = cents % 100 === 0;
  return new Intl.NumberFormat(locale === 'ro' ? 'ro-RO' : 'en-GB', {
    style: 'currency', currency: 'EUR', minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: whole ? 0 : 2, useGrouping: 'always',
  }).format(cents / 100);
}
