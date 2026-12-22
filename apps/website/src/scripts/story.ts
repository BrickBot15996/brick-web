/**
 * The home page story: scroll position becomes CSS custom properties, and story.css does the rest.
 * [data-pin] is a tall section with a sticky stage: --p runs 0 to 1 while the stage is held. [data-pass] is an ordinary
 * section: --p runs 0 to 1 from entering at the bottom to leaving at the top. Reduced motion or no JS: `.is-live` is
 * never set and every chapter is a plain, readable section.
 */
const tale = document.querySelector<HTMLElement>('.tale.is-live');
if (tale) {
  const clamp = (n: number) => Math.min(1, Math.max(0, n));
  const parts = [...tale.querySelectorAll<HTMLElement>('[data-pin], [data-pass]')].map((el) => ({ el, pin: 'pin' in el.dataset, p: -1 }));
  const steps = [...tale.querySelectorAll<HTMLElement>('[data-step]')];
  const last = Math.max(0, ...steps.map((s) => Number(s.dataset.step)));
  const digits = tale.querySelector<HTMLElement>('[data-year]');
  const copy = tale.querySelector<HTMLElement>('.open__copy');
  let step = -1, raf = 0, before = 0;

  // the rewind: which season is showing. 0 is the opening photo, `last` is 2016.
  const rewind = (p: number) => {
    if (copy) copy.inert = p > 0.12;
    const next = Math.round(clamp((p - 0.24) / 0.56) * last);
    if (next === step) return;
    step = next;
    for (const s of steps) s.classList.toggle('is-on', Number(s.dataset.step) === step);
    if (digits) digits.textContent = steps.find((s) => Number(s.dataset.step) === step)?.dataset.yy ?? '';
  };

  const measure = () => {
    const track = tale.querySelector<HTMLElement>('.trip__track');
    if (track) track.style.setProperty('--run', `${Math.max(0, track.scrollWidth - document.documentElement.clientWidth)}px`);
    wake();
  };

  function frame(now: number) {
    raf = 0;
    // a frame can be stamped before the event that asked for it
    const ease = 1 - Math.exp((-Math.min(50, Math.max(0, now - before)) / 1000) * 11);
    before = now;
    const vh = innerHeight;
    let moving = false;
    for (const part of parts) {
      const r = part.el.getBoundingClientRect();
      const to = part.pin ? clamp(-r.top / Math.max(1, r.height - vh)) : clamp((vh - r.top) / (r.height + vh));
      if (to === part.p) continue;
      // glide towards the scroll position, so a mouse wheel's jumps read as one movement
      const p = part.p < 0 || Math.abs(to - part.p) < 0.0004 ? to : part.p + (to - part.p) * ease;
      part.p = p;
      part.el.style.setProperty('--p', p.toFixed(4));
      if (part.el.classList.contains('open')) rewind(p);
      if (p !== to) moving = true;
    }
    if (moving) raf = requestAnimationFrame(frame);
  }
  function wake() { if (!raf) { before = performance.now(); raf = requestAnimationFrame(frame); } }

  addEventListener('scroll', wake, { passive: true });
  new ResizeObserver(measure).observe(tale);
  measure();
  // decode the rewind's photos ahead of time, so none of them flashes empty
  steps.forEach((s) => s.querySelector('img')?.decode().catch(() => {}));

  // the phone light follows the mouse
  const pits = tale.querySelector<HTMLElement>('.pits__stage');
  if (pits && matchMedia('(hover: hover) and (pointer: fine)').matches) {
    pits.addEventListener('pointermove', (e) => {
      const r = pits.getBoundingClientRect();
      pits.style.setProperty('--x', `${e.clientX - r.left}px`); pits.style.setProperty('--y', `${e.clientY - r.top}px`);
    });
  }
}
