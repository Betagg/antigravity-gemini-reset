import { env } from "cloudflare:workers";
export { plans } from './sponsor-core.mjs';

export type Plan = 'weekly' | 'monthly';
export type StripeSession = {
  id: string; url: string; status: string; payment_status: string; mode: string; livemode: boolean;
  currency: string; amount_total: number; metadata: { product?: string; plan?: string; reservation?: string; language?: string };
  customer_details: { email: string } | null; payment_intent?: string | null;
};
export function stripeLiveMode() {
  const key = env.AGY_STRIPE_CHECKOUT_KEY;
  if (!key || !/^[sr]k_(test|live)_/.test(key)) throw Error('Checkout is not configured');
  return /^[sr]k_live_/.test(key);
}

export async function stripeRequest(path: string, body?: URLSearchParams, idempotencyKey?: string) {
  const key = env.AGY_STRIPE_CHECKOUT_KEY;
  if (!key) throw Error("Checkout is not configured");
  const response = await fetch("https://api.stripe.com/v1/checkout/sessions" + path, {
    method: body ? "POST" : "GET", headers: { Authorization: "Bearer " + key, ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}) },
    body, cache: "no-store", signal: AbortSignal.timeout(15000),
  });
  if (response.status === 404 && !body) return null;
  if (!response.ok) throw Error("Stripe unavailable");
  return await response.json() as StripeSession;
}
