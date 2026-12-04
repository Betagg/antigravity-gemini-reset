# Self-hosting

This source export is independent of the original site's private repository, deployment accounts, databases, and schedules. Use your own resources throughout.

## Local setup

Use Node 22.18+ (24 LTS recommended). Run `npm ci`, copy `.env.example` to `.env.local`, and generate a random `MONITOR_INGEST_TOKEN`. A clean clone uses the portable execution profile automatically.

```sh
npm run build
node scripts/migrate.mjs
npm run dev -- --port 3107
```

The build generates `dist/server/wrangler.json`. The migration helper copies ordered Drizzle SQL to an ignored directory and uses Wrangler's migration ledger, so reruns only apply pending migrations. These commands use local D1 state in `.wrangler/state`. Use `npm start` for a built local preview.

## Configure your site

```sh
npm run configure:site -- https://reset.your-domain.com
```

The helper updates the placeholder origin in source, tests, email actions, CSP, canonical metadata, sitemap, and the collector example. It can be rerun with a different origin. It changes source only; it does not configure DNS, deploy, collect posts, or send messages.

`content/site-config.json` contains optional public analytics IDs: `gtmId` for your Google Tag Manager container, `cloudflareAnalyticsToken` for your Cloudflare Web Analytics site, and `openpanelClientId` for your OpenPanel project. All are blank by default. Never put secret API keys here. Configure the correct IDs for each deployment and verify events in your own dashboards. Private payment-management pages suppress analytics; OpenPanel also checks your configured production hostname.

The social card is `public/social/antigravity-reset-cycling-v5.png` (1200 × 630). Open Graph and X metadata use your configured absolute origin. After deployment, verify that the image is publicly accessible and inspect rendered metadata. Replace artwork if you rebrand.

## Cloudflare deployment

Authenticate Wrangler and create a new D1 database:

```sh
npx wrangler login
npx wrangler d1 create antigravity-gemini-reset
cp cloudflare/deployment.example.json cloudflare/deployment.json
```

Fill in your account ID and the new database's ID/name. `cloudflare/deployment.json` is ignored. Then:

```sh
npm run configure:site -- https://reset.your-domain.com
npm test
npm run typecheck
npm run build
node scripts/prepare-cloudflare.mjs
node scripts/migrate.mjs --remote
npx wrangler secret put MONITOR_INGEST_TOKEN --config .cloudflare/wrangler.json
npx wrangler deploy --config .cloudflare/wrangler.json
```

`--remote` changes **the D1 database you configured**. Use a new database initially. This does not migrate the original site's data. Attach your domain in Cloudflare, then check `/`, `/gemini-reset`, `/api/state`, `/sitemap.xml`, and the share image.

`.openai/hosting.json` declares the build's DB binding without an original Sites project ID. Hosted Sites sign-in is optional and platform-owned; standalone Cloudflare deployment does not supply that sign-in service. Public tracker pages and token-authenticated ingestion operate independently.

## Collector

Website deployment does not start collection. The browser collector is an optional legacy implementation; verify author/reply coverage before relying on it.

```sh
cd collector
npm ci
npm run install:browser
cp env.example .env
# Configure MONITOR_URL and MONITOR_TOKEN for your deployment.
npm run login
npm run check
npm start
```

Perform any X sign-in yourself in the dedicated Chromium profile. Never commit `collector/.env` or `collector/.profile/`. Use an always-on machine for continuous checks. A blocked timeline must not count as a successful empty check. Optional Docker Compose requires a profile created on the same server/platform; unattended Docker operation needs separate validation.

Custom collectors can post to `/api/monitor` with `Authorization: Bearer <your-secret>`. See `app/api/monitor/route.ts` and `tests/logic.test.mjs` for the contract. Manual imports can set `recordHealth: false`; do not mark them as evidence of continuous collection.

## Notifications

Browser notifications require user permission and an open page.

Telegram requires Worker secrets `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`, and `TELEGRAM_ENABLED_AT` (ISO timestamp). Optionally set public `TELEGRAM_GROUP_URL` to a `https://t.me/...` URL. Activation excludes historical announcements. Collector heartbeats drain the queue with retry/backoff. Delivery is at least once: a crash between Telegram acceptance and database acknowledgement can cause a duplicate.

Email requires `RESEND_API_KEY`, `EMAIL_FROM` using your verified sender, and `MONITOR_INGEST_TOKEN`. Email uses double opt-in. Queue retries require collector heartbeats or authenticated calls to `/api/email/deliver`; deployment is not a delivery schedule. Keep subscriber data in your own database and test confirmation/unsubscribe before enabling subscriptions.

Set secrets with `wrangler secret put NAME --config .cloudflare/wrangler.json`. Public JSON must never hold server secrets. Development Vite injection currently supports the ingestion token and optional Stripe test/admin settings; test other notification settings in a dedicated staging Worker.

## Optional modules and data

Community and sponsorship modules remain in the export. Featured sponsors are empty, sample traffic is zero, and Stripe has no default credentials or original payment links. Configure your own Stripe keys/webhook secret before using payments. The tracker requires no Stripe, Resend, Telegram, or analytics account.

Only one source-linked fallback reset is bundled. Add independently verified announcements to your own database. No live subscribers, payments, community database, or complete reset history are included.
