import { useParams, useRouter } from '@tanstack/react-router';
import { EditorFrame, EditorMissing, EditorSkeleton, BilingualField, DateField, ImageField, NumberField, SelectField, ToggleField } from '../../components/edit';
import type { Errors } from '../../lib/form';
import { useEditForm } from '../../lib/form';
import { useCategories, useCreateItem, useDeleteItem, useItems, useUpdateItem } from './data/hooks';
import { goalCents } from './data/types';
import type { FundingItem, FundingItemInput } from './data/types';
import { eur } from './money';
import { ITEMS_BASE } from './ItemsList';

const BASE = ITEMS_BASE;
type Bi = { en: string; ro: string };
const HL_MAX = 40;
const blank = (): Bi => ({ en: '', ro: '' });

interface ItemForm {
  name: Bi; description: Bi; categoryId: string; image: string | null;
  kind: 'unit' | 'single';
  /** Euros in the form, cents in the database. */
  unitPrice: number | null; unitLabel: Bi; quantity: number | null; price: number | null;
  offline: number | null;
  status: 'open' | 'bought'; boughtOn: string; published: boolean;
  highlightOn: boolean; highlight: Bi;
}

const euros = (c: number | null) => (c === null ? null : c / 100);
const cents = (e: number | null) => (e === null ? null : Math.round(e * 100));

function toForm(i: FundingItem | undefined, categoryId: string): ItemForm {
  if (!i) return { name: blank(), description: blank(), categoryId, image: null, kind: 'single', unitPrice: null, unitLabel: blank(), quantity: null, price: null, offline: 0, status: 'open', boughtOn: '', published: false, highlightOn: false, highlight: blank() };
  return {
    name: { ...i.name }, description: { ...i.description }, categoryId: i.categoryId, image: i.image, kind: i.kind,
    unitPrice: euros(i.unitPriceCents), unitLabel: { ...i.unitLabel }, quantity: i.quantity, price: euros(i.priceCents),
    offline: euros(i.offlineCents), status: i.status, boughtOn: i.boughtOn ?? '', published: i.published,
    highlightOn: Boolean(i.highlight), highlight: i.highlight ? { ...i.highlight } : blank(),
  };
}

const trim = (b: Bi): Bi => ({ en: b.en.trim(), ro: b.ro.trim() });
const toInput = (f: ItemForm): FundingItemInput => ({
  name: trim(f.name), description: trim(f.description), categoryId: f.categoryId, image: f.image, kind: f.kind,
  unitPriceCents: f.kind === 'unit' ? cents(f.unitPrice) : null, unitLabel: f.kind === 'unit' ? trim(f.unitLabel) : blank(),
  quantity: f.kind === 'unit' ? f.quantity : null, priceCents: f.kind === 'single' ? cents(f.price) : null,
  offlineCents: cents(f.offline) ?? 0, status: f.status, boughtOn: f.status === 'bought' ? f.boughtOn || null : null, published: f.published,
  highlight: f.highlightOn ? trim(f.highlight) : null,
});

function validate(f: ItemForm): Errors {
  const e: Errors = {};
  if (!f.name.en.trim()) e['name.en'] = 'Give the item a name.';
  if (!f.categoryId) e.categoryId = 'Choose a category.';
  if (f.kind === 'unit') {
    if (!f.unitPrice || f.unitPrice <= 0) e.unitPrice = 'Enter the price of one, in euros.';
    if (!f.quantity || f.quantity <= 0) e.quantity = 'Enter how many we need (a whole number).';
    if (!f.unitLabel.en.trim()) e['unitLabel.en'] = 'Say what one is, like “each” or “per seat”.';
  } else if (!f.price || f.price <= 0) e.price = 'Enter the price, in euros.';
  if (f.offline !== null && f.offline < 0) e.offline = 'Use 0 or more.';
  if (f.status === 'bought' && !f.boughtOn) e.boughtOn = 'Enter the day it was bought.';
  // The database refuses a half-filled tag, so both languages are needed even for a draft.
  if (f.highlightOn) {
    if (!f.highlight.en.trim()) e['highlight.en'] = 'Write the tag in English.';
    if (!f.highlight.ro.trim()) e['highlight.ro'] = 'Write the tag in Romanian.';
    if (f.highlight.en.trim().length > HL_MAX) e['highlight.en'] = `Keep it to ${HL_MAX} characters.`;
    if (f.highlight.ro.trim().length > HL_MAX) e['highlight.ro'] = `Keep it to ${HL_MAX} characters.`;
  }
  // Publishing needs both languages; saving a draft does not.
  if (f.published) {
    if (!f.name.ro.trim()) e['name.ro'] = 'Add the Romanian name to publish.';
    if (f.description.en.trim() && !f.description.ro.trim()) e['description.ro'] = 'Add the Romanian description to publish.';
    if (f.description.ro.trim() && !f.description.en.trim()) e['description.en'] = 'Add the English description to publish.';
    if (f.kind === 'unit' && !f.unitLabel.ro.trim()) e['unitLabel.ro'] = 'Add the Romanian label to publish.';
  }
  return e;
}

export function ItemEdit() {
  const { id } = useParams({ strict: false }) as { id: string };
  const q = useItems();
  const cats = useCategories();
  if (q.isPending || cats.isPending) return <EditorSkeleton />;
  const item = q.data?.find((i) => i.id === id);
  if (!item) return <EditorMissing noun="item" backHref={BASE} backLabel="All items" />;
  return <ItemEditor key={item.id} item={item} />;
}

export function ItemNew() {
  const cats = useCategories();
  if (cats.isPending) return <EditorSkeleton />;
  return <ItemEditor key="new" />;
}

function ItemEditor({ item }: { item?: FundingItem }) {
  const router = useRouter();
  const cats = useCategories().data?.categories ?? [];
  const create = useCreateItem();
  const update = useUpdateItem();
  const del = useDeleteItem();
  const form = useEditForm<ItemForm>({
    initial: toForm(item, cats[0]?.id ?? ''),
    validate,
    save: (v) => (item ? update.mutateAsync({ id: item.id, input: toInput(v) }) : create.mutateAsync(toInput(v))),
    onSaved: (res) => { if (!item) router.history.replace(`${BASE}/${(res as FundingItem).id}`); },
  });
  const v = form.values;
  const goal = goalCents(toInput(v));

  return (
    <EditorFrame
      form={form}
      title={item ? item.name.en : 'New item'}
      edited={item ? { by: item.editedBy, at: item.editedAt } : null}
      back={{ href: BASE, label: 'All items' }}
      remove={item ? { noun: 'item', run: () => del.mutateAsync(item.id), then: BASE } : undefined}
    >
      <BilingualField name="name" label="Name" />
      <BilingualField name="description" label="Description" multiline optional softMax={140} hint="One or two sentences." />
      <SelectField name="categoryId" label="Category" placeholder="Choose a category" options={cats.map((c) => ({ value: c.id, label: c.name.en }))} hint={cats.length ? undefined : 'There are no categories yet. Add them in the Categories tab first.'} />
      <ImageField name="image" label="Image" tile="dark" optional folders={['donate/', 'gallery/']} />

      <SelectField name="kind" label="Kind" options={[{ value: 'single', label: 'Single: one price' }, { value: 'unit', label: 'Unit: a price each, many needed' }]} />
      {v.kind === 'unit' ? (
        <>
          <NumberField name="unitPrice" label="Price of one" unit="€" min={0} step={0.5} />
          <NumberField name="quantity" label="Quantity needed" min={1} integer hint={goal > 0 ? `Goal: ${eur(goal)}` : undefined} />
          <BilingualField name="unitLabel" label="What one is" placeholder="each" hint="Shown after the price: €45 each, €40 per seat." />
        </>
      ) : (
        <NumberField name="price" label="Price" unit="€" min={0} step={0.5} />
      )}
      <NumberField name="offline" label="Raised offline" unit="€" min={0} step={0.5} hint="Money raised outside the site: Form 230, bank transfers, sponsors." />

      <SelectField name="status" label="Status" options={[{ value: 'open', label: 'Open' }, { value: 'bought', label: 'Bought' }]} />
      {v.status === 'bought' && <DateField name="boughtOn" label="Bought on" />}
      <ToggleField name="highlightOn" label="Highlight this item" hint="Shown as a tag on the card. Highlighted items are listed first; order them among themselves in the list (Reorder)." />
      {v.highlightOn && <BilingualField name="highlight" label="Highlight text" softMax={HL_MAX} placeholder="Most needed" hint="A few words, like “Most needed” or “Closes in January”." />}
      <ToggleField name="published" label="Published" hint="Drafts stay off the donation site. Publishing needs both languages." />
    </EditorFrame>
  );
}
