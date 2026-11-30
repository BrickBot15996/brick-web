import type { GlyphName } from './icons';

export interface StockModule { id: string; label: string; path: string; icon: GlyphName; blurb: string }

/** The four screens, in rail order. Every one needs the `stock` permission, which the whole app already requires. */
export const MODULES: StockModule[] = [
  { id: 'parts', label: 'Parts', path: '/', icon: 'parts', blurb: 'Find a part, count it, move it.' },
  { id: 'shipments', label: 'Shipments', path: '/shipments', icon: 'shipments', blurb: 'Imported CSV batches.' },
  { id: 'types', label: 'Types', path: '/types', icon: 'types', blurb: 'Motor, Servo, Misc…' },
  { id: 'history', label: 'History', path: '/history', icon: 'history', blurb: 'Who changed what.' },
];

/** The module a pathname belongs to (`/part/12` is Parts). */
export function moduleForPath(pathname: string): StockModule | undefined {
  if (pathname === '/' || pathname.startsWith('/part/')) return MODULES[0];
  return MODULES.filter((m) => m.path !== '/' && (pathname === m.path || pathname.startsWith(m.path + '/')))[0];
}

export const hasStock = (permissions: readonly string[]): boolean => permissions.includes('stock');
