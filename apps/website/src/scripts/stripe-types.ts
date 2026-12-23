/** The few parts of Stripe.js the donation pop-up uses (loaded from js.stripe.com, as Stripe requires; no npm package). */
interface PaymentElementLike { on(e: 'ready' | 'loaderror', f: () => void): void; mount(el: HTMLElement): void; destroy(): void }
export interface ElementsLike {
  create(type: 'payment', o: object): PaymentElementLike;
  update(o: { amount: number }): void;
  submit(): Promise<{ error?: { message?: string } }>;
}
export interface StripeLike {
  elements(o: object): ElementsLike;
  confirmPayment(o: { elements: ElementsLike; clientSecret: string; redirect: 'if_required'; confirmParams: object }): Promise<{ error?: { message?: string }; paymentIntent?: { status: string } }>;
}
