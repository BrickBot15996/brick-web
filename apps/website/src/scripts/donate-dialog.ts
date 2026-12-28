/** The donation pop-up (components/DonateDialog.astro). Stripe's Payment Element takes the card; the `donate` function creates the payment. */
import type { StripeLike, ElementsLike } from './stripe-types';
import { layerOpened, layerClosed } from './layer';
import { parseAmount } from '../lib/amount';

interface TurnstileLike { render(el: HTMLElement, o: object): string; reset(id: string): void }
class HumanError extends Error {}
const script = (src: string) => new Promise<void>((ok, no) => {
  const s = document.createElement('script');
  s.src = src;
  s.onload = () => ok();
  s.onerror = () => { s.remove(); no(new Error(src)); };
  document.head.append(s);
});

const dlg = document.querySelector<HTMLDialogElement>('[data-donate]');
if (dlg) {
  const ro = document.documentElement.lang === 'ro';
  const min = Number(dlg.dataset.min) * 100, max = Number(dlg.dataset.max) * 100; // amounts below are in cents / bani
  const panes = [...dlg.querySelectorAll<HTMLElement>('[data-pane]')];
  const form = panes[0] as HTMLFormElement;
  const email = form.querySelector<HTMLInputElement>('input[type=email]')!;
  const otherBox = dlg.querySelector<HTMLElement>('[data-other]')!;
  const other = otherBox.querySelector<HTMLInputElement>('input[type=text]')!;
  const err = dlg.querySelector<HTMLElement>('#dd-err')!;
  const picked = () => form.querySelector<HTMLInputElement>('input[name=amount]:checked')!.value;
  const amount = () => (picked() === 'other' ? parseAmount(other.value) ?? 0 : Number(picked()) * 100);
  const badOther = () => other.value.trim() !== '' && parseAmount(other.value) === null;
  const money = (minor: number) => { const s = (minor / 100).toLocaleString(ro ? 'ro-RO' : 'en-GB', { useGrouping: 'always', minimumFractionDigits: minor % 100 ? 2 : 0 } as unknown as Intl.NumberFormatOptions); return ro ? `${s}\u00a0RON` : `€${s}`; };

  const payErr = dlg.querySelector<HTMLElement>('[data-pay-err]')!;
  const payBtn = form.querySelector<HTMLButtonElement>('[type=submit]')!;
  const currency = ro ? 'ron' : 'eur';
  const valid = (n: number) => n >= min && n <= max;

  // Stripe's script and card form load when someone reaches for the Donate button, never run with the page (Stripe sets cookies).
  let stripe: StripeLike | undefined, elements: ElementsLike | undefined;
  let loading: Promise<void> | undefined;
  const mount = async () => {
    const box = dlg.querySelector<HTMLElement>('[data-payment]')!;
    const w = window as unknown as { Stripe?: (key: string, o: object) => StripeLike };
    if (!w.Stripe) await script('https://js.stripe.com/v3/');
    stripe = w.Stripe!(dlg.dataset.key!, { locale: ro ? 'ro' : 'en' });
    const n = amount();
    elements = stripe.elements({
      mode: 'payment', amount: valid(n) ? n : min, currency, paymentMethodTypes: ['card'],
      fonts: ['latin', 'ro'].map((f) => ({
        family: 'Anek Latin', weight: '100 800', src: `url(${location.origin}/fonts/anek-latin-${f}.woff2)`,
        ...(f === 'ro' ? { unicodeRange: 'U+0102-0103, U+015E-015F, U+0162-0163, U+0218-021B' } : {}),
      })),
      appearance: {
        theme: 'night', labels: 'above',
        variables: { colorPrimary: '#FFEC17', colorBackground: '#000000', colorText: '#F4F1E8', colorTextPlaceholder: '#8f8c82', colorDanger: '#ff9aa9', fontFamily: 'Anek Latin, Arial, sans-serif', fontSizeBase: '17px', borderRadius: '10px', gridRowSpacing: '14px' },
        rules: { '.Input': { border: '1px solid #34332d', boxShadow: 'none', padding: '13px 14px' }, '.Input:focus': { border: '1px solid #FFEC17', boxShadow: '0 0 0 1px #FFEC17' }, '.Label': { fontSize: '15px', color: '#c9c6bb' } },
      },
    });
    const card = elements.create('payment', { layout: 'tabs', fields: { billingDetails: { email: 'never' } }, terms: { card: 'never' }, wallets: { link: 'never' } });
    await new Promise<void>((ok, no) => {
      card.on('ready', () => { box.querySelector('[data-loading]')?.remove(); ok(); });
      card.on('loaderror', () => { card.destroy(); no(new Error('payment element')); });
      const at = document.createElement('div');
      box.append(at);
      card.mount(at);
    });
  };
  // The bot check waits for the card form, so they don't compete for the connection. If it fails, paying tries again and reports it.
  const ready = () => (loading ??= mount().then(() => { check().catch(() => {}); }).catch((e) => { loading = undefined; elements = undefined; throw e; }));

  // Cloudflare's bot check runs while the donor fills in the form and shows itself only if it needs a click. Tokens work once
  // and expire after 5 minutes (Turnstile then fetches a new one by itself).
  let token = '', widget: string | undefined, checking: Promise<void> | undefined;
  let answered: (() => void) | undefined, spent = false;
  const turnstile = () => (window as unknown as { turnstile: TurnstileLike }).turnstile;
  const check = () => (checking ??= script('https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit').then(() => {
    const set = (v: string) => { token = v; answered?.(); };
    const box = dlg.querySelector<HTMLElement>('[data-check]')!;
    widget = turnstile().render(box, {
      sitekey: dlg.dataset.sitekey!, theme: 'dark', size: 'flexible', language: ro ? 'ro' : 'en', appearance: 'interaction-only',
      'before-interactive-callback': () => { box.classList.add('is-on'); box.scrollIntoView({ block: 'nearest' }); },
      'after-interactive-callback': () => box.classList.remove('is-on'),
      callback: set, 'expired-callback': () => { token = ''; }, 'error-callback': () => { set(''); return true; },
    });
  }).catch((e) => { checking = undefined; throw e; }));
  const human = async () => {
    await check();
    if (spent) turnstile().reset(widget!); // only now, or a visible check would come back during the payment
    // A minute leaves time to answer a visible check.
    if (!token) await new Promise<void>((ok) => { answered = ok; setTimeout(ok, 60_000); });
    answered = undefined;
    const t = token;
    token = '';
    spent = true;
    if (!t) throw new HumanError();
    return t;
  };

  // One payment per amount and email: trying again after a declined card reuses it.
  let intent: { key: string; secret: string } | undefined;
  const secretFor = async (n: number, mail: string) => {
    const key = `${n}|${mail}`;
    if (intent?.key === key) return intent.secret;
    const t = await human();
    const res = await fetch(dlg.dataset.endpoint!, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ embedded: true, amount: n, email: mail, locale: ro ? 'ro' : 'en', token: t }),
      signal: AbortSignal.timeout(20_000),
    });
    const j = await res.json().catch(() => null);
    if (j?.error?.code === 'turnstile-failed') throw new HumanError();
    if (!res.ok || typeof j?.client_secret !== 'string') throw new Error('intent');
    intent = { key, secret: j.client_secret };
    return intent.secret;
  };

  /**
   * A modal dialog makes the rest of the page inert, and that includes the bank's confirmation window, which Stripe adds to
   * <body>. While a payment is being confirmed the pop-up is therefore open but not modal (styles: .dd:not(:modal)).
   */
  const modal = (on: boolean) => {
    dlg.classList.add('dd--swap'); // no entrance animation
    dlg.close();
    if (on) dlg.showModal(); else dlg.show();
    void dlg.offsetWidth;
    dlg.classList.remove('dd--swap');
  };
  let busy = false;
  const setBusy = (on: boolean) => {
    busy = on;
    if (on) payBtn.setAttribute('aria-busy', 'true'); else payBtn.removeAttribute('aria-busy');
    payBtn.querySelector('.spin')?.remove();
    if (on) payBtn.insertAdjacentHTML('beforeend', '<i class="spin" aria-hidden="true"></i>');
    form.querySelectorAll<HTMLInputElement>('input').forEach((i) => { i.disabled = on; });
  };
  const pay = async (n: number, mail: string) => {
    payErr.textContent = '';
    setBusy(true);
    let swapped = false;
    try {
      await ready();
      const checked = await elements!.submit(); // Stripe marks its own fields
      if (checked.error) return;
      const clientSecret = await secretFor(n, mail);
      modal(false);
      swapped = true;
      const { error, paymentIntent } = await stripe!.confirmPayment({
        elements: elements!, clientSecret, redirect: 'if_required',
        confirmParams: { return_url: location.href, payment_method_data: { billing_details: { email: mail } } },
      });
      modal(true);
      swapped = false;
      if (error) { payErr.textContent = error.message ?? payErr.dataset.failed!; return; }
      if (paymentIntent?.status !== 'succeeded' && paymentIntent?.status !== 'processing') throw new Error('status');
      intent = undefined;
      go('done');
    } catch (e) {
      if (swapped) modal(true);
      payErr.textContent = e instanceof HumanError ? payErr.dataset.human! : payErr.dataset.failed!;
    } finally {
      setBusy(false);
    }
  };

  const paint = () => {
    const n = amount();
    if (valid(n)) elements?.update({ amount: n });
    dlg.querySelectorAll<HTMLElement>('[data-amt]').forEach((el) => { el.textContent = n ? el.dataset.amt!.replace('{amt}', money(n)) : el.dataset.none ?? ''; });
    otherBox.classList.toggle('is-on', picked() === 'other');
    const bad = picked() === 'other' && badOther() && !/^\d+[.,]$/.test(other.value.trim()); // "12." is still being typed
    const msg = bad ? err.dataset.format! : '';
    if (err.textContent !== msg) err.textContent = msg; // a live region: rewriting it would announce it again
    if (bad) other.setAttribute('aria-invalid', 'true'); else other.removeAttribute('aria-invalid');
  };
  const go = (step: string) => {
    dlg.dataset.step = step;
    panes.forEach((p) => { p.inert = p.dataset.pane !== step; });
    dlg.querySelector('.dd__main')!.scrollTop = 0;
    dlg.querySelector<HTMLElement>(`[data-pane=${step}] .dd__h`)!.focus({ preventScroll: true });
  };

  form.addEventListener('change', (e) => { const i = e.target as HTMLInputElement; if (i.name !== 'amount') return; paint(); if (i.value === 'other') other.focus(); });
  other.addEventListener('input', paint);
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (busy) return;
    const n = amount();
    if (!valid(n)) {
      err.textContent = picked() === 'other' && badOther() ? err.dataset.format! : err.dataset.range!;
      other.setAttribute('aria-invalid', 'true');
      other.focus();
    } else if (email.reportValidity()) void pay(n, email.value.trim());
  });

  document.querySelectorAll('[data-donate-open]').forEach((b) => ['pointerenter', 'pointerdown', 'focus'].forEach((on) =>
    b.addEventListener(on, () => { ready().catch(() => {}); }, { once: true, passive: true })));
  document.querySelectorAll('[data-donate-open]').forEach((b) => b.addEventListener('click', (e) => {
    e.preventDefault();
    if (dlg.dataset.step === 'done') go('form');
    paint(); // the browser may have restored another choice
    dlg.showModal();
    layerOpened(() => { if (busy) return false; dlg.close(); }); // the phone's Back button
    ready().then(paint, () => { payErr.textContent = payErr.dataset.failed!; });
  }));
  // The on-screen keyboard: iOS (and Chrome by default) only shrinks the visual viewport, which CSS can't see.
  const vv = window.visualViewport;
  const fit = () => {
    const kb = dlg.open && vv!.scale < 1.05 && document.documentElement.clientHeight - vv!.height > 120; // 120: more than a browser toolbar
    dlg.classList.toggle('dd--kb', kb);
    if (!kb) return;
    dlg.style.setProperty('--vv-top', `${vv!.offsetTop}px`);
    dlg.style.setProperty('--vv-h', `${vv!.height}px`);
  };
  vv?.addEventListener('scroll', fit);
  vv?.addEventListener('resize', () => {
    fit();
    if (dlg.classList.contains('dd--kb')) dlg.querySelector(':focus')?.scrollIntoView({ block: 'nearest' });
  });
  // `close` arrives later, so after modal()'s close-and-reopen the dialog is open again: that is not a close.
  dlg.addEventListener('close', () => { if (dlg.open) return; dlg.classList.remove('dd--kb'); layerClosed(); });

  const close = () => { if (!busy) dlg.close(); }; // never while a payment is on its way
  dlg.addEventListener('cancel', (e) => { if (busy) e.preventDefault(); }); // Esc
  dlg.querySelectorAll('[data-donate-close]').forEach((b) => b.addEventListener('click', close));
  // A click outside closes, unless the press began inside (selecting text and letting go outside).
  let outside = false;
  dlg.addEventListener('pointerdown', (e) => { outside = e.target === dlg; });
  dlg.addEventListener('click', (e) => { if (outside && e.target === dlg) close(); });
}
