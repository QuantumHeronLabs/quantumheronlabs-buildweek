# Quantum Heron Labs — site

The public site for QHL LLC, live at <https://quantumheronlabs.com/>.

The institutional site presents founder-led engineering and applied research.
Four linked areas share the same evidence standard.

- **[Build](https://quantumheronlabs.com/build/)** — AI Reliability Audit,
  Workflow Transformation Pilot, and AI Infrastructure Stewardship.
  Scope and pricing are agreed in writing; there is no public price list.
- **[Systems](https://quantumheronlabs.com/systems/)** — the Heron Estate,
  QHL's self-hosted agent infrastructure and operational proving ground.
- **[Community](https://quantumheronlabs.com/community/)** — planned free,
  practical AI workshops for independent Upstate small businesses.
  The first date and venue are pending.
- **[Learn](https://quantumheronlabs.com/learn/)** — learning research using
  private deployments, with aggregate findings and limitations disclosed.

The [Work page](https://quantumheronlabs.com/work/) records evidence levels,
provenance, and what is not yet independently or commercially validated.
Public examples include [Task Fabric](https://github.com/QuantumHeronLabs/task-fabric-svn),
the [Palmetteaux estimator walkthrough](https://quantumheronlabs.com/contracting/palmetteaux-estimator/),
a [sanitized internal audit](https://quantumheronlabs.com/build/sample-audit/),
and a [synthetic accountability example](https://quantumheronlabs.com/build/accountability-demo/).

[Research Notes](https://quantumheronlabs.com/research/) lists published notes
only. [Contact](https://quantumheronlabs.com/contact/) uses four inquiry tags:
Build, Community, Learn and Research. The legacy `/contracting/` and
`/education/` URLs redirect to the current pages; the privacy boundary
at `/platform/` remains non-public.

## History

This repository began as the OpenAI Build Week 2026 submission site
(July 13–21, 2026, track: Apps for Your Life). That history is preserved,
dated, in:

- [`SUBMISSION.md`](./SUBMISSION.md) — **historical record** of the July submission

The site has been rebuilt several times since July; the institutional
four-area structure shipped in December 2026.

## Run locally

No package installation or build step is required:

```bash
python3 -m http.server 8080
```

Then open <http://127.0.0.1:8080/>.

Validate site structure and claims with:

```bash
npm run lint
npm test
```

## Run with Docker

```bash
docker compose up -d --build
curl -fsS http://127.0.0.1:8465/health
```

The container is read-only, drops all capabilities except the minimum
Nginx runtime set, and binds only to localhost. Host Nginx terminates TLS
and proxies `quantumheronlabs.com` to port `8465`. Deployment is a
separate, explicitly approved step; this repository's default flow is
branch → review → merge → deploy from the canonical VPS checkout.

## Files

- `index.html` — institutional homepage
- `build/` — current engineering offers and sample deliverables
- `contracting/` — the legacy redirect, including
  `contracting/palmetteaux-estimator/` (the case study)
- `community/` — Community page
- `education/` — legacy redirect to Learn
- `learn/`, `systems/`, `work/`, `research/`, `about/`, `now/`, `contact/` — institutional pages
- `privacy/` — privacy page
- `landing.css` / `styles.css` — visual system (landing track + door pages)
- `script.js` — pill navigation, card track, contact dialog, progressive reveal
- `package.json` / `scripts/validate-site.mjs` — dependency-free release checks
- `assets/product/<surface>/` — dated product captures used on the door pages
- `nginx.conf` — static serving, health check, caching, CSP, and security headers
- `Dockerfile` / `docker-compose.yml` — independent production runtime
- `deploy/quantumheronlabs.com.conf` — source-controlled host Nginx proxy configuration

## Accessibility and performance

- Semantic headings, landmarks, navigation labels, and skip link
- Keyboard-friendly links and controls
- Reduced-motion support
- Responsive layouts down to narrow mobile screens
- No third-party JavaScript, tracking, font, or image requests
