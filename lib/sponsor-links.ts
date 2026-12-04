import { env } from "cloudflare:workers";

function paymentLink(value?: string) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.origin === "https://buy.stripe.com" && url.pathname.length > 1 && !url.username && !url.password
      ? url.href : null;
  } catch {
    return null;
  }
}

export function getSponsorLinks() {
  return {
    weekly: paymentLink(env.AGY_STRIPE_WEEKLY_LINK),
    monthly: paymentLink(env.AGY_STRIPE_MONTHLY_LINK),
  };
}
