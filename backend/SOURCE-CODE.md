# Starstruck Astro beta — software source and licensing

The copyright holder has selected GNU Affero General Public License version 3
(AGPL-3.0-only) for the covered combined beta software, beginning with this
release candidate. The full license is in [COPYING](COPYING). Earlier code that
was released under MIT retains its original MIT notices and previously granted
permissions; see [LICENSE-MIT-2026](LICENSE-MIT-2026). The AGPL governs the
combined beta release incorporating the AGPL astronomical calculation library.
No trademark license or endorsement is granted by these software notices.

For repository-root build instructions, see the full archive linked below.

## Corresponding source

The public repository is https://github.com/victoria-lunde/starstruckastro-site.
The web app offers a free link to the corresponding source. The chart API's
unauthenticated `/source` endpoint redirects to an archive of the exact deployed
Git commit; `/health` includes its source URL in AGPL mode. The server explicitly
blocks AGPL calculation activation without a configured commit.

Render provides `RENDER_GIT_COMMIT`. For other deployments, set `SOURCE_COMMIT`
to the exact full Git SHA used to build the service. No account is required to
download the source. Deploy the backend and frontend from the same verified
release commit; verify the archive contains the actual source, build scripts,
tests and dependencies for the released application. Keep the corresponding
source available for recipients of each release and do not use a moving branch
as the sole source offer. Release the beta from a reviewed, immutable Git tag.

Third-party dependencies retain their licenses. Never include secrets, API keys,
user birth data, credentials, or private production configuration in source
bundles. Supply safe configuration templates.

## Reproduce the release

- Frontend: static, unminified HTML/JavaScript/CSS and brand files reside in
  `app/`, `app.html`, and `backend/*.js`. Serve the repository root with
  `python -m http.server 8765` for evaluation.
- Backend: build from the `backend/` Docker context using its Dockerfile,
  pinned Python requirements, and `install_ephemeris.py`. This downloads the
  pinned Swiss Ephemeris data and license notice; download URLs and SHA-256
  provenance are recorded in the generated manifest.
- Run tests with `cd backend && python -m unittest discover -s tests -v`.
- Review the exact versions of Python dependencies and their license notices,
  including `pyswisseph==2.10.3.2` and its bundled Swiss Ephemeris source; source
  is available at https://github.com/astrorigin/pyswisseph and
  https://pypi.org/project/pyswisseph/2.10.3.2/.
- Swiss Ephemeris upstream source and licensing: https://github.com/aloistr/swisseph
  and https://www.astro.com/swisseph/swephinfo_e.htm.
- Before shipping a container/native binary or public beta, review the complete
  corresponding-source requirements for the exact combined work, including
  third-party sources and ephemeris data redistribution. Preserve all upstream
  copyright/license notices. An archive link and environment variable alone
  are not proof of legal compliance.
- See `backend/.env.example`, `render.yaml` and
  `RELEASE-2027-01-08.md` for safe configuration and remaining launch gates.

AGPL permits commercial use; it does not require this service to be free
forever. Previously granted license rights cannot be rescinded from recipients
who comply with the license. A later proprietary distribution requires
appropriate rights to all covered code and dependencies.
