# Synthetic accountability worked example

**Preview only.** New route `/build/accountability-demo/`, linked from Build's
AI Reliability Audit offer and the sample audit. Everything shown is synthetic;
this is an illustrated deliverable, not a new enforcement runtime, a report on a
client, a live commercial result or proof of a provider charge. No existing
service has to run for the page to work.

Two evidence classes are deliberately separate:

- `scenario.json`: fictional request, approval and changed action. SHA-256 binds
  the canonical JSON bytes (UTF-8, compact sorted keys). This establishes example
  scope identity, not cryptographic authentication or authorization enforcement.
- `fixture-receipt.json`: actual output of the read-only Workstation trace reader
  on purpose-built temporary stores, including duplicate proxy evidence and a
  pending spend report. The friendly execution names on the page are labels for
  this fictional workflow, not observed agent actions. Task status comes from
  the synthetic snapshot. No report artifact, invoice, supplier action or
  provider API was produced.

## Reproduction

Source: Workstation release commit `29b6403053bb30592b01d96df1442d50e5afef40`.
The exact tested native binary has SHA-256
`294f258752f54032730e4fb92abe1816e27b1d7fd60d51e6fbadbf421b4480d7`.
Select that already-qualified native release binary explicitly (not a PATH
alias). There is no installation or live-accounting check here.

```sh
reader=/absolute/path/to/qualified/heron-work
sha256sum "$reader"
tmp=$(mktemp)
python scripts/make-accountability-fixture.py --reader "$reader" --output "$tmp"
cmp "$tmp" build/accountability-demo/fixture-receipt.json
rm "$tmp"
npm test
npm run lint
```

The generation script creates its own complete tiny stores, specifies every
input path and hashes all files before/after the reader. It has a subprocess
timeout and does not infer a reader from PATH or inspect real task data.
It checks 3 execution identities, 2 acknowledged, $0.02 acknowledged subtotal,
unverified accounting and null total. The site contract checks the scenario
action hashes, changed authorization boundary, JSON receipt semantics and
visible evidence labels. It runs with the existing `npm test`/lint entry points.

## Browser walkthrough

Run against the existing estate Playwright installation or an explicitly
installed Playwright package (none is required to serve the site):

```sh
PLAYWRIGHT_MODULE=/absolute/path/to/playwright/index.mjs \
CHROMIUM_BIN=/usr/bin/chromium \
DEMO_SCREENSHOTS=/tmp/qhl-accountability-demo-captures \
node scripts/test-accountability-browser.mjs
```

The server binds an ephemeral loopback port, returns actual candidate files,
enforces the relevant CSP (no HTTP upgrade on loopback), and closes at exit.
All nonlocal requests are blocked. At 360×800, 768×1024 and 1440×900 the check
follows both page entry paths, compares served file bytes, opens all five native
disclosures by keyboard, checks conclusions and the receipt endpoints, checks
48px targets and overflow, and verifies no browser errors. Screenshot captures
are optional and private; browser evidence is not a live deployment receipt.

No public pricing is introduced: the monetary figures on this page are only
fictional accounting evidence, and not QHL pricing.
