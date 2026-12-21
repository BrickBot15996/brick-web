import { useParams, useRouter } from '@tanstack/react-router';
import type { KeyboardEvent, PointerEvent } from 'react';
import { EditorFrame, EditorMissing, EditorSkeleton, BilingualField, DateField, ImageField, NumberField, SelectField, ToggleField } from '../../components/edit';
import type { Errors } from '../../lib/form';
import { useEditForm, useForm } from '../../lib/form';
import { mediaUrl } from '../../lib/data/media';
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
  /** Focus point in percent; `whole` = show the whole photo on a white tile (image_fit contain). */
  imageX: number; imageY: number; whole: boolean;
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
  if (!i) return { name: blank(), description: blank(), categoryId, image: null, imageX: 50, imageY: 50, whole: false, kind: 'single', unitPrice: null, unitLabel: blank(), quantity: null, price: null, offline: 0, status: 'open', boughtOn: '', published: false, highlightOn: false, highlight: blank() };
  return {
    name: { ...i.name }, description: { ...i.description }, categoryId: i.categoryId, image: i.image, imageX: i.imageX, imageY: i.imageY, whole: i.imageFit === 'contain', kind: i.kind,
    unitPrice: euros(i.unitPriceCents), unitLabel: { ...i.unitLabel }, quantity: i.quantity, price: euros(i.priceCents),
    offline: euros(i.offlineCents), status: i.status, boughtOn: i.boughtOn ?? '', published: i.published,
    highlightOn: Boolean(i.highlight), highlight: i.highlight ? { ...i.highlight } : blank(),
  };
}

const trim = (b: Bi): Bi => ({ en: b.en.trim(), ro: b.ro.trim() });
const toInput = (f: ItemForm): FundingItemInput => ({
  name: trim(f.name), description: trim(f.description), categoryId: f.categoryId, image: f.image, imageX: f.imageX, imageY: f.imageY, imageFit: f.whole ? 'contain' : 'cover', kind: f.kind,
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

const clamp = (n: number) => Math.min(100, Math.max(0, Math.round(n)));

/** Fit switch, focus picker and a live preview of the card's crop (the card frame is 302 x 200 on desktop). */
function Framing({ image, x, y, whole }: { image: string; x: number; y: number; whole: boolean }) {
  const form = useForm();
  const src = mediaUrl(image, 960);
  const setFocus = (nx: number, ny: number) => { form.set('imageX', clamp(nx)); form.set('imageY', clamp(ny)); };
  const fromPointer = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    setFocus(((e.clientX - r.left) / r.width) * 100, ((e.clientY - r.top) / r.height) * 100);
  };
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const d = { ArrowLeft: [-5, 0], ArrowRight: [5, 0], ArrowUp: [0, -5], ArrowDown: [0, 5] }[e.key];
    if (!d) return;
    e.preventDefault();
    setFocus(x + d[0], y + d[1]);
  };
  return (
    <div className="frm">
      <ToggleField name="whole" label="Show whole image" hint="For product photos on a white background: shows the whole photo on a white tile instead of filling the frame." />
      <div className="frm__row">
        {!whole && (
          <div className="frm__col">
            <p className="frm__cap" id="frm-cap">Focus point</p>
            <div className="frm__pick" role="slider" tabIndex={0} aria-label="Focus point" aria-valuemin={0} aria-valuemax={100} aria-valuenow={x}
              aria-valuetext={`${x}% from the left, ${y}% from the top`} onKeyDown={onKey}
              onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); fromPointer(e); }}
              onPointerMove={(e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) fromPointer(e); }}>
              <img src={src} alt="" draggable={false} />
              <span className="frm__dot" style={{ left: `${x}%`, top: `${y}%` }} aria-hidden="true" />
            </div>
            <p className="field__hint">Click or drag, or use the arrow keys. The focus stays visible when the card crops the photo.</p>
            <button type="button" className="btn btn--ghost" onClick={() => setFocus(50, 50)}>Centre</button>
          </div>
        )}
        <div className="frm__col">
          <p className="frm__cap">On the donation site</p>
          <div className={`frm__crop${whole ? ' frm__crop--whole' : ''}`}>
            <img src={src} alt="" style={whole ? undefined : { objectPosition: `${x}% ${y}%` }} />
          </div>
        </div>
      </div>
    </div>
  );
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
      {v.image && <Framing image={v.image} x={v.imageX} y={v.imageY} whole={v.whole} />}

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

      <SelectField name="status" label="Status" hint="An item moves to the paid list on its own once it is fully funded. Set Bought only for one paid some other way." options={[{ value: 'open', label: 'Open' }, { value: 'bought', label: 'Bought' }]} />
      {v.status === 'bought' && <DateField name="boughtOn" label="Bought on" />}
      <ToggleField name="highlightOn" label="Highlight this item" hint="Shown as a tag on the card. Highlighted items are listed first; order them among themselves in the list (Reorder)." />
      {v.highlightOn && <BilingualField name="highlight" label="Highlight text" softMax={HL_MAX} placeholder="Most needed" hint="A few words, like “Most needed” or “Closes in January”." />}
      <ToggleField name="published" label="Published" hint="Drafts stay off the donation site. Publishing needs both languages." />
    </EditorFrame>
  );
}
