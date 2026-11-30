import type { SVGProps } from 'react';
import { Icon } from '@brickbot/ui';
import type { IconName } from '@brickbot/ui';

/** Stock's own stroke icons (same grid and weight as @brickbot/ui's set); anything else falls through to the shared set. */
const own = {
  parts: 'M21 8 12 3 3 8v8l9 5 9-5ZM3 8l9 5 9-5M12 13v8',
  shipments: 'M2 6h11v10H2ZM13 9h4l3 3v4h-7M8 18a2 2 0 1 1-4 0 2 2 0 0 1 4 0ZM20 18a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z',
  types: 'M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V4h9l8.6 8.6a2 2 0 0 1 0 2.8ZM8 8h.01',
  history: 'M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z',
  minus: 'M6 12h12',
  download: 'M12 4v11m-4.5-4.5L12 15l4.5-4.5M5 19h14',
  move: 'M7 7h13m-4-4 4 4-4 4M17 17H4m4-4-4 4 4 4',
} as const;

export type GlyphName = keyof typeof own | IconName;

export function Glyph({ name, ...rest }: { name: GlyphName } & Omit<SVGProps<SVGSVGElement>, 'name'>) {
  if (name in own) return <svg className="i" viewBox="0 0 24 24" aria-hidden="true" {...rest}><path d={own[name as keyof typeof own]} /></svg>;
  return <Icon name={name as IconName} {...rest} />;
}
