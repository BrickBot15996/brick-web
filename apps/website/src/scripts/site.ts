/** Site behaviour: menu, nav state, reveals, field tape. */
import { withDe } from '../lib/ro';
import { layerClosed, layerLeave, layerOpened } from './layer';

const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
// Automated browsers (screenshots, audits) get the settled page: no scroll-gated states, no lazy gaps.
const settled = navigator.webdriver === true;
if (settled) document.documentElement.classList.add('settled');
if (settled) document.querySelectorAll<HTMLImageElement>('img[loading="lazy"]').forEach((i) => (i.loading = 'eager'));

// iOS Safari only shows :active styles once something listens for touches
document.addEventListener('touchstart', () => {}, { passive: true });

// Desktop dropdowns are CSS-only (hover, focus): Escape shuts the open one until the pointer or focus comes back to it
document.querySelectorAll<HTMLElement>('.nav__item.has-menu').forEach((item) => {
  const open = () => item.removeAttribute('data-shut');
  item.addEventListener('pointerenter', open);
  item.addEventListener('focusout', (e) => { if (!item.contains(e.relatedTarget as Node | null)) open(); });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !item.matches(':hover, :focus-within')) return;
    const inMenu = item.querySelector('.nav__menu')!.contains(document.activeElement);
    item.setAttribute('data-shut', '');
    if (inMenu) item.querySelector<HTMLElement>('.nav__link')!.focus();
  });
});

// Mobile menu: a root panel plus one drill-down panel per section with sub-pages. Panels animate their items in and out
// (data-anim, see global.css); the menu itself also animates out before it is hidden.
const toggle = document.querySelector<HTMLButtonElement>('.nav__toggle');
const menu = document.getElementById('mobile-menu');
if (toggle && menu) {
  const navEl = document.querySelector('[data-nav]');
  const panels = [...menu.querySelectorAll<HTMLElement>('[data-panel]')];
  const root = panels.find((p) => p.dataset.panel === 'root')!;
  const OUT_MS = reduce ? 0 : 260;
  let current = root;
  let timer = 0;

  const show = (panel: HTMLElement, anim: string) => { panel.hidden = false; panel.dataset.anim = anim; };
  // Animate `from` out and `to` in. The leaving panel is hidden once its items have left.
  const go = (to: HTMLElement, dir: 'fwd' | 'back') => {
    if (to === current) return;
    const from = current;
    current = to;
    from.dataset.anim = `out-${dir}`;
    from.inert = true;
    to.inert = false;
    show(to, dir);
    window.setTimeout(() => { if (current !== from) { from.hidden = true; from.removeAttribute('data-anim'); } }, OUT_MS);
  };
  const reset = () => {
    panels.forEach((p) => { p.hidden = p !== root; p.inert = false; p.removeAttribute('data-anim'); });
    menu.querySelectorAll('[data-open-panel]').forEach((b) => b.setAttribute('aria-expanded', 'false'));
    current = root;
  };

  // While the menu is open the page behind it can't be tabbed into or read out
  let behind: HTMLElement[] = [];
  const hold = (on: boolean) => {
    behind.forEach((el) => (el.inert = false));
    behind = on ? [...document.body.children].filter((el): el is HTMLElement => el instanceof HTMLElement && el !== navEl && !el.inert) : [];
    behind.forEach((el) => (el.inert = true));
  };
  // the phone's Back: up from a sub-panel first (false = the menu stays open), then out of the menu
  const onBack = () => {
    if (current === root) return set(false);
    current.querySelector<HTMLElement>('[data-back]')?.click();
    return false;
  };

  const set = (open: boolean) => {
    window.clearTimeout(timer);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', (open ? toggle.dataset.close : toggle.dataset.open) ?? '');
    document.body.style.overflow = open ? 'hidden' : '';
    hold(open);
    if (open) {
      // reopened while still closing: keep the panels as they are, so nothing blinks
      if (menu.hidden) { reset(); menu.hidden = false; show(root, 'open'); }
      menu.removeAttribute('data-closing');
      navEl?.toggleAttribute('data-menu', true);
      layerOpened(onBack);
    } else if (!menu.hidden) {
      layerClosed();
      if (menu.contains(document.activeElement)) toggle.focus({ preventScroll: true });
      menu.setAttribute('data-closing', '');
      timer = window.setTimeout(() => {
        menu.hidden = true;
        menu.removeAttribute('data-closing');
        navEl?.toggleAttribute('data-menu', false);
        reset();
      }, OUT_MS);
    }
  };
  toggle.addEventListener('click', () => set(toggle.getAttribute('aria-expanded') !== 'true'));
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || menu.hidden) return;
    if (current !== root) { current.querySelector<HTMLElement>('[data-back]')?.click(); return; }
    set(false); toggle.focus();
  });
  menu.addEventListener('click', (e) => {
    const el = e.target as HTMLElement;
    const opener = el.closest<HTMLButtonElement>('[data-open-panel]');
    if (opener) {
      const panel = panels.find((p) => p.dataset.panel === opener.dataset.openPanel)!;
      opener.setAttribute('aria-expanded', 'true');
      go(panel, 'fwd');
      panel.querySelector<HTMLElement>('[data-back]')?.focus({ preventScroll: true });
      menu.scrollTop = 0;
      return;
    }
    if (el.closest('[data-back]')) {
      const id = current.dataset.panel;
      go(root, 'back');
      const back = menu.querySelector<HTMLElement>(`[data-open-panel="${id}"]`);
      back?.setAttribute('aria-expanded', 'false');
      back?.focus({ preventScroll: true });
    }
  });
  // Any link in the header while the menu is open (the menu's, the logo, the language)
  navEl?.addEventListener('click', (ev) => {
    const e = ev as MouseEvent;
    const a = (e.target as HTMLElement).closest('a');
    if (!a || toggle.getAttribute('aria-expanded') !== 'true') return;
    if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (a.target !== '_blank') {
      e.preventDefault();
      // this very page: closing the menu is all there is to do
      if (a.href !== location.href) layerLeave(a.href);
    }
    set(false);
  });
  window.matchMedia('(min-width: 1181px)').addEventListener('change', (m) => m.matches && set(false));
}

// Nav border once the page scrolls; on the home page, also its wordmark once the hero's has gone under it (phones, global.css)
const nav = document.querySelector<HTMLElement>('[data-nav]');
const heroName = document.querySelector('.hero__wordmark');

let ticking = false;
const onScroll = () => {
  nav?.toggleAttribute('data-scrolled', window.scrollY > 8);
  if (nav && heroName) nav.toggleAttribute('data-named', heroName.getBoundingClientRect().bottom <= nav.getBoundingClientRect().bottom);
  ticking = false;
};
window.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
onScroll();

// Sponsorship packages: the highlight slides to the package pointed at or focused, and stays there. "I want …" follows the mouse.
document.querySelectorAll<HTMLElement>('.tiers__cols').forEach((cols) => {
  const board = cols.parentElement!;
  const want = board.querySelector<HTMLElement>('.tiers__want')!;
  const names = want.querySelector<HTMLElement>('.tiers__names')!;
  const head = cols.querySelector('thead')!;
  const picks = [...cols.querySelectorAll('.tiers__pick')];
  const labels = [...names.children] as HTMLElement[];
  let mouse = { clientX: 0, clientY: 0 };
  let at = -1;
  let width = 0; // the label's, once it has its new size
  const place = () => {
    const box = board.getBoundingClientRect();
    // stays inside the board, which cuts off what sticks out: moved left at its right edge, above the mouse at its bottom
    const x = Math.min(mouse.clientX - box.left + 14, box.width - width - 8);
    const y = mouse.clientY - box.top;
    const top = y + 20 + want.offsetHeight + 8 > box.height ? y - want.offsetHeight - 10 : y + 20;
    // never over the header row: it would cover the prices
    want.style.translate = `${x}px ${Math.max(top, head.getBoundingClientRect().bottom - box.top + 6)}px`;
  };
  const name = (i: number) => {
    at = i;
    const w = labels[i].offsetWidth + 1; // + 1: offsetWidth is rounded
    width = want.offsetWidth - names.offsetWidth + w;
    names.style.width = `${w}px`;
    labels.forEach((l, j) => l.classList.toggle('is-at', j === i));
  };
  picks.forEach((a, i) => {
    for (const ev of ['pointerenter', 'focus']) a.addEventListener(ev, () => cols.style.setProperty('--at', String(i + 1)));
  });
  cols.addEventListener('pointermove', (e) => {
    const i = picks.indexOf((e.target as Element).closest('.tiers__pick')!);
    if (e.pointerType !== 'mouse' || i < 0) { want.classList.remove('is-on'); return; }
    mouse = e;
    if (i !== at) name(i);
    place();
    want.classList.add('is-on');
  });
  cols.addEventListener('pointerleave', () => want.classList.remove('is-on'));
  window.addEventListener('scroll', () => { if (want.classList.contains('is-on')) place(); }, { passive: true });
});

// Heading reveals
const reveals = document.querySelectorAll<HTMLElement>('[data-reveal]');
if ('IntersectionObserver' in window && !reduce && !settled) {
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
  }, { rootMargin: '0px 0px -12% 0px' });
  reveals.forEach((el) => io.observe(el));
} else {
  reveals.forEach((el) => el.classList.add('is-in'));
}

// Groups that rise in item by item (styles/motion.css). Only what is still below the screen is held back, so nothing that
// was already painted disappears, and without JS everything is simply there.
const ENTER = ['.rows > li', '.steps > li', '.does > li', '.reach__list > li', '.awards > li', '.checks > li', '.timeline > li',
  '.faq__item', '.pfacts > div', '.facts > div', '.projs > li', '.posts > li', '.masonry > li', '.groups > li', '.logos > li', '.swall--full > li', '.kit > li',
  '.dphotos > li', '.stable tbody tr', '.score__table tr', '.pstat', '.sbuild__card', '.give__card', '.desc', '.bank', '.way', '.note',
  '.lead', '.intro__ftc', '.tiers', '.score__board', 'figure.board'].join();
if ('IntersectionObserver' in window && !reduce && !settled) {
  const io = new IntersectionObserver((entries) => {
    entries.filter((e) => e.isIntersecting).forEach((e, i) => {
      const el = e.target as HTMLElement;
      el.style.setProperty('--d', String(Math.min(i, 6)));
      el.classList.replace('wait', 'enter');
      io.unobserve(el);
    });
  }, { rootMargin: '0px 0px -8% 0px' });
  // measure first, then write; an item inside another one moves with it
  [...document.querySelectorAll<HTMLElement>(ENTER)]
    .filter((el) => el.getBoundingClientRect().top > window.innerHeight && !el.parentElement!.closest(ENTER))
    .forEach((el) => { el.classList.add('wait'); io.observe(el); });
}

// Marquees (field tape; data-marquee="back" rolls the other way): one shared rAF loop, only for those in view.
// Constant auto-scroll + nudged by page scroll + draggable (mouse and touch). Reduced motion: still (draggable), no scroll coupling.
{
  type M = { el: HTMLElement; run: HTMLElement; dir: 1 | -1; unit: number; off: number; speed: number; vel: number; drag: boolean; hover: boolean; seen: boolean };
  const AUTO = reduce ? 0 : 42;    // px per second
  const all: M[] = [];
  const live = new Set<M>();
  let raf = 0, last = 0, lastY = window.scrollY, pending = 0;

  const measure = (m: M) => {
    const first = m.run.firstElementChild as HTMLElement | null;
    if (!first) return;
    m.unit = first.getBoundingClientRect().width;
    if (!m.unit) return;
    const need = m.el.clientWidth + m.unit;
    while (m.run.scrollWidth < need + m.unit && m.run.children.length < 24) {   // keep the loop seamless on wide screens
      const c = first.cloneNode(true) as HTMLElement;
      c.setAttribute('aria-hidden', 'true');
      c.querySelectorAll('a').forEach((a) => a.setAttribute('tabindex', '-1'));
      m.run.append(c);
    }
  };
  const paint = (m: M) => {
    if (m.unit) m.run.style.transform = `translate3d(${-(((m.off % m.unit) + m.unit) % m.unit)}px,0,0)`;
  };
  const frame = (t: number) => {
    const dt = Math.min(0.05, (t - last) / 1000 || 0.016); last = t;
    const nudge = reduce ? 0 : pending * 0.2; pending -= nudge;
    live.forEach((m) => {
      if (m.drag) return;
      m.off += ((m.hover ? 0 : AUTO * dt) + nudge) * m.dir + m.vel * dt;
      m.vel *= Math.exp(-dt * 3.5);
      if (Math.abs(m.vel) < 4) m.vel = 0;
      paint(m);
    });
    // with no auto-roll, the loop only runs while a flick is still gliding
    raf = [...live].some((m) => AUTO || m.vel) ? requestAnimationFrame(frame) : 0;
  };
  const wake = () => { if (!raf && live.size) { last = performance.now(); raf = requestAnimationFrame(frame); } };

  document.querySelectorAll<HTMLElement>('[data-marquee]').forEach((el) => {
    const run = el.querySelector<HTMLElement>('[data-marquee-run]');
    if (!run) return;
    const m: M = { el, run, dir: el.dataset.marquee === 'back' ? -1 : 1, unit: 0, off: 0, vel: 0, drag: false, hover: false, seen: false };
    all.push(m);
    measure(m);

    // drag: capture the pointer only once it really moves, so plain clicks on links still work
    // the ribbons of one tape move together: the other one mirrors the drag, as it does when they roll
    const mate = () => all.find((o) => o !== m && o.el.parentElement === el.parentElement);
    let id = -1, x0 = 0, lx = 0, lt = 0, moved = false, v = 0;
    el.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      id = e.pointerId; x0 = lx = e.clientX; lt = e.timeStamp; moved = false; v = 0; m.vel = 0;
      const o = mate(); if (o) o.vel = 0;
    });
    el.addEventListener('pointermove', (e) => {
      if (e.pointerId !== id) return;
      if (!moved) {
        if (Math.abs(e.clientX - x0) < 6) return;
        moved = true; m.drag = true; el.classList.add('is-dragging');
        try { el.setPointerCapture(id); } catch { /* ignore */ }
      }
      const dx = e.clientX - lx, dts = Math.max(1, e.timeStamp - lt) / 1000;
      m.off -= dx; v = v * 0.6 + (-dx / dts) * 0.4; lx = e.clientX; lt = e.timeStamp;
      paint(m);
      const o = mate(); if (o) { o.drag = true; o.off += dx; paint(o); }
    });
    const end = (e: PointerEvent) => {
      if (e.pointerId !== id) return;
      id = -1;
      if (moved) {
        m.drag = false; el.classList.remove('is-dragging');
        m.vel = Math.abs(v) > 60 ? Math.max(-2500, Math.min(2500, v)) : 0;
        const o = mate(); if (o) { o.drag = false; o.vel = -m.vel; }
        wake();
        // the click that follows a drag must not activate a link
        const stop = (c: Event) => { c.preventDefault(); c.stopPropagation(); };
        el.addEventListener('click', stop, { capture: true, once: true });
        setTimeout(() => el.removeEventListener('click', stop, { capture: true }), 80);
      }
    };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
    el.addEventListener('dragstart', (e) => e.preventDefault());
    // hold still while a mouse rests on it or a link inside has keyboard focus, so logos can be clicked
    if (el.querySelector('a')) {
      el.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') m.hover = true; });
      el.addEventListener('pointerleave', () => { m.hover = false; });
      el.addEventListener('focusin', () => { m.hover = true; });
      el.addEventListener('focusout', () => { m.hover = false; });
    }
  });

  if (all.length) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        const m = all.find((a) => a.el === en.target)!;
        if (en.isIntersecting) { if (!m.seen) { m.seen = true; measure(m); } live.add(m); } else live.delete(m);
      });
      wake();
    }, { rootMargin: '80px' });
    all.forEach((m) => io.observe(m.el));
    const ro = new ResizeObserver(() => all.forEach(measure));
    all.forEach((m) => { ro.observe(m.el); if (m.run.firstElementChild) ro.observe(m.run.firstElementChild); });
    window.addEventListener('load', () => all.forEach(measure));
    window.addEventListener('scroll', () => {
      pending += Math.max(-120, Math.min(120, window.scrollY - lastY)) * 1.1; lastY = window.scrollY;
    }, { passive: true });
  }
}

// Filter chips: [data-filter-scope] holds chips [data-filter] and items [data-item]
document.querySelectorAll<HTMLElement>('[data-filter-scope]').forEach((scope) => {
  const chips = scope.querySelectorAll<HTMLButtonElement>('[data-filter]');
  chips.forEach((chip) => chip.addEventListener('click', () => {
    const v = chip.dataset.filter ?? '';
    chips.forEach((c) => c.setAttribute('aria-pressed', String(c === chip)));
    // ?season= keeps the choice across reloads, Back and shared links (restored before paint by FilterRestore.astro)
    const url = new URL(location.href);
    if (chip === chips[0]) url.searchParams.delete('season'); else url.searchParams.set('season', v);
    history.replaceState(history.state, '', url);
    let n = 0;
    scope.querySelectorAll<HTMLElement>('[data-item]').forEach((it) => {
      const was = it.hidden;
      it.hidden = !!v && it.dataset.item !== v;
      // what the filter brings back rises in, first ones first
      if (was && !it.hidden) { it.classList.remove('wait'); it.classList.add('enter'); it.style.setProperty('--d', String(Math.min(n++, 8))); }
    });
  }));
});

// The language switch keeps the page's query (?season=, ?dept=). Capture phase: the href is right before anything follows it.
for (const type of ['click', 'auxclick', 'contextmenu']) document.addEventListener(type, (e) => {
  const a = (e.target as Element).closest?.<HTMLAnchorElement>('a.nav__lang');
  if (a) a.search = location.search;
}, true);

// BrickLog filters: AND across facets, OR within topic/project, one season; state lives in ?season=&topic=a,b&project=x
document.querySelectorAll<HTMLElement>('[data-blogfilter]').forEach((root) => {
  const bar = root.querySelector<HTMLElement>('[data-bfilter]');
  if (!bar) return;
  bar.hidden = false;
  const chips = [...root.querySelectorAll<HTMLButtonElement>('[data-facet]')];
  const items = [...root.querySelectorAll<HTMLElement>('[data-item]')];
  const panel = root.querySelector<HTMLElement>('[data-bf-panel]')!;
  const toggle = root.querySelector<HTMLButtonElement>('[data-bf-toggle]')!;
  const badge = root.querySelector<HTMLElement>('[data-bf-badge]')!;
  const count = root.querySelector<HTMLElement>('[data-bf-count]')!;
  const empty = root.querySelector<HTMLElement>('[data-bf-empty]')!;
  const clears = root.querySelectorAll<HTMLElement>('[data-bf-clear]');
  const facets = ['season', 'topic', 'project'];
  const sel: Record<string, Set<string>> = { season: new Set(), topic: new Set(), project: new Set() };
  const valid = (f: string) => new Set(chips.filter((c) => c.dataset.facet === f).map((c) => c.dataset.value!));
  const q = new URLSearchParams(location.search);
  facets.forEach((f) => {
    const ok = valid(f);
    (q.get(f) ?? '').split(',').filter((v) => ok.has(v)).slice(0, f === 'season' ? 1 : 99).forEach((v) => sel[f].add(v));
  });
  const attr: Record<string, string> = { season: 'season', topic: 'topics', project: 'projects' };
  const mql = matchMedia('(max-width: 720px)');
  const setOpen = (open: boolean) => { toggle.setAttribute('aria-expanded', String(open)); if (open) panel.removeAttribute('data-collapsed'); else panel.setAttribute('data-collapsed', ''); };
  const apply = () => {
    let n = 0;
    items.forEach((it) => {
      const show = facets.every((f) => !sel[f].size || (it.dataset[attr[f]] ?? '').split(' ').some((v) => sel[f].has(v)));
      it.hidden = !show; if (show) n++;
    });
    chips.forEach((c) => c.setAttribute('aria-pressed', String(sel[c.dataset.facet!].has(c.dataset.value!))));
    const active = facets.reduce((a, f) => a + sel[f].size, 0);
    badge.textContent = String(active); badge.hidden = !active;
    bar.querySelector<HTMLElement>('[data-bf-clear]')!.hidden = !active;
    count.textContent = n === 0 ? root.dataset.none! : n === 1 ? root.dataset.one! : root.dataset.many!.replace('{n}', document.documentElement.lang === 'ro' ? withDe(n) : String(n));
    empty.hidden = n !== 0;
    const next = new URLSearchParams();
    facets.forEach((f) => { if (sel[f].size) next.set(f, [...sel[f]].join(',')); });
    const qs = next.toString().replace(/%2C/g, ',');
    history.replaceState(null, '', location.pathname + (qs ? '?' + qs : '') + location.hash);
  };
  chips.forEach((c) => c.addEventListener('click', () => {
    const f = c.dataset.facet!, v = c.dataset.value!;
    if (sel[f].has(v)) sel[f].delete(v);
    else { if (c.dataset.multi !== '1') sel[f].clear(); sel[f].add(v); }
    apply();
  }));
  clears.forEach((b) => b.addEventListener('click', () => { facets.forEach((f) => sel[f].clear()); apply(); }));
  toggle.addEventListener('click', () => setOpen(toggle.getAttribute('aria-expanded') !== 'true'));
  setOpen(!mql.matches || facets.some((f) => sel[f].size > 0));
  mql.addEventListener('change', () => setOpen(!mql.matches));
  apply();
});

// The score tables stack on phones (pages.css): nothing scrolls there, so their scroll region is not a focus stop.
const stacked = matchMedia('(max-width: 760px)');
const scrollStops = () => document.querySelectorAll('.scoretable').forEach((el) => (stacked.matches ? el.removeAttribute('tabindex') : el.setAttribute('tabindex', '0')));
stacked.addEventListener('change', scrollStops);
scrollStops();

// Copy buttons (IBAN, press descriptions)
document.querySelectorAll<HTMLButtonElement>('[data-copy]').forEach((btn) => {
  // both labels share one grid cell (pages.css), so the button is as wide as the longer one from the start
  const faces = [btn.textContent, btn.dataset.copied ?? btn.textContent].map((text) => Object.assign(document.createElement('span'), { textContent: text }));
  btn.classList.add('copybtn');
  btn.replaceChildren(...faces);
  btn.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(btn.dataset.copy ?? ''); } catch { return; }
    btn.toggleAttribute('data-done', true);
    const status = btn.parentElement?.querySelector<HTMLElement>('[data-copy-status]');
    if (status) status.textContent = btn.dataset.copied ?? '';
    setTimeout(() => { btn.removeAttribute('data-done'); if (status) status.textContent = ''; }, 2200);
  });
});

document.addEventListener('dragstart', (e) => { if (e.target instanceof HTMLImageElement) e.preventDefault(); }); // no image dragging

// Download buttons: browsers ignore `download` on links to another origin (the CDN) and just open the file, so fetch it
// (the CDN allows the site origins through CORS) and save it under a readable name. If the fetch fails, open it as before.
document.addEventListener('click', async (e) => {
  const a = (e.target as HTMLElement).closest<HTMLAnchorElement>('a[download]');
  if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const url = new URL(a.href, location.href);
  if (url.origin === location.origin) return;
  e.preventDefault();
  // "press/photos/team.k3f9a2-1600.webp" -> "brickbot-team.webp"
  const leaf = url.pathname.split('/').pop() ?? 'file';
  const clean = leaf.replace(/\.[a-z0-9]{6}(-\d+)?(\.[a-z0-9]+)$/, '$2');
  const name = a.getAttribute('download') || (clean.startsWith('brickbot') ? clean : `brickbot-${clean}`);
  a.setAttribute('aria-busy', 'true');
  try {
    const res = await fetch(url, { mode: 'cors' });
    if (!res.ok) throw new Error(String(res.status));
    const blob = URL.createObjectURL(await res.blob());
    const tmp = Object.assign(document.createElement('a'), { href: blob, download: name });
    document.body.append(tmp); tmp.click(); tmp.remove();
    setTimeout(() => URL.revokeObjectURL(blob), 10000);
  } catch {
    window.open(url, '_blank', 'noopener');
  } finally {
    a.removeAttribute('aria-busy');
  }
});

// Lightbox: any <button data-lightbox> wrapping an <img> opens it full and uncropped.
// Triggers inside the same [data-lightbox-group] are stepped through with the arrows; others stand alone.
const dialog = document.querySelector<HTMLDialogElement>('[data-lightbox-dialog]');
if (dialog) {
  const media = dialog.querySelector<HTMLElement>('[data-lightbox-media]')!;
  const cap = dialog.querySelector<HTMLElement>('[data-lightbox-cap]')!;
  const steps = dialog.querySelectorAll<HTMLButtonElement>('[data-lightbox-step]');
  // images inside post bodies (rendered from rich text) get the same button
  document.querySelectorAll<HTMLImageElement>('.prose img').forEach((img) => {
    if (img.closest('a, button')) return;
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'zoom zoom--inline'; b.dataset.lightbox = '';
    b.setAttribute('aria-label', `${document.documentElement.lang === 'ro' ? 'Mărește fotografia' : 'Enlarge photo'}${img.alt ? `: ${img.alt}` : ''}`);
    img.replaceWith(b); b.append(img);
  });
  let list: HTMLButtonElement[] = [];
  let at = 0;
  let opener: HTMLElement | null = null;
  // How the lightbox was last driven: focus goes back to the photo on close, but only shows its ring for keyboard users.
  let byKeyboard = false;
  dialog.addEventListener('keydown', () => { byKeyboard = true; });
  dialog.addEventListener('pointerdown', () => { byKeyboard = false; });
  const groupOf = (b: HTMLButtonElement) => {
    const g = b.closest('[data-lightbox-group]');
    return g ? [...g.querySelectorAll<HTMLButtonElement>('[data-lightbox]')].filter((x) => !x.closest('[hidden]')) : [b];
  };
  const show = (i: number) => {
    at = (i + list.length) % list.length;
    const trigger = list[at];
    const src = trigger.querySelector('img');
    if (trigger.dataset.video) {
      // A clip on the CDN (Gallery): plays in the viewer, with its poster before it starts.
      const v = document.createElement('video');
      v.src = trigger.dataset.video; v.controls = true; v.autoplay = true; v.playsInline = true;
      if (src) v.poster = src.dataset.full || src.src;
      media.replaceChildren(v);
    } else if (trigger.dataset.youtube) {
      // A long video on YouTube (Gallery), through the privacy-friendly domain.
      const f = document.createElement('iframe');
      f.src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(trigger.dataset.youtube)}?autoplay=1&rel=0`;
      f.title = trigger.getAttribute('aria-label') ?? 'Video'; f.allow = 'autoplay; encrypted-media; picture-in-picture'; f.allowFullscreen = true;
      media.replaceChildren(f);
    } else if (src) {
      const img = document.createElement('img');
      // the thumbnail already on the page stands in until the full file is here
      const full = src.dataset.full || src.currentSrc || src.src;
      const ready = src.complete && src.naturalWidth ? src.currentSrc || src.src : '';
      img.src = ready || full; img.alt = src.alt;
      if (ready && ready !== full) {
        const big = new Image();
        big.src = full;
        big.decode().then(() => { img.src = full; }, () => {});
      }
      // Scale to fill the viewer whatever the file's pixel size (pages.css), from the original's proportions on the page.
      const ar = (w: number, h: number) => { if (w && h) img.style.setProperty('--ar', String(w / h)); };
      ar(Number(src.getAttribute('width')), Number(src.getAttribute('height')));
      if (!img.style.getPropertyValue('--ar')) img.addEventListener('load', () => ar(img.naturalWidth, img.naturalHeight), { once: true });
      media.replaceChildren(img);
    }
    cap.textContent = captionOf(trigger);
    const shown = media.querySelector('img');
    if (shown && shown.alt === cap.textContent) shown.alt = ''; // said once, by the caption
    steps.forEach((s) => (s.hidden = list.length < 2));
    for (const n of [at - 1, at + 1]) {
      const b = list[(n + list.length) % list.length];
      const full = b !== trigger && !b.dataset.video ? b.querySelector('img')?.dataset.full : undefined;
      if (full) new Image().src = full;
    }
  };
  // a figcaption, or the line under the figure on the Season, Press and Team grids (without its Download link)
  const captionOf = (b: HTMLElement) => {
    const el = b.closest('figure')?.querySelector('figcaption') ?? b.closest('li')?.querySelector('.groups__cap');
    if (!el) return '';
    const c = el.cloneNode(true) as HTMLElement;
    c.querySelectorAll('a[download]').forEach((a) => a.remove());
    return c.textContent!.replace(/[\s·]+$/, '').trim();
  };
  // The photo grows out of its place on the page to the middle of the screen, and shrinks back on close.
  // Only transform and clip-path animate; the clip reproduces the thumbnail's crop so the picture doesn't squash.
  const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';
  const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fly = (thumb: HTMLImageElement, full: HTMLElement, opening: boolean) => {
    const from = thumb.getBoundingClientRect();
    const to = full.getBoundingClientRect();
    if (!from.width || !to.width) return null;
    const s = Math.max(from.width / to.width, from.height / to.height);
    const dx = from.left + from.width / 2 - (to.left + to.width / 2);
    const dy = from.top + from.height / 2 - (to.top + to.height / 2);
    const cx = Math.max(0, (to.width - from.width / s) / 2);
    const cy = Math.max(0, (to.height - from.height / s) / 2);
    const small = { transform: `translate(${dx}px, ${dy}px) scale(${s})`, clipPath: `inset(${cy}px ${cx}px round ${8 / s}px)` };
    const big = { transform: 'translate(0, 0) scale(1)', clipPath: 'inset(0px 0px round 0px)' };
    return full.animate(opening ? [small, big] : [big, small], { duration: opening ? 420 : 300, easing: EASE, fill: 'both' });
  };
  const chrome = () => [...dialog.querySelectorAll<HTMLElement>('.lightbox__btn:not([hidden]), figcaption')];
  const fade = (to: number, ms: number) => {
    // on the way out, from wherever a swipe down left it
    const o = to ? [0, 1] : [Number(dialog.style.getPropertyValue('--fade') || 1), 0];
    const all = chrome().map((el) => el.animate({ opacity: o }, { duration: ms, easing: 'ease-out', fill: 'both' }));
    try { all.push(dialog.animate({ opacity: o }, { duration: ms, easing: 'ease-out', pseudoElement: '::backdrop', fill: 'both' } as KeyframeAnimationOptions)); } catch { /* no backdrop animation here */ }
    // faded in is the resting state: let go, so a swipe can dim them again
    if (to) all.forEach((a) => a.finished.then(() => a.cancel(), () => {}));
  };
  // The photo's own spot on the page stays empty while it is shown big, so it never peeks through the backdrop.
  let hiddenThumb: HTMLImageElement | null = null;
  const hideThumb = (t: HTMLImageElement | null | undefined) => {
    if (hiddenThumb) hiddenThumb.style.visibility = '';
    hiddenThumb = t ?? null;
    if (hiddenThumb) hiddenThumb.style.visibility = 'hidden';
  };
  let closing = false;
  const open = async (b: HTMLButtonElement) => {
    const thumb = b.querySelector<HTMLImageElement>('img');
    const img = media.querySelector('img');
    const animated = !!thumb && !!img && !still();
    // Keep the backdrop clear while the picture loads: the page must not go dark before the photo starts to grow.
    if (animated) dialog.dataset.opening = '';
    dialog.showModal();
    layerOpened(dismiss, true);
    document.documentElement.style.overflow = 'hidden';
    if (!animated) return;
    img.style.visibility = 'hidden';
    chrome().forEach((el) => (el.style.opacity = '0'));
    // wait for the picture (briefly), so its final size is known
    await Promise.race([img.decode().catch(() => {}), new Promise((r) => setTimeout(r, 700))]);
    if (!dialog.open) return;
    const a = fly(thumb, img, true);
    delete dialog.dataset.opening;
    if (!a) { img.style.visibility = ''; chrome().forEach((el) => (el.style.opacity = '')); return; }
    img.style.visibility = '';
    hideThumb(thumb);
    fade(1, 320);
    chrome().forEach((el) => (el.style.opacity = ''));
    a.finished.then(() => a.cancel(), () => {}); // rejects when closed mid-opening
  };
  const dismiss = () => {
    if (closing) return;
    dropGhosts();
    const img = media.querySelector('img');
    const thumb = list[at]?.querySelector<HTMLImageElement>('img');
    const r = thumb?.getBoundingClientRect();
    const onScreen = r && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth;
    if (!img || !thumb || !onScreen || still()) { dialog.close(); return; }
    closing = true;
    const a = fly(thumb, img, false);
    if (!a) { closing = false; dialog.close(); return; }
    hideThumb(thumb);
    fade(0, 260);
    a.finished.catch(() => {}).then(() => { closing = false; dialog.close(); });
  };
  document.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-lightbox]');
    if (!b || !(b.querySelector('img') || b.dataset.youtube)) return;
    opener = b; list = groupOf(b); show(list.indexOf(b));
    byKeyboard = e.detail === 0; // a click with no pointer behind it came from Enter or Space
    open(b);
  });
  dialog.addEventListener('cancel', (e) => { e.preventDefault(); dismiss(); }); // Esc
  dialog.querySelector('[data-lightbox-close]')?.addEventListener('click', dismiss);
  // Next or previous photo: it slides in from the side it comes from. After a swipe (`from`, where the finger left it)
  // the old one also carries on off the screen.
  const dropGhosts = () => media.querySelectorAll('[data-ghost]').forEach((g) => g.remove());
  const step = (dir: number, from?: number) => {
    if (list.length < 2 || closing) return;
    dropGhosts();
    const old = media.firstElementChild as HTMLElement | null;
    const box = from !== undefined && old instanceof HTMLImageElement && !still() ? old.getBoundingClientRect() : null;
    show(at + dir);
    if (hiddenThumb) hideThumb(list[at]?.querySelector('img'));
    const el = media.firstElementChild as HTMLElement | null;
    if (!el || still()) return;
    const timing = { duration: 280, easing: EASE };
    if (from === undefined) { el.animate([{ translate: `${dir * 24}% 0`, opacity: 0 }, { translate: '0 0', opacity: 1 }], timing); return; }
    // the two move as one strip, so no gap opens between them
    const way = from + dir * innerWidth;
    el.animate([{ translate: `${way}px 0` }, { translate: '0 0' }], timing);
    if (!box || !old) return;
    old.dataset.ghost = '';
    Object.assign(old.style, { position: 'fixed', left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px`, height: `${box.height}px`, margin: '0', translate: '', visibility: '', pointerEvents: 'none' });
    old.setAttribute('aria-hidden', 'true');
    media.append(old);
    old.animate({ translate: ['0 0', `${-way}px 0`] }, { ...timing, fill: 'forwards' }).finished.then(() => old.remove(), () => {});
  };
  steps.forEach((b) => b.addEventListener('click', () => step(Number(b.dataset.lightboxStep))));
  dialog.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') step(1);
    if (e.key === 'ArrowLeft') step(-1);
  });
  // Swiping (touch and pen): the photo follows the finger. Sideways moves on, down closes; a short quick flick counts too.
  const FLICK = 0.11; // px per ms
  type Swipe = { id: number; x: number; y: number; axis: '' | 'x' | 'y'; d: number; t: number; v: number };
  let swipe: Swipe | null = null;
  const zoomed = () => (window.visualViewport?.scale ?? 1) > 1.01;
  window.visualViewport?.addEventListener('resize', () => dialog.toggleAttribute('data-zoomed', zoomed()));
  const undim = () => {
    delete dialog.dataset.dragging;
    dialog.style.removeProperty('--fade');
    chrome().forEach((el) => (el.style.opacity = ''));
  };
  const springBack = (el: HTMLElement | null) => {
    const from = el?.style.translate;
    if (el) el.style.translate = '';
    undim();
    if (el && from && !still()) el.animate([{ translate: from }, { translate: '0 0' }], { duration: 220, easing: EASE });
  };
  media.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' || closing) return;
    const el = media.firstElementChild as HTMLElement | null;
    // a second finger is a pinch, not a swipe
    if (!e.isPrimary || zoomed()) { if (swipe) { swipe = null; springBack(el); } return; }
    // the clip's own controls keep their drags
    if (el instanceof HTMLVideoElement && e.clientY > el.getBoundingClientRect().bottom - 64) return;
    // caught while still moving: carry on from where it is on screen
    let x = 0, y = 0;
    if (el) {
      const now = getComputedStyle(el).translate.split(' ').map(parseFloat);
      x = now[0] || 0; y = now[1] || 0;
      dropGhosts();
      el.getAnimations().forEach((a) => a.cancel());
      el.style.translate = x || y ? `${x}px ${y}px` : '';
    }
    swipe = { id: e.pointerId, x: e.clientX - x, y: e.clientY - y, axis: x ? 'x' : y ? 'y' : '', d: x || y, t: e.timeStamp, v: 0 };
  });
  media.addEventListener('pointermove', (e) => {
    if (swipe?.id !== e.pointerId) return;
    const dx = e.clientX - swipe.x, dy = e.clientY - swipe.y;
    if (!swipe.axis) {
      if (Math.hypot(dx, dy) < 8) return;
      swipe.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
    }
    const d = swipe.axis === 'x' ? dx : dy;
    swipe.v = (d - swipe.d) / Math.max(e.timeStamp - swipe.t, 8);
    swipe.d = d; swipe.t = e.timeStamp;
    const el = media.firstElementChild as HTMLElement | null;
    if (!el) return;
    if (swipe.axis === 'x') { el.style.translate = `${list.length < 2 ? d * 0.2 : d}px 0`; return; }
    el.style.translate = `0 ${d > 0 ? d : d * 0.2}px`; // nothing above: it resists
    const fade = 1 - Math.min(Math.max(d, 0) / (innerHeight * 0.6), 0.8);
    dialog.dataset.dragging = '';
    dialog.style.setProperty('--fade', String(fade));
    chrome().forEach((c) => (c.style.opacity = String(fade)));
  });
  const endSwipe = (e: PointerEvent) => {
    if (swipe?.id !== e.pointerId) return;
    const { axis, d, t, v: last } = swipe;
    swipe = null;
    const el = media.firstElementChild as HTMLElement | null;
    const v = e.timeStamp - t > 80 ? 0 : last; // a finger that stopped before lifting has no speed
    const flick = Math.abs(v) >= FLICK && Math.abs(d) > 20;
    const goes = e.type === 'pointerup' && (flick ? Math.sign(v) === Math.sign(d) : Math.abs(d) > (axis === 'x' ? 60 : 120));
    if (goes && axis === 'x' && list.length > 1) {
      step(d < 0 ? 1 : -1, d);
    } else if (goes && axis === 'y' && d > 0) {
      const thumb = list[at]?.querySelector('img')?.getBoundingClientRect();
      // back to its place on the page, or on down and out if that place is off screen
      if (still() || (el instanceof HTMLImageElement && thumb && thumb.bottom > 0 && thumb.top < innerHeight)) { dismiss(); undim(); return; }
      closing = true;
      fade(0, 200);
      const out = el?.animate({ translate: `0 ${innerHeight}px`, opacity: 0 }, { duration: 200, easing: 'ease-out', fill: 'forwards' });
      (out?.finished ?? Promise.resolve()).catch(() => {}).then(() => { closing = false; dialog.close(); });
    } else springBack(el);
  };
  media.addEventListener('pointerup', endSwipe);
  media.addEventListener('pointercancel', endSwipe);
  dialog.addEventListener('click', (e) => { if (e.target === dialog) dismiss(); });
  dialog.addEventListener('close', () => {
    layerClosed();
    document.documentElement.style.overflow = '';
    delete dialog.dataset.opening;
    swipe = null;
    undim();
    hideThumb(null);
    dialog.getAnimations({ subtree: true }).forEach((a) => a.cancel());
    media.replaceChildren();
    const back = list[at] ?? opener;
    if (!back) return;
    // After a pointer close, return focus without the keyboard ring. `focusVisible` covers current browsers;
    // data-quiet hides the ring where the option is ignored, until the next key press.
    if (!byKeyboard) back.setAttribute('data-quiet', '');
    back.focus({ preventScroll: false, focusVisible: byKeyboard } as FocusOptions);
  });
  document.addEventListener('keydown', () => document.querySelectorAll('[data-quiet]').forEach((el) => el.removeAttribute('data-quiet')));
  document.addEventListener('focusout', (e) => (e.target as HTMLElement).removeAttribute?.('data-quiet'));
}

// Countdown to the next event (days), refreshed on the client so a cached build stays right
document.querySelectorAll<HTMLElement>('[data-countdown]').forEach((el) => {
  const days = Math.max(0, Math.round((new Date(el.dataset.countdown + 'T00:00:00').getTime() - Date.now()) / 86400000));
  const ro = el.dataset.locale === 'ro';
  el.textContent = days === 0 ? (ro ? 'azi' : 'today') : days === 1 ? (ro ? 'mâine' : 'tomorrow') : ro ? `peste ${withDe(days)} zile` : `in ${days} days`;
});

// Contact form: preselect ?dept= and ?package=, validate, send to the Edge Function (nothing is stored, CLAUDE.md §3.9)
const form = document.querySelector<HTMLFormElement>('[data-contact]');
if (form) {
  const query = new URLSearchParams(location.search);
  const dept = query.get('dept');
  const select = form.querySelector<HTMLSelectElement>('[data-dept]');
  if (dept && select && [...select.options].some((o) => o.value === dept)) select.value = dept;
  // "Choose Gold" on the Partners page: ?package=Gold starts the subject line.
  const pkg = query.get('package')?.slice(0, 40);
  const subject = form.querySelector<HTMLInputElement>('[data-package]');
  if (pkg && subject && !subject.value) subject.value = `${subject.dataset.package}${pkg}`;
  const status = form.querySelector<HTMLElement>('[data-status]')!;
  const btn = form.querySelector<HTMLButtonElement>('button[type="submit"]')!;
  const d = form.dataset;
  const mail = `<a href="mailto:${d.email}">${d.email}</a>`;
  const fields = [...form.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input[required], textarea[required]')];
  /** Writes (or clears) the message under a field; true when the field is fine. */
  const checkField = (f: HTMLInputElement | HTMLTextAreaElement) => {
    const box = document.getElementById(f.getAttribute('aria-describedby')!)!;
    const value = f.value.trim();
    // The same address rule as the Edge Function (_shared/contact.ts), which is stricter than the browser's.
    const msg = !value ? box.dataset.required! : f.type === 'email' && !/^[^\s@<>(),;:"[\]\\]+@[^\s@<>(),;:"[\]\\]+\.[^\s@<>(),;:"[\]\\]{2,}$/.test(value) ? d.msgBadEmail! : '';
    box.textContent = msg;
    if (msg) f.setAttribute('aria-invalid', 'true'); else f.removeAttribute('aria-invalid');
    return !msg;
  };
  form.addEventListener('input', (e) => { const f = e.target as HTMLInputElement; if (f.hasAttribute('aria-invalid')) checkField(f); });
  const fail = (msg = '') => { status.innerHTML = `${msg} ${mail}.`; status.dataset.state = 'error'; };
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (btn.hasAttribute('aria-busy')) return;
    status.textContent = ''; delete status.dataset.state;
    const bad = fields.filter((f) => !checkField(f));
    if (bad.length) { bad[0].focus(); return; }
    if (!d.endpoint) { fail(d.msgOff); return; }
    const data = Object.fromEntries(new FormData(form)) as Record<string, string>;
    // No token: the bot check hasn't loaded or finished, and the function would refuse the message.
    if (form.querySelector('.cf-turnstile') && !data['cf-turnstile-response']) { fail(d.msgCheck); return; }
    // Not `disabled`, which would drop the focus.
    const label = btn.innerHTML;
    btn.style.width = `${btn.offsetWidth}px`; btn.setAttribute('aria-busy', 'true'); btn.textContent = d.msgSending ?? '';
    try {
      const res = await fetch(d.endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...data, token: data['cf-turnstile-response'] }) });
      if (!res.ok) throw new Error(String(res.status));
      form.reset(); status.textContent = d.msgOk ?? ''; status.dataset.state = 'ok';
    } catch {
      fail(d.msgErr);
    } finally {
      btn.removeAttribute('aria-busy'); btn.style.width = ''; btn.innerHTML = label;
      (window as unknown as { turnstile?: { reset: () => void } }).turnstile?.reset();
    }
  });
}
