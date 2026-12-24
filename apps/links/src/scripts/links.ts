import { dayKey, isLive } from '../lib/day';

document.addEventListener('dragstart', (e) => { if (e.target instanceof HTMLImageElement) e.preventDefault(); }); // no image dragging

/** Shows and hides cards by their start/end dates, so a card appears or expires on its day without waiting for a rebuild. */
const today = dayKey();
document.querySelectorAll<HTMLElement>('[data-start], [data-end]').forEach((el) => { el.hidden = !isLive(el.dataset, today); });

// An icon file that is missing leaves the tile with the fallback link mark instead of empty.
document.querySelectorAll<HTMLImageElement>('.card__icon img').forEach((img) => {
  if (img.complete && !img.naturalWidth) img.remove();
  else img.addEventListener('error', () => img.remove());
});
