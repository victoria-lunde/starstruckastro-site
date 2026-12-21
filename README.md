# Starstruck Astro

Website and responsive astrology web-app release candidate.

Production branch: main. Cloudflare Pages framework: None; build output: /.
App entry points: /app/ and /app.html (same UI). The chart service is a separate Docker/Python service on Render.

## Development / test
From the repository root: `python -m http.server 8765`. Open /app/.
Run backend tests from backend: `python -m unittest discover -s tests -v` after installing the service dependencies and HTTP test dependency (`httpx`).

See backend/README.md for configuration and RELEASE-2027-01-08.md for launch gates.
The candidate calls the existing Render service and fails closed until it is enabled and location search is available. The release candidate connects to Starstruck's Supabase project for passwordless email sign-in and account-scoped saved charts. See [AUTH-SETUP.md](AUTH-SETUP.md) for the remaining email delivery and QA gates. MY HD is visibly locked until Phase 2; the preview does not calculate or display Human Design results. No native signed app, payment checkout, or Human Design engine is connected.

## Beta licensing

The covered combined beta software is licensed under GNU AGPL v3.0.
See [LICENSE](LICENSE), [SOURCE-CODE.md](SOURCE-CODE.md), and the preserved
[MIT notice for earlier material](LICENSE-MIT-2026). The live calculation service
must remain disabled until corresponding source, licensing, production safety,
and astronomical validation have been verified.
