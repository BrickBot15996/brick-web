/** The donate page's behaviour. Everything here is progressive: the build already renders correct numbers, links and cards. */
import './page';
import { eur, fmtFor, type Locale } from '../lib/money';
import { eurCentsFromRon, fmtDate, fmtRate, formatRon, ronFromEurCents } from '../lib/ron';
import { fill, form230Open, itemState, progressText, type ItemLite, type ItemState } from '../lib/calc';

interface CfgItem extends ItemLite { name: string; unitLabel: string; raisedCents: number; funded: boolean }
interface Cfg {
  locale: Locale; eurRon: number; rateDate: string; season: { goalCents: number; raisedCents: number }; supabaseUrl: string; anonKey: string; items: CfgItem[];
  t: { hero: Record<string, string>; cat: Record<string, string>; thanks: string };
}
interface Progress {
  season_goal_cents: number; raised_cents: number; donors: number; items_total: number; items_paid: number;
  items: { id: string; raised_cents: number; funded: boolean }[];
}

const cfg: Cfg = JSON.parse(document.getElementById('donate-cfg')!.textContent!);
const L = cfg.locale;
const { hero: H, cat: C } = cfg.t;
const $ = <E extends Element = HTMLElement>(sel: string, root: ParentNode = document) => root.querySelector<E>(sel);
const $$ = <E extends Element = HTMLElement>(sel: string, root: ParentNode = document) => [...root.querySelectorAll<E>(sel)];
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const MAX_EUROS = 10000;
const RO = L === 'ro';
// RON on RO pages (the catalogue stays in EUR cents underneath); the rate is refreshed below.
let eurRon = cfg.eurRon;
let fmt = fmtFor(L, eurRon);
/** A whole amount typed in the page's currency (EUR or RON) -> EUR cents for the donate request. */
const toCents = (n: number) => (RO ? eurCentsFromRon(n, eurRon) : n * 100);
const fmtUnits = (n: number) => (RO ? formatRon(n) : eur(n * 100, L));
// Minimum donation in the page's currency: 2 EUR or 10 RON (the donate function accepts from 1.50 EUR, so 10 RON passes).
const MIN_UNITS = RO ? 10 : 2;
/** True (and says so in a toast) when an amount is under the minimum. */
function belowMin(cents: number): boolean {
  if (cents >= toCents(MIN_UNITS)) return false;
  toast(fill(cfg.t.hero.min, { min: fmtUnits(MIN_UNITS) }));
  return true;
}

const items = new Map(cfg.items.map((i) => [i.id, i]));
const state = (it: CfgItem): ItemState => itemState(it, it.raisedCents, it.funded);

// ---------- toast (one at a time; a new one replaces it) ----------
let toastEl: HTMLElement | null = null;
let toastTimer = 0;
function dismissToast() {
  clearTimeout(toastTimer);
  const el = toastEl;
  toastEl = null;
  if (!el) return;
  el.classList.remove('is-in');
  if (reduce) el.remove(); else { el.addEventListener('transitionend', () => el.remove(), { once: true }); setTimeout(() => el.remove(), 500); }
}
function toast(msg: string) {
  dismissToast();
  const el = document.createElement('div');
  el.className = 'toast notice';
  el.setAttribute('role', 'alert');
  const p = document.createElement('p');
  p.textContent = msg;
  const x = document.createElement('button');
  x.type = 'button';
  x.className = 'toast__x';
  x.setAttribute('aria-label', L === 'ro' ? 'Închide' : 'Dismiss');
  x.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>';
  x.addEventListener('click', dismissToast);
  el.append(p, x);
  (sheet.open ? sheet : document.body).append(el); // a modal dialog's top layer hides anything outside it
  toastEl = el;
  const arm = () => { clearTimeout(toastTimer); toastTimer = window.setTimeout(dismissToast, 6000); };
  const hold = () => clearTimeout(toastTimer);
  el.addEventListener('pointerenter', hold); el.addEventListener('pointerleave', arm);
  el.addEventListener('focusin', hold); el.addEventListener('focusout', arm);
  void el.offsetWidth;
  el.classList.add('is-in');
  arm();
}

// ---------- checkout ----------
async function checkout(btn: HTMLElement, amountCents: number, itemId: string | null, msg: string) {
  if (btn.getAttribute('aria-busy') === 'true') return;
  dismissToast();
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
    toast(msg);
  }
}
// the browser's back button can restore the page mid-redirect with the spinner still on
addEventListener('pageshow', (e) => { if (e.persisted) $$('[aria-busy]').forEach((b) => { b.removeAttribute('aria-busy'); $('.spin', b)?.remove(); }); });

const euros = (raw: string) => { const n = parseInt(raw.replace(/\D/g, ''), 10); return Number.isFinite(n) && n >= 1 ? Math.min(n, RO ? Math.floor(MAX_EUROS * eurRon) : MAX_EUROS) : NaN; };
const setLabel = (el: HTMLElement | null, tpl: string, label: string) => { if (el) el.textContent = fill(tpl, { amt: label }).trim(); };

// ---------- amount pickers: the hero box and the phone sheet share one binding ----------
/** Chips + Other input inside `root`; `cents` is NaN while Other is empty; `onChange` repaints the root's own button label. */
function bindPicker(root: ParentNode, btn: HTMLElement, onChange?: () => void) {
  const radios = $$<HTMLInputElement>('input[type=radio]', root);
  const otherWrap = $('[data-other]', root)!;
  const otherInput = $<HTMLInputElement>('[data-other-input]', root)!;
  const p = { cents: 2500, focusOther: () => otherInput.focus(), update() {
    const v = radios.find((r) => r.checked)!.value;
    const isOther = v === 'other';
    otherWrap.classList.toggle('is-open', isOther);
    otherWrap.inert = !isOther;
    // chip values are RON on RO pages and EUR cents on EN pages
    const units = isOther ? euros(otherInput.value) : RO ? Number(v) : Number(v) / 100;
    p.cents = toCents(units);
    setLabel($('[data-label]', btn), H.donate, Number.isFinite(units) ? fmtUnits(units) : '');
    onChange?.();
  } };
  radios.forEach((r) => r.addEventListener('change', () => { p.update(); if (r.value === 'other') otherInput.focus(); }));
  otherInput.addEventListener('input', () => { otherInput.value = otherInput.value.replace(/\D/g, '').slice(0, 5); p.update(); });
  p.update();
  return p;
}
function go(p: { cents: number; focusOther: () => void }, e: Event, btn: HTMLElement) {
  e.preventDefault();
  if (!Number.isFinite(p.cents) || belowMin(p.cents)) { p.focusOther(); return; }
  checkout(btn, p.cents, null, H.error);
}

// ---------- hero box ----------
const box = $('[data-box]')!;
const heroBtn = $('[data-give-hero]')!;
const hero = bindPicker(box, heroBtn);
heroBtn.addEventListener('click', (e) => go(hero, e, heroBtn));
const heroUpdate = hero.update;

// ---------- phone sheet (opened by the sticky Donate button) ----------
const sheet = $<HTMLDialogElement>('[data-sheet]')!;
const sheetBtn = $('[data-give-sheet]')!;
const stickyBtn = $<HTMLElement>('[data-open-sheet]')!;
const sheetPicker = bindPicker(sheet, sheetBtn);
stickyBtn.addEventListener('click', () => { sheetPicker.update(); sheet.showModal(); $<HTMLElement>('[data-sheet-close]', sheet)!.focus(); });
$('[data-sheet-close]', sheet)!.addEventListener('click', () => sheet.close());
sheet.addEventListener('click', (e) => { if (e.target === sheet) sheet.close(); }); // the dialog is full-screen and transparent: a hit on it is a backdrop tap
sheet.addEventListener('close', () => { dismissToast(); stickyBtn.focus(); });
// shortcut: redirects to Stripe Checkout; when Stripe is set up, mount Stripe's Payment Element here (CLAUDE.md Donations)
sheetBtn.addEventListener('click', (e) => go(sheetPicker, e, sheetBtn));

// ---------- cards ----------
interface Card { el: HTMLElement; it: CfgItem; qty: number; edited: boolean }
const cards: Card[] = $$('[data-item]').map((el) => ({ el, it: items.get(el.dataset.item!)!, qty: 1, edited: false }));

function cardCents(c: Card): number {
  if (c.it.kind === 'unit') return c.qty * c.it.unitPriceCents;
  return toCents(euros($<HTMLInputElement>('[data-f=amt]', c.el)!.value));
}
function cardLabel(c: Card) {
  if (c.it.kind === 'unit') return setLabel($('[data-label]', c.el), C.donate, fmt(cardCents(c)));
  const n = euros($<HTMLInputElement>('[data-f=amt]', c.el)!.value);
  setLabel($('[data-label]', c.el), C.donate, Number.isFinite(n) ? fmtUnits(n) : '');
}
function cardRender(c: Card) {
  const st = state(c.it);
  const bar = $('[data-f=bar]', c.el)!;
  $('i', bar)!.style.width = `${st.pct}%`;
  bar.setAttribute('aria-valuenow', String(st.pct));
  $('[data-f=text]', c.el)!.textContent = progressText(c.it, st, fmt, C as never);
  $('[data-f=act]', c.el)!.hidden = st.done;
  $('[data-f=done]', c.el)!.hidden = !st.done;
  if (c.it.kind === 'unit') {
    c.qty = Math.min(Math.max(1, c.qty), Math.max(1, st.unitsToGo));
    $('[data-f=qty]', c.el)!.textContent = String(c.qty);
    $<HTMLButtonElement>('[data-step="-1"]', c.el)!.disabled = c.qty <= 1;
    $<HTMLButtonElement>('[data-step="1"]', c.el)!.disabled = c.qty >= st.unitsToGo;
  } else if (!c.edited) {
    $<HTMLInputElement>('[data-f=amt]', c.el)!.value = String(RO ? ronFromEurCents(st.remainingCents, eurRon) : Math.round(st.remainingCents / 100));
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
    if (belowMin(cents)) { amt?.focus(); return; }
    checkout(e.currentTarget as HTMLElement, cents, c.it.id, C.error);
  });
});

// ---------- category tabs ----------
const tabs = $$<HTMLButtonElement>('[data-tabs] button');
tabs.forEach((b) => b.addEventListener('click', () => {
  tabs.forEach((o) => o.setAttribute('aria-pressed', String(o === b)));
  cards.forEach((c) => { c.el.hidden = b.dataset.cat !== 'all' && c.el.dataset.cat !== b.dataset.cat; });
}));

// ---------- paid list ----------
const bought = $('[data-bought]')!;
const boughtList = $('[data-bl]', bought)!;
const more = $<HTMLButtonElement>('[data-more]', bought)!;
const paidCount = () => boughtList.children.length;
const moreText = () => (bought.classList.contains('is-open') ? more.dataset.fewer! : fill(more.dataset.all!, { n: paidCount() }));
more.addEventListener('click', () => {
  more.setAttribute('aria-expanded', String(bought.classList.toggle('is-open')));
  more.textContent = moreText();
});
/** A card whose item just got fully funded leaves the grid and goes to the top of the paid list (same markup as the build's). */
function toPaid(c: Card) {
  const ph = $('.it__ph', c.el);
  const li = document.createElement('li');
  li.className = 'bi';
  if (ph instanceof HTMLImageElement) {
    const img = ph.cloneNode() as HTMLImageElement; // keeps src, srcset, data-fit and the focus point
    img.removeAttribute('class'); img.sizes = '64px';
    li.append(img);
  } else li.append(document.createElement('i'));
  const body = document.createElement('div');
  const name = document.createElement('b');
  name.textContent = c.it.name;
  const price = document.createElement('data');
  price.dataset.eurCents = String(c.it.goalCents);
  price.textContent = fmt(c.it.goalCents);
  const meta = document.createElement('span');
  meta.append(price);
  body.append(name, meta);
  const tag = document.createElement('em');
  tag.textContent = bought.dataset.paid!;
  li.append(body, tag);
  boughtList.prepend(li);
  c.el.remove();
  cards.splice(cards.indexOf(c), 1);
}
/** Paid-list header, Show all and the category tab counts after cards moved. */
function renderPaid() {
  const n = paidCount();
  bought.hidden = n === 0;
  $('[data-bought-sub]', bought)!.textContent = n === 1 ? bought.dataset.sub1! : fill(bought.dataset.sub!, { n });
  more.hidden = n <= 4;
  more.textContent = moreText();
  tabs.forEach((b) => {
    const k = b.dataset.cat === 'all' ? cards.length : cards.filter((c) => c.el.dataset.cat === b.dataset.cat).length;
    $('em', b)!.textContent = String(k);
    b.hidden = k === 0 && b.dataset.cat !== 'all';
    if (b.hidden && b.getAttribute('aria-pressed') === 'true') tabs[0].click(); // its last card left: back to All
  });
}

// ---------- scroll: header Donate and the phone bar after the hero ----------
const hdr = $('[data-hdr]')!;
const sbar = $('[data-sbar]')!;
const give = $('.hdr__give')!;
// "past" = the donate box has left the top of the viewport (not when it is below it, so the button never shows before the box)
new IntersectionObserver(([e]) => {
  const past = !e.isIntersecting && e.boundingClientRect.bottom < innerHeight / 2;
  hdr.classList.toggle('is-past', past);
  give.inert = !past; give.setAttribute('aria-hidden', String(!past)); give.tabIndex = past ? 0 : -1;
  sbar.classList.toggle('is-on', past);
}, { rootMargin: '-76px 0px 0px 0px' }).observe(box);
$('.hdr__give')!.addEventListener('click', (e) => {
  e.preventDefault();
  scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
  box.focus({ preventScroll: true });
});

// ---------- Form 230 window follows the visitor's date, not the build's ----------
$$('[data-f230]').forEach((el) => { el.hidden = !form230Open(new Date()); });

// ---------- live numbers ----------
const season = { ...cfg.season };
const bind = (k: string, v: string) => $$(`[data-bind=${k}]`).forEach((el) => { el.textContent = v; });
function renderTotals() {
  bind('raised', fmt(season.raisedCents));
  bind('goal', fill(H.goal, { goal: fmt(season.goalCents) }));
}
function apply(p: Progress) {
  const pct = p.season_goal_cents ? Math.min(100, Math.round((p.raised_cents / p.season_goal_cents) * 100)) : 0;
  const set = bind;
  season.raisedCents = p.raised_cents; season.goalCents = p.season_goal_cents;
  renderTotals();
  set('pct', fill(H.pct, { n: pct }));
  set('donors', fill(p.donors === 1 ? H.donor : H.donors, { n: p.donors }));
  set('paid', fill(H.paid, { p: p.items_paid, t: p.items_total }));
  const bar = $('[data-bind-bar]')!;
  $('i', bar)!.style.width = `${pct}%`;
  bar.setAttribute('aria-valuenow', String(pct));
  const live = new Map(p.items.map((i) => [i.id, i]));
  // shortcut: only moves cards to the paid list, never back (an item un-funded by a refund returns at the next build)
  [...cards].forEach((c) => {
    const r = live.get(c.it.id);
    if (r) { c.it.raisedCents = r.raised_cents; c.it.funded = r.funded; }
    if (c.it.funded) toPaid(c); else cardRender(c);
  });
  renderPaid();
  heroUpdate(); sheetPicker.update();
}
if (cfg.supabaseUrl) {
  fetch(`${cfg.supabaseUrl}/rest/v1/rpc/funding_progress`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', apikey: cfg.anonKey, Authorization: `Bearer ${cfg.anonKey}` }, body: '{}',
  }).then((r) => (r.ok ? r.json() : Promise.reject(r.status))).then(apply).catch(() => { /* the static numbers stay */ });
}

// ---------- RON rate (RO pages): a plain read of the stored BNR row, on load and every 30 minutes ----------
if (RO && cfg.supabaseUrl) {
  const note = $('[data-fx-note]');
  const refreshRate = () => fetch(`${cfg.supabaseUrl}/rest/v1/fx_rates?select=eur_ron,rate_date&limit=1`, { headers: { apikey: cfg.anonKey, Authorization: `Bearer ${cfg.anonKey}` } })
    .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
    .then((rows: { eur_ron: number; rate_date: string }[]) => {
      const row = rows[0];
      if (!row || !(row.eur_ron > 0)) return;
      if (note) note.textContent = fill(H.fxNote, { rate: fmtRate(row.eur_ron), date: fmtDate(row.rate_date) });
      if (row.eur_ron === eurRon) return; // unchanged: nothing else to repaint
      eurRon = row.eur_ron; fmt = fmtFor(L, eurRon);
      $$('[data-eur-cents]').forEach((el) => { el.textContent = fmt(Number(el.dataset.eurCents)); });
      renderTotals();
      cards.forEach(cardRender);
      heroUpdate(); sheetPicker.update();
    }).catch(() => { /* the build-time rate stays */ });
  refreshRate();
  setInterval(refreshRate, 30 * 60 * 1000);
}
