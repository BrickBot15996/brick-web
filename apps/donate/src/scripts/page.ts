/** Small behaviours shared by every page: the copy buttons, the burger menu, the header on scroll. */
const copyBtns = document.querySelectorAll<HTMLButtonElement>('[data-copy]');
copyBtns.forEach((b) => {
  // without clipboard support the button stays hidden: the text is selectable on the page
  if (!navigator.clipboard) return;
  b.hidden = false;
  const label = b.textContent;
  b.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(b.dataset.copy ?? '');
      b.textContent = b.dataset.copied ?? '';
      let p = b.parentElement;
      while (p && !p.querySelector('[data-status]')) p = p.parentElement;
      p?.querySelector('[data-status]')?.replaceChildren(b.dataset.copied ?? '');
      setTimeout(() => { b.textContent = label; }, 2000);
    } catch { /* the user can still select the text */ }
  });
});

const hdr = document.querySelector<HTMLElement>('[data-hdr]');
const menu = document.querySelector<HTMLDetailsElement>('[data-menu]');
menu?.addEventListener('click', (e) => { if ((e.target as Element).closest('a')) menu.open = false; });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && menu?.open) { menu.open = false; menu.querySelector('summary')?.focus(); } });
if (hdr && !hdr.classList.contains('is-stuck')) {
  const onScroll = () => hdr.classList.toggle('is-stuck', scrollY > 8);
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();
}
