import { access, readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";

// validate-site.mjs — institutional release contracts.
// Rewritten 2026-12-11 for the QHL institutional restructure. The previous
// version enforced the December three-door architecture (router root,
// Contracting/Community/Education pillars); those pages are now redirect
// stubs and case study, and the contracts below describe the site as it
// is: an institutional homepage, four pillars (Build, Community, Learn,
// Systems), an evidence record (Work), Research Notes, About, Now,
// Contact, a sanitized sample audit, and the Palmetteaux case study.
// Preserved from the previous version: structural balance, duplicate-ID,
// no-inline-style (live CSP), platform-exclusion, BorderBeam carrier,
// feed capture-manifest hash, Dockerfile allowlist and sitemap checks —
// extended so every public page must be in the production image and
// every sitemap route must resolve to a served page identity.

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const errors = [];

const ASSET_VERSIONS = {
  "styles.css": "20261230b",
  "landing.css": "20261230a",
  "border-beam.css": "20261115a",
  "script.js": "20261230a",
  "heron-mascot.js": "20260720d",
  "heron-particles.js": "20261110c",
  "qhl-v2.css": "20261230a",
  "privacy.css": "20261110c",
};

async function load(rel) {
  try {
    return await readFile(path.join(root, rel), "utf8");
  } catch {
    errors.push(`missing required file: ${rel}`);
    return "";
  }
}

function structuralChecks(label, html) {
  const count = (pattern) => (html.match(pattern) || []).length;
  if (count(/<article\b/g) !== count(/<\/article>/g)) errors.push(`${label}: article tags are unbalanced`);
  if (count(/<section\b/g) !== count(/<\/section>/g)) errors.push(`${label}: section tags are unbalanced`);
  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  const dupes = [...new Set(ids.filter((id, i) => ids.indexOf(id) !== i))];
  if (dupes.length) errors.push(`${label}: duplicate IDs: ${dupes.join(", ")}`);
  return ids;
}

function mustInclude(label, html, needle, why) {
  if (!html.includes(needle)) errors.push(`${label}: missing ${why} (expected: ${needle})`);
}
function mustExclude(label, html, needle, why) {
  if (html.includes(needle)) errors.push(`${label}: forbidden ${why} present (found: ${needle})`);
}

function assetVersionChecks(label, html) {
  for (const m of html.matchAll(/(styles|landing|border-beam|script|heron-mascot|heron-particles|qhl-v2|privacy)\.(css|js)\?v=([0-9a-z]+)/g)) {
    const file = `${m[1]}.${m[2]}`;
    if (ASSET_VERSIONS[file] && m[3] !== ASSET_VERSIONS[file]) {
      errors.push(`${label}: stale cache-bust for ${file}: found ${m[3]}, expected ${ASSET_VERSIONS[file]}`);
    }
  }
}

function canonicalOf(html) {
  const m = html.match(/<link rel="canonical" href="([^"]+)"/);
  return m ? m[1] : null;
}

// ------------------------------------------------------------ page table
// label, file, expected canonical, H1 fragment (null = legacy page, skip)
const PAGES = [
  ["root", "index.html", "https://quantumheronlabs.com/", "Intelligence into"],
  ["build", "build/index.html", "https://quantumheronlabs.com/build/", "dependable in production"],
  ["sample-audit", "build/sample-audit/index.html", "https://quantumheronlabs.com/build/sample-audit/", "Sample AI Reliability Audit"],
  ["accountability-demo", "build/accountability-demo/index.html", "https://quantumheronlabs.com/build/accountability-demo/", "Did the agent actually finish"],
  ["systems", "systems/index.html", "https://quantumheronlabs.com/systems/", "persistent infrastructure"],
  ["work", "work/index.html", "https://quantumheronlabs.com/work/", "verification records"],
  ["community", "community/index.html", "https://quantumheronlabs.com/community/", "Upstate small businesses"],
  ["learn", "learn/index.html", "https://quantumheronlabs.com/learn/", "genuine capability"],
  ["research", "research/index.html", "https://quantumheronlabs.com/research/", "technical essays"],
  ["note-002", "research/002-teaching-what-is-already-known/index.html", "https://quantumheronlabs.com/research/002-teaching-what-is-already-known/", "already known"],
  ["about", "about/index.html", "https://quantumheronlabs.com/about/", "Intelligence into human capability"],
  ["now", "now/index.html", "https://quantumheronlabs.com/now/", "directed now"],
  ["contact", "contact/index.html", "https://quantumheronlabs.com/contact/", "Start a conversation"],
];

const html = {};
for (const [label, file, canonical, h1frag] of PAGES) {
  const page = await load(file);
  html[label] = page;
  structuralChecks(label, page);
  assetVersionChecks(label, page);
  if (!/<title>[^<]*Quantum Heron Labs/.test(page)) errors.push(`${label}: title missing or off-brand`);
  if (canonicalOf(page) !== canonical) errors.push(`${label}: canonical is ${canonicalOf(page)}, expected ${canonical}`);
  const h1s = [...page.matchAll(/<h1>([\s\S]*?)<\/h1>/g)];
  if (h1s.length !== 1) errors.push(`${label}: expected exactly one H1, found ${h1s.length}`);
  else if (!h1s[0][1].includes(h1frag)) errors.push(`${label}: H1 does not carry its page identity (expected fragment: ${h1frag})`);
  mustInclude(label, page, "data-pillnav", "bottom sticky pill nav");
  mustInclude(label, page, "data-contact-modal", "contact modal");
  mustInclude(label, page, "data-menu-button", "header menu button (responsive nav)");
  mustExclude(label, page, "<style", "inline style block (blocked by the live CSP)");
  mustExclude(label, page, ' style="', "inline style attribute (blocked by the live CSP)");
  mustExclude(label, page, 'href="platform/"', "platform link (removed 2026-12-01 — private)");
  mustExclude(label, page, "../platform/", "platform link (removed 2026-12-01 — private)");
  if (/\bBlaise\b/.test(page)) errors.push(`${label}: a child's name appears on a public page (family privacy rule)`);
  if (/\bAlli\b/.test(page)) errors.push(`${label}: a child's name appears on a public page (family privacy rule)`);
}

// ------------------------------------------------------------ home
const home = html["root"];
for (const [needle, why] of [
  ["Discuss a project", "primary CTA"],
  ["See working systems", "secondary CTA"],
  ['href="build/"', "Build pillar link"],
  ['href="systems/"', "Systems pillar link"],
  ['href="work/"', "Work link"],
  ['href="community/"', "Community pillar link"],
  ['href="learn/"', "Learn pillar link"],
  ["Live estimator demonstrations", "demonstrations stat, honestly labeled"],
  ['href="work/#task-fabric"', "tests stat links to its evidence"],
  ['href="work/#palmetteaux"', "demonstrations stat links to its evidence"],
  ['href="work/#heron-learning"', "attempts stat links to its evidence"],
]) mustInclude("root", home, needle, why);
mustExclude("root", home, "Shared philosophy", "decorative non-evidence statistic (removed in acceptance)");
if (/\$\d/.test(home)) errors.push("root: a price appears on the homepage (no public pricing)");

// ------------------------------------------------------------ build
const build = html["build"];
for (const [needle, why] of [
  ["AI Reliability Audit", "offer 01"],
  ["Workflow Transformation Pilot", "offer 02"],
  ["AI Infrastructure Stewardship", "offer 03"],
  ["subject=%5BAudit%5D", "dedicated audit inquiry subject"],
  ["subject=%5BPilot%5D", "dedicated pilot inquiry subject"],
  ["subject=%5BStewardship%5D", "dedicated stewardship inquiry subject"],
  ["data-pilot-brief", "pilot brief form"],
  ['href="sample-audit/"', "sample audit link"],
  ['href="accountability-demo/"', "accountability demonstration link"],
  ["Functional prototype", "pilot stage 1 named"],
  ["Organization-wide rollout", "pilot stage 4 named"],
  ["Acceptance criteria", "pilot acceptance criteria"],
  ["retains its pre-existing tools", "reconciled ownership language"],
  ["1099/C2C", "contract engineering path"],
  ["CURRENT AVAILABILITY", "commercial availability statement"],
  ["copyable-brief", "copyable inquiry brief (no mail client required)"],
]) mustInclude("build", build, needle, why);
if (/\$\d/.test(build.replace("Square deposit", ""))) {
  // Build carries no public prices; the pilot is scoped on a call.
  // (Any future exception must be scoped and justified here, as the
  // Palmetteaux case study exception is below.)
  errors.push("build: a price appears on the Build page (no public pricing)");
}

// ------------------------------------------------------------ sample audit
const audit = html["sample-audit"];
for (const [needle, why] of [
  ["SANITIZED SAMPLE", "sample labeling"],
  ["NOT A CLIENT ENGAGEMENT", "not-a-client-engagement labeling"],
  ["Silent retry storm", "finding F1"],
  ["Limitations of this sample", "assessment limitations"],
]) mustInclude("sample-audit", audit, needle, why);

// ----------------------------------------------------- accountability demo
const demo = html["accountability-demo"];
for (const [needle, why] of [
  ["SYNTHETIC WORKED EXAMPLE", "synthetic labeling"],
  ["NOT A LIVE CLIENT ENGAGEMENT", "not a client claim"],
  ["No independent authentication", "authorization limitations"],
  ["Total task cost:</b> unknown", "unknown total"],
  ['href="scenario.json"', "public synthetic scenario only"],
  ['href="fixture-receipt.json"', "inspectable synthetic receipt"],
  ['href="demo.css?v=20261223a"', "demo stylesheet pin"],
]) mustInclude("accountability-demo", demo, needle, why);
mustInclude("sample-audit", audit, 'href="../accountability-demo/"', "accountability demonstration crosslink");

// ------------------------------------------------------------ systems
const systems = html["systems"];
for (const [needle, why] of [
  ["Human intent", "architecture layer 1"],
  ["Verification", "architecture layer 7"],
  ["ILLUSTRATIVE", "execution trace labeled illustrative, not captured"],
  ["Implemented enforcement", "governance claims scoped by status"],
  ["not a formal proof", "deployed-means-verified scoped as discipline"],
]) mustInclude("systems", systems, needle, why);

// ------------------------------------------------------------ work
const work = html["work"];
for (const [needle, why] of [
  ['id="task-fabric"', "Task Fabric evidence anchor"],
  ['id="palmetteaux"', "Palmetteaux evidence anchor"],
  ['id="heron-learning"', "Heron Learning evidence anchor"],
  ['id="heron-estate"', "Heron Estate evidence anchor"],
  ["LEVEL 3", "maturity levels in use"],
  ["SELF-REPORTED", "estate classification labeled self-reported"],
  ["Provenance", "claim provenance blocks"],
  ["Advances to Level 5", "explicit advancement criteria (Heron Learning)"],
  ["does not advance it further", "explicit advancement criteria (Heron Estate)"],
  ["publicly runnable", "Palmetteaux verification basis stated"],
]) mustInclude("work", work, needle, why);
mustExclude("work", work, "LEVEL 4 &middot; OPERATIONAL</span><p><b>Operational evidence.</b>", "Palmetteaux Level 4 claim (revised to Level 3 in acceptance)");

// ------------------------------------------------------------ community
const community = html["community"];
for (const [needle, why] of [
  ["has not been selected", "OpenWorks status honesty"],
  ["No workshop has been held yet", "no-workshop-yet honesty"],
  ["never solicited through community activities", "commercial separation from community content"],
  ["implies OpenAI endorsement", "no implied OpenAI endorsement"],
]) mustInclude("community", community, needle, why);
if (/\$\d/.test(community)) errors.push("community: a price appears on the purely-free Community page");

// ------------------------------------------------------------ learn / research
const learn = html["learn"];
mustInclude("learn", learn, "hypothesis", "observation/hypothesis discipline");
mustInclude("learn", learn, "Research Note 002", "link to the published note");
mustExclude("learn", learn, "proved itself", "causal overstatement (removed in acceptance)");
const research = html["research"];
mustInclude("research", research, "002-teaching-what-is-already-known/", "published note link");
mustInclude("research", research, "PUBLISHED", "note publication status");
const note = html["note-002"];
mustInclude("note-002", note, "What this does not establish", "limits stated in the note");
mustInclude("note-002", note, "Follow-up measurement", "follow-up measurement defined");

// ------------------------------------------------------------ about / now / contact
mustInclude("about", html["about"], "answer for QHL", "founder accountability");
mustInclude("about", html["about"], "aspiration", "future stages labeled aspiration, not accomplishment");
mustInclude("now", html["now"], "Research Note 002", "Now reflects the note's publication");
mustInclude("now", html["now"], "Commercial availability", "availability on Now");
for (const subj of ["%5BBuild%5D", "%5BCommunity%5D", "%5BLearn%5D"]) {
  mustInclude("contact", html["contact"], `subject=${subj}`, `contact path subject ${subj}`);
}

// ------------------------------------------------------------ script.js
const rootScript = await load("script.js");
mustInclude("script.js", rootScript, "'beam-active'", "BorderBeam focus binding");
mustInclude("script.js", rootScript, "focusin", "BorderBeam focusin binding");
mustInclude("script.js", rootScript, "Workflow Transformation Pilot — brief", "pilot brief subject (broad positioning)");
mustExclude("script.js", rootScript, "Field Service Workflow Pilot", "legacy field-service-only pilot subject");

// ------------------------------------------------------------ redirects
for (const [file, target, canonical] of [
  ["contracting/index.html", "../build/", "https://quantumheronlabs.com/build/"],
  ["education/index.html", "../learn/", "https://quantumheronlabs.com/learn/"],
]) {
  const page = await load(file);
  mustInclude(file, page, `content="0; url=${target}"`, "meta-refresh redirect to the preferred destination");
  if (canonicalOf(page) !== canonical) errors.push(`${file}: canonical is ${canonicalOf(page)}, expected ${canonical}`);
  mustInclude(file, page, 'name="robots" content="noindex"', "redirect stub is noindex");
}

// ------------------------------------------------------------ privacy
const privacy = await load("privacy/index.html");
assetVersionChecks("privacy", privacy);
for (const [needle, why] of [
  ["Ownership, stated once and consistently", "reconciled ownership policy"],
  ["QHL retains its pre-existing tools", "QHL-retained IP in the privacy policy"],
  ["make no network requests at all", "transmission statement verified against implementation"],
  ["local animation", "companion functionality described accurately"],
  ['href="privacy.css?v=' + ASSET_VERSIONS["privacy.css"] + '"', "external privacy stylesheet (live CSP blocks inline styles)"],
]) mustInclude("privacy", privacy, needle, why);
mustExclude("privacy", privacy, 'href="../platform/"', "platform link (removed 2026-12-01 — private)");
mustExclude("privacy", privacy, "<style", "inline style block on privacy (blocked by the live CSP)");
mustExclude("privacy", privacy, ' style="', "inline style attribute on privacy (blocked by the live CSP)");
mustExclude("privacy", privacy, "Everything built during a pilot", "superseded ownership absolute");
const privCanon = canonicalOf(privacy);
if (privCanon !== "https://quantumheronlabs.com/privacy/") errors.push(`privacy: unexpected canonical ${privCanon}`);

// ------------------------------------------------- palmetteaux case study
// SCOPED PRICING EXCEPTION, by the owner's direction for this page only:
// the dollar figures are the estimator's own draft outputs for two
// specific jobs, presented as case-study evidence — not QHL prices.
const caseStudy = await load("contracting/palmetteaux-estimator/index.html");
structuralChecks("palmetteaux", caseStudy);
assetVersionChecks("palmetteaux", caseStudy);
for (const [needle, why] of [
  ["Palmetteaux", "Palmetteaux naming"],
  ["AI Draft", "AI Draft labelling from the tool itself"],
  ["Human Reviewed", "human-review labelling"],
  ["estimator outputs", "scoped framing: figures are estimator outputs, not QHL prices"],
  ["not Quantum Heron Labs prices", "explicit no-QHL-pricing framing"],
  ["currently paused", "honest business status"],
  ["captured from the production system on December 1, 2026", "capture provenance line"],
  ['src="drywall-hole.jpg?v=20261201a"', "drywall demo photo"],
  ['src="faucet-corroded.jpg?v=20261201a"', "faucet demo photo"],
  ['href="../../landing.css?v=' + ASSET_VERSIONS["landing.css"] + '"', "external landing stylesheet"],
  ["Ownership set in the engagement agreement", "reconciled ownership note"],
  ["underneath all four", "four-pillar framing (repaired paragraph)"],
]) mustInclude("palmetteaux", caseStudy, needle, why);
mustExclude("palmetteaux", caseStudy, "You own everything built", "superseded ownership absolute");
mustExclude("palmetteaux", caseStudy, "<style", "inline style block (blocked by the live CSP)");
mustExclude("palmetteaux", caseStudy, ' style="', "inline style attribute (blocked by the live CSP)");

// ------------------------------------------- beam scroll carrier (2026-12-03)
// Preserved invariant: the beam carrier must never be a scroll container.
const landingCss = await load("landing.css");
function ruleBlock(css, selector) {
  const i = css.indexOf(selector);
  if (i < 0) return "";
  const open = css.indexOf("{", i);
  const close = css.indexOf("}", open);
  return css.slice(open + 1, close);
}
for (const sel of [".pillar-card {", ".landing-main .pillar-card {"]) {
  const blk = ruleBlock(landingCss, sel);
  if (blk && /overflow/.test(blk)) errors.push(`landing.css: ${sel} sets overflow — the beam carrier must not be a scroll container (2026-12-03)`);
}

// ------------------------------------------------------ required files
for (const file of [
  "styles.css", "landing.css", "border-beam.css", "script.js", "heron-mascot.js", "heron-particles.js",
  "manifest.webmanifest", "robots.txt", "sitemap.xml", "favicon.png",
  "assets/brand/quantum-heron.png", "assets/brand/heron-og-20260719.png", "assets/qhl-v2.css",
  "assets/brand/raleway-regular.ttf", "assets/brand/raleway-OFL.txt",
  "privacy/index.html", "privacy/privacy.css",
  "index.html", "build/index.html", "build/sample-audit/index.html", "systems/index.html",
  "build/accountability-demo/index.html", "build/accountability-demo/demo.css",
  "build/accountability-demo/scenario.json", "build/accountability-demo/fixture-receipt.json",
  "work/index.html", "community/index.html", "learn/index.html", "research/index.html",
  "research/002-teaching-what-is-already-known/index.html", "about/index.html", "now/index.html",
  "contact/index.html", "contracting/index.html", "education/index.html",
  "contracting/palmetteaux-estimator/index.html",
  "contracting/palmetteaux-estimator/drywall-hole.jpg",
  "contracting/palmetteaux-estimator/faucet-corroded.jpg",
]) {
  try { await access(path.join(root, file)); } catch { errors.push(`missing required asset: ${file}`); }
}

// ------------------------------------------- capture manifest (preserved)
const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");
for (const surface of ["feed"]) {
  let manifest;
  try {
    manifest = JSON.parse(await readFile(path.join(root, `assets/product/${surface}/manifest.json`), "utf8"));
  } catch (error) {
    errors.push(`${surface} capture manifest is invalid: ${error.message}`);
    continue;
  }
  if (!String(manifest.capturedAt || "").startsWith("2026-11-10")) errors.push(`${surface} manifest is not the 2026-11-10 recapture`);
  if (!Array.isArray(manifest.captures) || manifest.captures.length !== 2) errors.push(`${surface} manifest must contain desktop and mobile captures`);
  for (const capture of manifest.captures || []) {
    if (!capture.asset || !capture.outputSha256) { errors.push(`${surface} ${capture.kind || "capture"} is missing asset/outputSha256`); continue; }
    try {
      const bytes = await readFile(path.join(root, capture.asset.replace(/^\//, "")));
      if (sha256(bytes) !== capture.outputSha256) errors.push(`${surface} ${capture.kind} output hash does not match its manifest`);
    } catch { errors.push(`${surface} ${capture.kind} asset cannot be read`); }
  }
}

// ------------------------------------------- Dockerfile serve check
// Every public page must be inside the production image, via the explicit
// allowlist — and nothing private may ride along.
const dockerfile = await load("Dockerfile");
const copyLine = dockerfile.split("\n").find((line) => line.startsWith("COPY index.html")) || "";
for (const file of [
  "styles.css", "landing.css", "border-beam.css", "script.js", "heron-mascot.js", "heron-particles.js",
  "manifest.webmanifest", "robots.txt", "sitemap.xml", "favicon.png",
]) {
  if (!copyLine.includes(` ${file} `) && !copyLine.includes(` ${file}`)) {
    errors.push(`Dockerfile: required root file ${file} is not on the image COPY allowlist (would 404 live)`);
  }
}
const SERVED_DIRS = ["privacy/", "contracting/", "community/", "education/", "build/", "systems/", "work/", "learn/", "research/", "about/", "now/", "contact/"];
for (const dir of SERVED_DIRS) {
  if (!dockerfile.includes(`COPY ${dir} `)) errors.push(`Dockerfile: served directory ${dir} is not COPYed (its pages would 404 live)`);
}
if (dockerfile.includes("COPY platform/")) errors.push("Dockerfile: platform/ is still COPYed (platform page removed 2026-12-01 — private)");
if (/^COPY \. /m.test(dockerfile) || dockerfile.includes("COPY docs/") || dockerfile.includes("COPY scripts/") || dockerfile.includes("COPY deploy/")) {
  errors.push("Dockerfile: private or non-served content is COPYed into the image");
}

// nginx routing contract: no SPA fallback masquerading as success.
const nginx = await load("nginx.conf");
mustExclude("nginx.conf", nginx, "/index.html;", "SPA fallback target in try_files (unknown routes must 404, not serve the homepage)");
mustInclude("nginx.conf", nginx, "try_files $uri $uri/ =404;", "honest 404 fallback for unknown routes");
mustInclude("nginx.conf", nginx, "location ^~ /platform/", "platform privacy boundary preserved");

// ------------------------------------------------------------- sitemap
const sitemap = await load("sitemap.xml");
mustExclude("sitemap", sitemap, "quantumheronlabs.com/platform/", "platform entry (removed 2026-12-01 — private)");
for (const route of [
  "https://quantumheronlabs.com/", "https://quantumheronlabs.com/build/", "https://quantumheronlabs.com/build/sample-audit/",
  "https://quantumheronlabs.com/build/accountability-demo/",
  "https://quantumheronlabs.com/systems/", "https://quantumheronlabs.com/work/", "https://quantumheronlabs.com/community/",
  "https://quantumheronlabs.com/learn/", "https://quantumheronlabs.com/research/",
  "https://quantumheronlabs.com/research/002-teaching-what-is-already-known/", "https://quantumheronlabs.com/about/",
  "https://quantumheronlabs.com/now/", "https://quantumheronlabs.com/contact/", "https://quantumheronlabs.com/privacy/",
  "https://quantumheronlabs.com/contracting/palmetteaux-estimator/",
]) {
  mustInclude("sitemap", sitemap, `<loc>${route}</loc>`, `sitemap entry for ${route}`);
  // Every sitemap route's top-level directory must be in the image.
  const seg = route.replace("https://quantumheronlabs.com/", "").split("/")[0];
  if (seg && !SERVED_DIRS.includes(`${seg}/`)) errors.push(`sitemap: route ${route} is in a directory the Dockerfile does not serve`);
}
for (const m of sitemap.matchAll(/<lastmod>([^<]+)<\/lastmod>/g)) {
  if (m[1] < "2026-12-10") errors.push(`sitemap: stale lastmod ${m[1]} (predates the institutional restructure)`);
}


// All canonical public pages must carry matching social metadata, a real
// 1200x630 local image, and shared navigation. Privacy/legacy case study
// are first-class public pages even though their layout differs.
const canonicalPublic = [...PAGES.map(([label,file,canonical]) => [label,file,canonical]),
  ["privacy","privacy/index.html","https://quantumheronlabs.com/privacy/"],
  ["palmetteaux","contracting/palmetteaux-estimator/index.html","https://quantumheronlabs.com/contracting/palmetteaux-estimator/"]];
const cardPath = "assets/brand/qhl-social-20261224.png";
const cardUrl = "https://quantumheronlabs.com/" + cardPath;
try {
  const card = await readFile(path.join(root,cardPath));
  if (!card.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])) || card.readUInt32BE(16)!==1200 || card.readUInt32BE(20)!==630) errors.push("social card must be a 1200×630 PNG");
} catch (e) { errors.push("missing or malformed social card: " + e.message); }
for (const [label,file,canonical] of canonicalPublic) {
  const page = await load(file);
  const value = (attr,key) => {
    const matches = [...page.matchAll(new RegExp('<meta '+attr+'="'+key+'" content="([^"]+)"','g'))];
    if (matches.length !== 1) errors.push(label+": expected one "+key);
    return matches[0]?.[1];
  };
  const og = value("property","og:title"), desc = value("property","og:description");
  if (canonicalOf(page)!==canonical || value("property","og:url")!==canonical) errors.push(label+": social canonical mismatch");
  if (value("property","og:image")!==cardUrl || value("name","twitter:image")!==cardUrl) errors.push(label+": missing social image");
  if (value("property","og:image:width")!=="1200" || value("property","og:image:height")!=="630") errors.push(label+": social dimensions mismatch");
  value("property","og:image:alt");
  if (value("name","twitter:card")!=="summary_large_image" || value("name","twitter:title")!==og || value("name","twitter:description")!==desc) errors.push(label+": Twitter metadata diverges");
  for (const tag of ["Build","Community","Learn","Research"]) mustInclude(label,page,"%5B"+tag+"%5D","canonical contact tag "+tag);
  mustInclude(label,page,"data-pillnav","shared pill navigation");
  mustInclude(label,page,"data-contact-modal","shared contact modal");
  mustInclude(label,page,'href="https://github.com/QuantumHeronLabs"',"verified GitHub profile link");
  for (const risk of [/kindergarten/i,/living-room TV/i,/primary caregiver/i,/two (kids|children)/i,/drive to a park/i,/intelligence as a household utility/i]) if (risk.test(page)) errors.push(label+": private-life detail in public copy");
  mustExclude(label,page,"/contracting/#pilot","stale pilot anchor");
}

if (errors.length) {
  console.error("Site validation failed:");
  errors.forEach((error) => console.error(`- ${error}`));
  process.exit(1);
}
await import("./test-accountability-demo.mjs");
console.log("Validated the institutional site: 15 canonical pages (identity, social metadata, navigation, privacy; primary H1 and asset versions), Build offers and inquiry paths, sample audit, accountability demonstration, evidence record, redirects, privacy, Palmetteaux case study, Dockerfile serve allowlist, nginx routing contract, and sitemap.");
