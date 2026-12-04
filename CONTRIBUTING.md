# Contributing

Issues and pull requests are welcome. Useful contributions include reset classification, source validation, translations, accessible UI, notification reliability, and reproducible deployment fixes.

1. Fork the repository and create a focused branch.
2. Use Node 22.18+ (24 LTS recommended), then run `npm ci`.
3. For classification changes, include source-attributed fixtures covering both the confirmed case and a plausible false positive. Do not imply a reset happened merely because a calendar day has no record.
4. Run `npm test`, `npm run typecheck`, and `npm run build`.
5. Explain the user-visible behavior and validation in your pull request.

Use sample credentials only. Never commit `.env*` files (except the blank example), collector profiles, D1 state, subscriber details, payment sessions, or database backups. Keep configuration and documentation changes independent of real infrastructure changes.
