import { logActivity } from '../../../lib/data/activity';
import { bilingual, EDITED_BY, sb, toEdited, unwrap } from '../../../lib/data/live-kit';
import { rankSearch } from '../../../lib/data/search';
import { slugify } from '../../../lib/slug';
import type { DonateApi } from './api';
import { siteOrder } from './types';
import type { FundingItem, FundingItemInput } from './types';

// shortcut: packages/supabase/database.types.ts predates the funding_* tables, so these queries are untyped;
// run `pnpm --filter @brickbot/supabase gen:types` and drop the casts.
/* eslint-disable @typescript-eslint/no-explicit-any */
const db = () => sb() as any;
const SELECT = `*, ${EDITED_BY}` as const;
type Row = any;

const mapItem = (r: Row): FundingItem => ({
  id: r.id, slug: r.slug, categoryId: r.category_id, name: bilingual(r.name), description: bilingual(r.description), image: r.image, imageX: r.image_x, imageY: r.image_y, imageFit: r.image_fit,
  kind: r.kind, unitPriceCents: r.unit_price_cents, unitLabel: bilingual(r.unit_label), quantity: r.quantity, priceCents: r.price_cents,
  offlineCents: r.offline_cents, status: r.status, boughtOn: r.bought_on, published: r.published, highlight: r.highlight ? bilingual(r.highlight) : null, ...toEdited(r),
});

// The table's check constraints want exactly the fields of the item's kind.
const itemRow = (i: FundingItemInput) => ({
  category_id: i.categoryId, name: i.name, description: i.description.en || i.description.ro ? i.description : null, image: i.image, image_x: i.imageX, image_y: i.imageY, image_fit: i.imageFit, kind: i.kind,
  unit_price_cents: i.kind === 'unit' ? i.unitPriceCents : null, unit_label: i.kind === 'unit' ? i.unitLabel : null,
  quantity: i.kind === 'unit' ? i.quantity : null, price_cents: i.kind === 'single' ? i.priceCents : null,
  offline_cents: i.offlineCents, status: i.status, bought_on: i.status === 'bought' ? i.boughtOn : null, published: i.published,
  highlight: i.highlight,
});

const listItems = async (): Promise<FundingItem[]> =>
  siteOrder(((await unwrap(db().from('funding_items').select(SELECT).order('sort').order('id'))) as Row[]).map(mapItem));

async function loadCategories() {
  const rows = (await unwrap(db().from('funding_categories').select(SELECT).order('sort'))) as Row[];
  const latest = rows.length ? toEdited(rows.reduce((a, b) => (b.updated_at > a.updated_at ? b : a))) : { editedBy: '', editedAt: new Date(0).toISOString() };
  return { categories: rows.map((r) => ({ id: r.id as string, slug: r.slug as string, name: bilingual(r.name) })), ...latest };
}

export const liveDonate: DonateApi = {
  listItems,
  async createItem(input) {
    const taken = new Set(((await unwrap(db().from('funding_items').select('slug'))) as Row[]).map((r) => r.slug));
    let slug = slugify(input.name.en) || 'item';
    while (taken.has(slug)) slug += '-2';
    const last = (await unwrap(db().from('funding_items').select('sort').order('sort', { ascending: false }).limit(1))) as Row[];
    const row = await unwrap(db().from('funding_items').insert({ slug, sort: (last[0]?.sort ?? 0) + 1, ...itemRow(input) }).select(SELECT).single()) as Row;
    logActivity({ action: 'added donation item', targetLabel: input.name.en, module: 'Donate', href: `/donate/items/${row.id}` });
    return mapItem(row);
  },
  async updateItem(id, input) {
    const old = await unwrap(db().from('funding_items').select('highlight').eq('id', id).maybeSingle()) as Row | null;
    if (!old) throw new Error('This item no longer exists.');
    // Moving between the highlighted and the plain group appends to the end of the new group (sort is global, so the global max does it).
    const moved = Boolean(old.highlight) !== Boolean(input.highlight);
    let sort = {};
    if (moved) {
      const last = (await unwrap(db().from('funding_items').select('sort').order('sort', { ascending: false }).limit(1))) as Row[];
      sort = { sort: (last[0]?.sort ?? 0) + 1 };
    }
    const row = await unwrap(db().from('funding_items').update({ ...itemRow(input), ...sort }).eq('id', id).select(SELECT).maybeSingle()) as Row | null;
    if (!row) throw new Error('This item no longer exists.');
    logActivity({ action: 'edited donation item', targetLabel: input.name.en, module: 'Donate', href: `/donate/items/${id}` });
    return mapItem(row);
  },
  async removeItem(id) {
    const gone = ((await unwrap(db().from('funding_items').delete().eq('id', id).select('name'))) ?? []) as Row[];
    if (gone.length) logActivity({ action: 'deleted donation item', targetLabel: bilingual(gone[0].name).en, module: 'Donate', href: '/donate/items' });
  },
  async reorderItems(ids) {
    const all = ((await unwrap(db().from('funding_items').select('id').order('sort'))) as Row[]).map((r) => r.id as string);
    const order = [...ids, ...all.filter((x) => !ids.includes(x))].filter((x) => all.includes(x));
    await Promise.all(order.map((id, sort) => unwrap(db().from('funding_items').update({ sort }).eq('id', id))));
    logActivity({ action: 'reordered', targetLabel: 'the donation items', module: 'Donate', href: '/donate/items' });
  },

  getCategories: loadCategories,
  async saveCategories(input) {
    const [old, items] = await Promise.all([loadCategories(), unwrap(db().from('funding_items').select('category_id')) as Promise<Row[]>]);
    const keep = new Set(input.categories.map((c) => c.id));
    const goneIds: string[] = [];
    for (const gone of old.categories.filter((c) => !keep.has(c.id))) {
      const n = items.filter((i) => i.category_id === gone.id).length;
      if (n) throw new Error(`${gone.name.en} still has ${n} ${n === 1 ? 'item' : 'items'}. Move ${n === 1 ? 'it' : 'them'} to another category first.`);
      goneIds.push(gone.id);
    }
    if (goneIds.length) await unwrap(db().from('funding_categories').delete().in('id', goneIds));
    for (const [sort, c] of input.categories.entries()) {
      const row = { slug: c.slug, name: c.name, sort };
      await unwrap(c.id ? db().from('funding_categories').update(row).eq('id', c.id) : db().from('funding_categories').insert(row), { funding_categories_slug_key: 'page address' });
    }
    logActivity({ action: 'edited', targetLabel: 'donation categories', module: 'Donate', href: '/donate/categories' });
    return loadCategories();
  },

  async listDonations() {
    const rows = (await unwrap(db().from('donations').select('id, created_at, amount_cents, item_id, donor_name, locale').order('created_at', { ascending: false }))) as Row[];
    return rows.map((r) => ({ id: r.id, createdAt: r.created_at, amountCents: r.amount_cents, itemId: r.item_id, donorName: r.donor_name, locale: r.locale }));
  },
  async hideDonorName(id) {
    await unwrap(db().from('donations').update({ donor_name: null }).eq('id', id));
    logActivity({ action: 'hid a donor name on', targetLabel: 'a donation', module: 'Donate', href: '/donate/donations' });
  },

  async search(query) {
    const items = await listItems();
    return rankSearch(query, items.map((i) => ({
      item: { id: i.id, label: i.name.en, hint: 'Donation item', href: `/donate/items/${i.id}` },
      text: `${i.name.en} ${i.name.ro} ${i.description.en}`,
    })));
  },
};
