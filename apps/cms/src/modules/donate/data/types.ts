import type { Bilingual, Edited } from '../../../lib/data';

/** Money is stored in cents everywhere in this module; the editor converts to euros. */
export interface FundingCategory { id: string; slug: string; name: Bilingual }
export interface CategoryPlan extends Edited { categories: FundingCategory[] }
/** Rows without an id are new. Their order is the order on the site. */
export interface CategoryPlanInput { categories: { id: string | null; slug: string; name: Bilingual }[] }

export interface FundingItem extends Edited {
  id: string;
  slug: string;
  categoryId: string;
  name: Bilingual;
  description: Bilingual;
  /** CDN key */
  image: string | null;
  /** Focus point of the photo, percent from the left/top (CSS object-position); used when the photo fills its frame. */
  imageX: number; imageY: number;
  /** 'cover' fills the card's frame; 'contain' shows the whole photo on a white tile. */
  imageFit: 'cover' | 'contain';
  kind: 'unit' | 'single';
  /** unit only */
  unitPriceCents: number | null;
  unitLabel: Bilingual;
  quantity: number | null;
  /** single only */
  priceCents: number | null;
  /** Raised outside the site: Form 230, bank transfers, sponsors. */
  offlineCents: number;
  status: 'open' | 'bought';
  /** YYYY-MM-DD */
  boughtOn: string | null;
  published: boolean;
  /** The tag on the card; null when the item is not highlighted. Highlighted items come first. */
  highlight: Bilingual | null;
}
export type FundingItemInput = Omit<FundingItem, 'id' | 'slug' | 'editedBy' | 'editedAt'>;

export const goalCents = (i: Pick<FundingItem, 'kind' | 'unitPriceCents' | 'quantity' | 'priceCents'>) =>
  i.kind === 'unit' ? (i.unitPriceCents ?? 0) * (i.quantity ?? 0) : (i.priceCents ?? 0);

/** Site order: highlighted first, then `sort` (the order the array already has within each group). */
export const siteOrder = (items: FundingItem[]) => [...items.filter((i) => i.highlight), ...items.filter((i) => !i.highlight)];

export interface Donation {
  id: string;
  createdAt: string;
  amountCents: number;
  /** Null when not earmarked, or when the item was deleted. */
  itemId: string | null;
  donorName: string | null;
  locale: string | null;
}
