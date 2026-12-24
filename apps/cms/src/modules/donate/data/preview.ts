import { logActivity } from '../../../lib/data/activity';
import { rankSearch } from '../../../lib/data/search';
import { addPreviewMedia, nowIso, PREVIEW_ME as ME, previewDelay, previewFailSave } from '../../../lib/data/preview-kit';
import { slugify } from '../../../lib/slug';
import type { DonateApi } from './api';
import { categories as seedCats, donations as seedDonations, items as seedItems } from './seed';
import { siteOrder } from './types';
import type { FundingCategory, Donation, FundingItem } from './types';

// The preview database. It lives in memory, so a reload starts again from the seed. `items` is kept in site order.
let items: FundingItem[] = siteOrder(seedItems.map((x) => ({ ...x })));
let cats: FundingCategory[] = seedCats.map((c) => ({ ...c, name: { ...c.name } }));
let catsEdit = { editedBy: 'matei.ionescu@brickbot.ro', editedAt: nowIso() };
let donations: Donation[] = seedDonations.map((d) => ({ ...d }));
addPreviewMedia(seedItems.map((i) => i.image));

const href = (id: string) => `/donate/items/${id}`;

export const previewDonate: DonateApi = {
  async listItems() { await previewDelay(); return siteOrder(items); },
  async createItem(input) {
    await previewDelay();
    previewFailSave();
    let id = slugify(input.name.en) || 'item';
    while (items.some((i) => i.id === id)) id += '-2';
    const item: FundingItem = { ...input, id, slug: id, editedBy: ME, editedAt: nowIso() };
    items = [...items, item];
    logActivity({ action: 'added donation item', targetLabel: item.name.en, module: 'Donate', href: href(id) });
    return item;
  },
  async updateItem(id, input) {
    await previewDelay();
    previewFailSave();
    const old = items.find((i) => i.id === id);
    if (!old) throw new Error('This item no longer exists.');
    const item: FundingItem = { ...old, ...input, editedBy: ME, editedAt: nowIso() };
    // Moving between the highlighted and the plain group appends to the end of the new group.
    items = Boolean(old.highlight) === Boolean(item.highlight) ? items.map((i) => (i.id === id ? item : i)) : [...items.filter((i) => i.id !== id), item];
    logActivity({ action: 'edited donation item', targetLabel: item.name.en, module: 'Donate', href: href(id) });
    return item;
  },
  async removeItem(id) {
    await previewDelay();
    const old = items.find((i) => i.id === id);
    if (!old) return;
    items = items.filter((i) => i.id !== id);
    donations = donations.map((d) => (d.itemId === id ? { ...d, itemId: null } : d)); // FK is set null
    logActivity({ action: 'deleted donation item', targetLabel: old.name.en, module: 'Donate', href: '/donate/items' });
  },
  async reorderItems(ids) {
    await previewDelay();
    items = [...ids.flatMap((id) => items.filter((i) => i.id === id)), ...items.filter((i) => !ids.includes(i.id))];
    logActivity({ action: 'reordered', targetLabel: 'the donation items', module: 'Donate', href: '/donate/items' });
  },

  async getCategories() { await previewDelay(); return { categories: cats, ...catsEdit }; },
  async saveCategories(input) {
    await previewDelay();
    previewFailSave();
    const keep = new Set(input.categories.map((c) => c.id));
    for (const gone of cats.filter((c) => !keep.has(c.id))) {
      const n = items.filter((i) => i.categoryId === gone.id).length;
      if (n) throw new Error(`${gone.name.en} still has ${n} ${n === 1 ? 'item' : 'items'}. Move ${n === 1 ? 'it' : 'them'} to another category first.`);
    }
    const slugs = new Set<string>();
    cats = input.categories.map((c) => {
      if (slugs.has(c.slug)) throw new Error(`Two categories use the page address “${c.slug}”. Change one of them.`);
      slugs.add(c.slug);
      return { id: c.id ?? c.slug, slug: c.slug, name: c.name };
    });
    catsEdit = { editedBy: ME, editedAt: nowIso() };
    logActivity({ action: 'edited', targetLabel: 'donation categories', module: 'Donate', href: '/donate/categories' });
    return { categories: cats, ...catsEdit };
  },

  async listDonations() { await previewDelay(); return [...donations].sort((a, b) => b.createdAt.localeCompare(a.createdAt)); },
  async hideDonorName(id) {
    await previewDelay();
    previewFailSave();
    donations = donations.map((d) => (d.id === id ? { ...d, donorName: null } : d));
    logActivity({ action: 'hid a donor name on', targetLabel: 'a donation', module: 'Donate', href: '/donate/donations' });
  },

  async search(query) {
    await previewDelay(60);
    return rankSearch(query, items.map((i) => ({
      item: { id: i.id, label: i.name.en, hint: 'Donation item', href: href(i.id) },
      text: `${i.name.en} ${i.name.ro} ${i.description.en}`,
    })));
  },
};
