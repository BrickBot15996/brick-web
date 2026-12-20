// Same behaviour as the website's home FAQ: one item open at a time, animated height (copied from apps/website Home.astro).
const items = [...document.querySelectorAll<HTMLDetailsElement>('.faq__item')];
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const running = new WeakMap<HTMLDetailsElement, Animation>();
const frame = (d: HTMLDetailsElement) => d.offsetHeight - d.clientHeight; // the border-top
const closedH = (d: HTMLDetailsElement) => d.querySelector('summary')!.offsetHeight + frame(d);

// Animate the item's height from where it is right now to `to`. A cancelled animation's events arrive late, so they only
// touch the item if they still belong to the current animation: otherwise a stale cancel would unclip an item mid-animation.
function run(d: HTMLDetailsElement, from: number, to: number, done?: () => void) {
  running.get(d)?.cancel();
  running.delete(d);
  if (reduce.matches || from === to) { d.style.overflow = ''; done?.(); return; }
  d.style.overflow = 'hidden';
  const a = d.animate({ height: [`${from}px`, `${to}px`] }, { duration: 380, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });
  running.set(d, a);
  a.onfinish = () => { if (running.get(d) !== a) return; running.delete(d); d.style.overflow = ''; done?.(); };
}
function show(d: HTMLDetailsElement) {
  const from = d.offsetHeight;   // read before touching anything: mid-animation this is the height on screen
  d.classList.add('is-open');
  d.open = true;
  run(d, from, d.querySelector('summary')!.offsetHeight + d.querySelector('p')!.offsetHeight + frame(d));
}
function hide(d: HTMLDetailsElement) {
  const from = d.offsetHeight;
  d.classList.remove('is-open');
  run(d, from, closedH(d), () => { d.open = false; });
}
items.forEach((d) => d.querySelector('summary')!.addEventListener('click', (e) => {
  e.preventDefault();
  if (d.classList.contains('is-open')) { hide(d); return; }
  items.forEach((o) => { if (o !== d && o.classList.contains('is-open')) hide(o); });
  show(d);
}));
