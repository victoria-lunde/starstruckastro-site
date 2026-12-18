# Starstruck Astro

Website and responsive astrology web-app release candidate.

Production branch: main. Cloudflare Pages framework: None; build output: /.
App entry points: /app/ and /app.html (same UI). The chart service is a separate Docker/Python service on Render.

## Development / test
From the repository root: `python -m http.server 8765`. Open /app/.
Run backend tests from backend: `python -m unittest discover -s tests -v` after installing the service dependencies and HTTP test dependency (`httpx`).

See backend/README.md for configuration and RELEASE-2027-01-08.md for launch gates.
The candidate calls the existing Render service and fails closed until it is enabled and location search is available. A saved chart is kept on the user's device. No native signed app, payment checkout, cloud account, or Human Design engine is connected.
