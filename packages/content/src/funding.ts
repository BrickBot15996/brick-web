/** The donation catalogue: rows + the funding_progress answer, validated and mapped for the donate site. Amounts stay in cents. */
import type { z } from 'zod';
import { parseRows } from './content.ts';
import type { MediaIndex, ImageRef } from './media.ts';
import * as s from './schemas.ts';

type Bi = { en: string; ro: string };

export interface FundingCategory { id: string; slug: string; name: Bi }
export interface FundingItem {
  id: string;
  category: string;
  slug: string;
  name: Bi;
  /** Optional in the CMS: absent when the item has none. */
  description?: Bi;
  image?: ImageRef;
  /** Focus point of the photo in percent from the left/top (CSS object-position); used when the photo fills its frame. */
  imageFocus: { x: number; y: number };
  /** 'cover' fills the frame, 'contain' shows the whole photo on a white tile. */
  imageFit: 'cover' | 'contain';
  kind: 'unit' | 'single';
  /** unit items only */
  unitPriceCents: number;
  unitLabel: Bi;
  quantity: number;
  /** Unit price × quantity, or the single price. */
  goalCents: number;
  status: 'open' | 'bought';
  /** YYYY-MM-DD */
  boughtOn?: string;
  /** Why the item is highlighted (short); absent when it is not. */
  highlight?: Bi;
}
export type FundingProgress = z.infer<typeof s.fundingProgress>;
/** EUR→RON rate (BNR) and its date, YYYY-MM-DD. */
export interface FxRate { eurRon: number; rateDate: string }
export interface FundingData { categories: FundingCategory[]; items: FundingItem[]; progress: FundingProgress }

/** Raw rows in, mapped data out. The app's dev-only sample goes through this too, so it is checked like real data. */
export function mapFunding(catRows: unknown[], itemRows: unknown[], progressRaw: unknown, media: MediaIndex): FundingData {
  const cats = parseRows('funding_categories', s.fundingCategory, catRows);
  const progress = parseRows('funding_progress', s.fundingProgress, [progressRaw])[0];
  // Highlighted first, then `sort`, then id: the same key as funding_progress()'s waterfall.
  const items = parseRows('funding_items', s.fundingItem, itemRows).filter((r) => r.published)
    .sort((a, b) => Number(!a.highlight) - Number(!b.highlight) || a.sort - b.sort || a.id.localeCompare(b.id)).map((r): FundingItem => {
    const unit = r.kind === 'unit';
    if (unit ? !(r.unit_price_cents && r.quantity && r.unit_label) : !r.price_cents) {
      throw new Error(`Invalid content in table "funding_items", row ${r.id}: a ${r.kind} item needs ${unit ? 'unit_price_cents, quantity and unit_label' : 'price_cents'}`);
    }
    return {
      id: r.id, category: r.category_id, slug: r.slug, name: r.name, description: r.description?.en.trim() || r.description?.ro.trim() ? r.description : undefined, image: media.maybe(r.image) ?? undefined, imageFocus: { x: r.image_x, y: r.image_y }, imageFit: r.image_fit, kind: r.kind,
      unitPriceCents: r.unit_price_cents ?? 0, unitLabel: r.unit_label ?? { en: '', ro: '' }, quantity: r.quantity ?? 1,
      goalCents: unit ? r.unit_price_cents! * r.quantity! : r.price_cents!, status: r.status, boughtOn: r.bought_on ?? undefined, highlight: r.highlight ?? undefined,
    };
  });
  return { categories: cats.map((c) => ({ id: c.id, slug: c.slug, name: c.name })), items, progress };
}
