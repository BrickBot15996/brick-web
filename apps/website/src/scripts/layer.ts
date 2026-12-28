/**
 * Back closes the open layer (menu, photo viewer, donation pop-up) instead of leaving the page. An open layer holds one
 * history entry with the page's own address; one layer is open at a time.
 */
let close: (() => boolean | void) | null = null;
let leaving = false; // our own history.back() is on its way
let hold = false;    // going back must not undo the scroll to the last photo viewed

const push = () => {
  if (hold) history.scrollRestoration = 'manual';
  history.pushState({ layer: true }, '');
};

/** `onBack` closes the layer; it returns false to refuse (a payment is on its way). `holdScroll`: the layer scrolls the page itself. */
export const layerOpened = (onBack: () => boolean | void, holdScroll = false) => {
  hold = holdScroll;
  if (!close && !leaving) push();
  close = onBack;
};

/** The layer was closed by anything but Back. Safe to call when Back closed it. */
export const layerClosed = () => {
  if (!close) return;
  close = null;
  if (leaving) return;
  leaving = true;
  history.back();
};

/** Follow a link inside the layer: the new page takes the layer's history entry. */
export const layerLeave = (href: string) => {
  close = null;
  location.replace(href);
};

window.addEventListener('popstate', () => {
  if (leaving) {
    leaving = false;
    if (close) { push(); return; } // reopened before the browser got here
  } else if (close) {
    const c = close;
    close = null;
    if (c() === false) { push(); close = c; return; }
  }
  requestAnimationFrame(() => { if (!close) history.scrollRestoration = 'auto'; });
});
