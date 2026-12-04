declare namespace Cloudflare {
  interface Env {
    AGY_STRIPE_CHECKOUT_KEY?: string;
    AGY_STRIPE_WEBHOOK_SECRET?: string;
    AGY_SPONSOR_ADMIN_TOKEN?: string;
    AGY_SPONSOR_PREVIEW_TEST_ADS?: string;
    AGY_STRIPE_WEEKLY_LINK?: string;
    AGY_STRIPE_MONTHLY_LINK?: string;
    RESEND_API_KEY?: string;
    EMAIL_FROM?: string;
    MONITOR_INGEST_TOKEN?: string;
    DB?: D1Database;
    BUCKET?: R2Bucket;
  }
}
