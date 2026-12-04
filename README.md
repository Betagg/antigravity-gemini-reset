# Antigravity & Gemini Reset

An open-source tracker for **Antigravity reset** and **Gemini reset announcements**. See the latest verified announcement, elapsed time, affected models, and reset history in one place.

[Live Antigravity tracker](https://antigravityreset.com/) · [Live Gemini tracker](https://antigravityreset.com/gemini-reset) · [中文说明](README.zh-CN.md) · [Self-hosting](docs/self-hosting.md) · [Contributing](CONTRIBUTING.md)

![Antigravity Reset tracker with a hand-drawn cyclist](public/social/antigravity-reset-cycling-v5.png)

## The problem

Quota reset announcements are scattered across social posts. It is easy to miss a reset, confuse a plan with a completed reset, or assume that a Gemini announcement applies to every Google product.

This project keeps source-linked records, separates the affected models, and shows how long it has been since the latest announcement. It does **not** reset accounts, bypass limits, read your personal usage, or promise when your quota will return. The timer measures elapsed time; statistical estimates are not official schedules.

| Entry | What it shows |
| --- | --- |
| `/` — Antigravity Reset | Verified public Antigravity reset announcements and affected models |
| `/gemini-reset` — Gemini Reset | The Gemini subset of those announcements, plus links explaining the separate Antigravity, Gemini App, and Gemini API limits |

The Gemini announcement feed covers **Gemini inside Antigravity**. It is not a live personal-quota feed for Gemini App, AI Studio, or Gemini API. Product rules can change; follow the official links on the page and check your own account.

## Features

- Source validation, reset classification, model filtering, and idempotent ingestion.
- Live elapsed timers, reset calendar, source links, local/Pacific time, and daylight-saving handling.
- English, Simplified Chinese, Traditional Chinese, Spanish, Japanese, Korean, and Arabic interfaces.
- Optional browser notifications, Telegram delivery queue, and double opt-in email alerts.
- A separate self-hosted Chromium collector; deploying the website does not start collection.
- Cloudflare Workers + D1, React, TypeScript, Vinext/Vite, and Drizzle migrations.
- Existing Open Graph and X large-card artwork; optional analytics configured for your own site.

The full application also retains optional community, pricing, and sponsorship modules. Payments and notification delivery need your own credentials. Featured sponsors, production analytics IDs, private databases, browser sessions, and the original deployment identities are not configured in this release.

## Quick start

Use Node.js **22.18+** (24 LTS recommended) and npm. Tests use native TypeScript loading and `node:sqlite`.

```sh
git clone https://github.com/Betagg/antigravity-gemini-reset.git
cd antigravity-gemini-reset
npm ci
cp .env.example .env.local
# Set MONITOR_INGEST_TOKEN in .env.local to your own random secret.
npm run configure:site -- https://reset.your-domain.com
npm run build
node scripts/migrate.mjs
npm run dev -- --port 3107
```

Open [the local Antigravity tracker](http://localhost:3107/) and [the local Gemini tracker](http://localhost:3107/gemini-reset). The build creates the local Worker configuration; migrations initialize a **new local** D1 database. No production database is contacted.

For an initial local-only preview, the placeholder `https://reset.example` may remain. Before publishing, configure your real HTTPS origin: it is used by canonical URLs, share cards, email actions, CSP, and sitemap generation. See [self-hosting](docs/self-hosting.md) for deployment, notifications, analytics, and collector setup.

## Checks

```sh
npm test
npm run typecheck
npm run build
```

Tests cover reset classification, source spoofing, Gemini model selection, deduplication, time zones, notification queues, community state, and optional payment flows. CI runs these checks without production credentials or contacting the collector.

## Data and monitoring

`GET /api/state` returns reset events and monitor health. `POST /api/monitor` requires a bearer token matching `MONITOR_INGEST_TOKEN`. The server revalidates and classifies incoming posts; repeated posts do not create repeated events. A manual import can use `recordHealth: false` so it does not claim a healthy running collector.

Only the public source-code seed is bundled as a fallback event; cloning this repository does not copy the live site's reset database or complete history. Empty calendar days mean unverified coverage. The site starts with no connected collector. Collector failures preserve the last successful timestamp; delayed heartbeats become stale.

The browser collector is an **optional legacy implementation**. Test its author/reply coverage and classification before relying on unattended operation. X can require a user-performed login; a separate machine must keep the browser running. Docker and continuous unattended operation are not validated by the release's unit tests.

## Project map

| Path | Purpose |
| --- | --- |
| `app/`, `components/` | Pages, UI, and API routes |
| `lib/classify.mjs`, `lib/ingest.mjs` | Source validation and reset classification |
| `lib/state.ts`, `db/`, `drizzle/` | D1 storage and ordered migrations |
| `collector/` | Optional browser-based announcement collector |
| `content/` | Localized copy, public references, and site configuration |
| `tests/` | Automated checks |

## License

Project-authored code is available under [MIT](LICENSE). Preserve the licenses in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) and alongside vendored assets. Google, Gemini, Antigravity, and other third-party names, portraits, marks, and linked posts belong to their respective owners; the code license does not grant rights to those materials. This is an independent community project with no official affiliation.
