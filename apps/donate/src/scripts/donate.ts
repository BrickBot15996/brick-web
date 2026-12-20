/** The donate page's behaviour. Everything here is progressive: the build already renders correct numbers, links and cards. */
import './page';
import { eur, type Locale } from '../lib/money';
import { fill, form230Open, impactLine, itemState, progressText, type ItemLite, type ItemState } from '../lib/calc';

interface CfgItem extends ItemLite { name: string; unitLabel: string; raisedCents: number; funded: boolean }
interface Cfg {
  locale: Locale; supabaseUrl: string; anonKey: string; firstOpen: string; items: CfgItem[];
  t: { hero: Record<string, string>; cat: Record<string, string>; thanks: string };
}
interface Progress {
  season_goal_cents: number; raised_cents: number; donors: number; items_total: number; items_paid: number;
  items: { id: string; raised_cents: number; funded: boolean }[];
  recent: { name: string | null; amount_cents: number; created_at: string }[];
}

const cfg: Cfg = JSON.parse(document.getElementById('donate-cfg')!.textContent!);
const L = cfg.locale;
const { hero: H, cat: C } = cfg.t;
const $ = <E extends Element = HTMLElement>(sel: string, root: ParentNode = document) => root.querySelector<E>(sel);
const $$ = <E extends Element = HTMLElement>(sel: string, root: ParentNode = document) => [...root.querySelectorAll<E>(sel)];
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const MAX_EUROS = 10000;

const items = new Map(cfg.items.map((i) => [i.id, i]));
const state = (it: CfgItem): ItemState => itemState(it, it.raisedCents, it.funded);

// ---------- checkout ----------
async function checkout(btn: HTMLElement, amountCents: number, itemId: string | null, err: HTMLElement | null) {
  if (btn.getAttribute('aria-busy') === 'true') return;
  if (err) err.hidden = true;
  btn.setAttribute('aria-busy', 'true');
  const spin = document.createElement('span');
  spin.className = 'spin';
  btn.prepend(spin);
  const reset = () => { btn.removeAttribute('aria-busy'); spin.remove(); };
  try {
    const r = await fetch(`${cfg.supabaseUrl}/functions/v1/donate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: cfg.anonKey, Authorization: `Bearer ${cfg.anonKey}` },
      body: JSON.stringify({ amount_cents: amountCents, ...(itemId ? { item_id: itemId } : {}), locale: L }),
    });
    const j = await r.json().catch(() => null);
    if (!r.ok || typeof j?.url !== 'string') throw new Error('checkout');
    location.assign(j.url);
  } catch {
    reset();
    if (err) { err.hidden = false; }
  }
}
// the browser's back button can restore the page mid-redirect with the spinner still on
addEventListener('pageshow', (e) => { if (e.persisted) $$('[aria-busy]').forEach((b) => { b.removeAttribute('aria-busy'); $('.spin', b)?.remove(); }); });

const euros = (raw: string) => { const n = parseInt(raw.replace(/\D/g, ''), 10); return Number.isFinite(n) && n >= 1 ? Math.min(n, MAX_EUROS) : NaN; };
const setLabel = (el: HTMLElement | null, tpl: string, cents: number) => { if (el) el.textContent = fill(tpl, { amt: Number.isFinite(cents) ? eur(cents, L) : '' }).trim(); };

// ---------- hero box ----------
const box = $('[data-box]')!;
const radios = $$<HTMLInputElement>('input[name=amount]', box);
const otherWrap = $('[data-other]')!;
const otherInput = $<HTMLInputElement>('[data-other-input]')!;
const heroBtn = $('[data-give-hero]')!;
const stickyBtn = $('[data-give-hero2]')!;
const impactEl = $('[data-impact]')!;
const openUnits = () => cfg.items.map((i) => ({ i, st: state(i) })).filter((x) => x.i.kind === 'unit')
  .map(({ i, st }) => ({ name: i.name, unitLabel: i.unitLabel, unitPriceCents: i.unitPriceCents, unitsToGo: st.unitsToGo }));
let heroCents = 2500;
function heroUpdate() {
  const v = radios.find((r) => r.checked)!.value;
  const isOther = v === 'other';
  otherWrap.hidden = !isOther;
  heroCents = isOther ? euros(otherInput.value) * 100 : Number(v);
  setLabel($('[data-label]', heroBtn), H.donate, heroCents);
  setLabel($('[data-label]', stickyBtn), cfg.t.hero.donate, heroCents);
  impactEl.textContent = Number.isFinite(heroCents) ? impactLine(heroCents, openUnits(), cfg.firstOpen, L) : '';
}
radios.forEach((r) => r.addEventListener('change', () => { heroUpdate(); if (r.value === 'other') otherInput.focus(); }));
otherInput.addEventListener('input', () => { otherInput.value = otherInput.value.replace(/\D/g, '').slice(0, 5); heroUpdate(); });
const heroGo = (e: Event, btn: HTMLElement) => {
  e.preventDefault();
  if (!Number.isFinite(heroCents)) { otherInput.focus(); return; }
  checkout(btn, heroCents, null, $('[data-err]', box));
};
heroBtn.addEventListener('click', (e) => heroGo(e, heroBtn));
stickyBtn.addEventListener('click', (e) => heroGo(e, stickyBtn));
heroUpdate();

// ---------- cards ----------
interface Card { el: HTMLElement; it: CfgItem; qty: number; edited: boolean }
const cards: Card[] = $$('[data-item]').map((el) => ({ el, it: items.get(el.dataset.item!)!, qty: 1, edited: false }));

function cardCents(c: Card): number {
  if (c.it.kind === 'unit') return c.qty * c.it.unitPriceCents;
  return euros($<HTMLInputElement>('[data-f=amt]', c.el)!.value) * 100;
}
function cardLabel(c: Card) { setLabel($('[data-label]', c.el), C.donate, cardCents(c)); }
function cardRender(c: Card) {
  const st = state(c.it);
  const bar = $('[data-f=bar]', c.el)!;
  $('i', bar)!.style.width = `${st.pct}%`;
  bar.setAttribute('aria-valuenow', String(st.pct));
  $('[data-f=text]', c.el)!.textContent = progressText(c.it, st, L, C as never);
  $('[data-f=act]', c.el)!.hidden = st.done;
  $('[data-f=done]', c.el)!.hidden = !st.done;
  if (c.it.kind === 'unit') {
    c.qty = Math.min(Math.max(1, c.qty), Math.max(1, st.unitsToGo));
    $('[data-f=qty]', c.el)!.textContent = String(c.qty);
    $<HTMLButtonElement>('[data-step="-1"]', c.el)!.disabled = c.qty <= 1;
    $<HTMLButtonElement>('[data-step="1"]', c.el)!.disabled = c.qty >= st.unitsToGo;
  } else if (!c.edited) {
    $<HTMLInputElement>('[data-f=amt]', c.el)!.value = String(Math.round(st.remainingCents / 100));
  }
  cardLabel(c);
}
cards.forEach((c) => {
  cardRender(c);
  $$('[data-step]', c.el).forEach((b) => b.addEventListener('click', () => { c.qty += Number(b.dataset.step); cardRender(c); }));
  const amt = $<HTMLInputElement>('[data-f=amt]', c.el);
  amt?.addEventListener('input', () => { c.edited = true; amt.value = amt.value.replace(/\D/g, '').slice(0, 5); cardLabel(c); });
  amt?.addEventListener('blur', () => { if (!Number.isFinite(euros(amt.value))) { c.edited = false; cardRender(c); } });
  $('[data-give]', c.el)!.addEventListener('click', (e) => {
    e.preventDefault();
    const cents = cardCents(c);
    if (!Number.isFinite(cents)) { amt?.focus(); return; }
    checkout(e.currentTarget as HTMLElement, cents, c.it.id, $('[data-err]', c.el));
  });
});

// ---------- category tabs ----------
const tabs = $$<HTMLButtonElement>('[data-tabs] button');
tabs.forEach((b) => b.addEventListener('click', () => {
  tabs.forEach((o) => o.setAttribute('aria-pressed', String(o === b)));
  cards.forEach((c) => { c.el.hidden = b.dataset.cat !== 'all' && c.el.dataset.cat !== b.dataset.cat; });
}));

// ---------- already bought ----------
const bought = $('[data-bought]');
const more = $<HTMLButtonElement>('[data-more]');
more?.addEventListener('click', () => {
  const open = bought!.classList.toggle('is-open');
  more.setAttribute('aria-expanded', String(open));
  more.textContent = open ? more.dataset.fewer! : more.dataset.all!;
});

// ---------- scroll: header Donate and the phone bar after the hero ----------
const heroEl = $('[data-hero]')!;
const hdr = $('[data-hdr]')!;
const sbar = $('[data-sbar]')!;
new IntersectionObserver(([e]) => {
  hdr.classList.toggle('is-past', !e.isIntersecting);
  sbar.classList.toggle('is-on', !e.isIntersecting);
}, { rootMargin: '-76px 0px 0px 0px' }).observe(heroEl);
$('.hdr__give')!.addEventListener('click', (e) => {
  e.preventDefault();
  scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
  box.focus({ preventScroll: true });
});

// ---------- Form 230 window follows the visitor's date, not the build's ----------
$$('[data-f230]').forEach((el) => { el.hidden = !form230Open(new Date()); });

// ---------- live numbers ----------
function apply(p: Progress) {
  const pct = p.season_goal_cents ? Math.min(100, Math.round((p.raised_cents / p.season_goal_cents) * 100)) : 0;
  const set = (k: string, v: string) => $$(`[data-bind=${k}]`).forEach((el) => { el.textContent = v; });
  set('raised', eur(p.raised_cents, L));
  set('goal', fill(H.goal, { goal: eur(p.season_goal_cents, L) }));
  set('pct', fill(H.pct, { n: pct }));
  set('donors', fill(p.donors === 1 ? H.donor : H.donors, { n: p.donors }));
  set('paid', fill(H.paid, { p: p.items_paid, t: p.items_total }));
  const bar = $('[data-bind-bar]')!;
  $('i', bar)!.style.width = `${pct}%`;
  bar.setAttribute('aria-valuenow', String(pct));
  const live = new Map(p.items.map((i) => [i.id, i]));
  cards.forEach((c) => {
    const r = live.get(c.it.id);
    if (r) { c.it.raisedCents = r.raised_cents; c.it.funded = r.funded; }
    cardRender(c);
  });
  heroUpdate();
  const named = p.recent.filter((r) => r.name);
  const sec = $('[data-recent-sec]')!;
  sec.hidden = named.length === 0;
  const fmt = new Intl.DateTimeFormat(L === 'ro' ? 'ro-RO' : 'en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
  $('[data-recent]')!.replaceChildren(...named.slice(0, 6).map((r) => {
    const li = document.createElement('li');
    const b = document.createElement('b'); b.textContent = r.name!;
    const t = document.createElement('time'); t.dateTime = r.created_at; t.textContent = fmt.format(new Date(r.created_at));
    li.append(b, ` ${eur(r.amount_cents, L)} `, t);
    return li;
  }));
}
if (cfg.supabaseUrl) {
  fetch(`${cfg.supabaseUrl}/rest/v1/rpc/funding_progress`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', apikey: cfg.anonKey, Authorization: `Bearer ${cfg.anonKey}` }, body: '{}',
  }).then((r) => (r.ok ? r.json() : Promise.reject(r.status))).then(apply).catch(() => { /* the static numbers stay */ });
}
