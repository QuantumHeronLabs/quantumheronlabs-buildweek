// Optional, hermetic browser walkthrough. No external requests or deployment.
// PLAYWRIGHT_MODULE may select the installed estate Playwright ESM entry.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile, stat, mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";

const root = fileURLToPath(new URL("../", import.meta.url));
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
const mime = {".html":"text/html", ".css":"text/css", ".js":"text/javascript", ".json":"application/json", ".svg":"image/svg+xml", ".png":"image/png", ".ico":"image/x-icon", ".webp":"image/webp"};
// Enforce the production policy on the loopback test server without upgrading
// the local HTTP connection to HTTPS. Browser never contacts external hosts.
const csp = "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; font-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'";
const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://localhost");
    const pathname = decodeURIComponent(url.pathname);
    const target = path.resolve(root, "." + pathname);
    if (!target.startsWith(root)) throw Error("outside root");
    const file = (await stat(target)).isDirectory() ? path.join(target, "index.html") : target;
    const bytes = await readFile(file);
    res.writeHead(200, {"Content-Type": mime[path.extname(file)] ?? "application/octet-stream", "Content-Security-Policy": csp});
    res.end(bytes);
  } catch {
    res.writeHead(404); res.end();
  }
});
await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
const origin = "http://127.0.0.1:" + server.address().port;
const sha = b => createHash("sha256").update(b).digest("hex");
const screenshotDir = process.env.DEMO_SCREENSHOTS;
if (screenshotDir) await mkdir(screenshotDir, {recursive:true});
let browser;
try {
  browser = await chromium.launch({executablePath: process.env.CHROMIUM_BIN || "/usr/bin/chromium", headless:true, args:["--no-sandbox"]});
  for (const [width,height] of [[360,800],[768,1024],[1440,900]]) {
    const context = await browser.newContext({viewport:{width,height},reducedMotion:"reduce"});
    await context.route("**/*", route => route.request().url().startsWith(origin + "/") ? route.continue() : route.abort());
    const page = await context.newPage();
    const errors=[];
    page.on("pageerror", error=> errors.push(error.message));
    page.on("response", response=>{ if (response.status() >= 400) errors.push(response.status()+" "+response.url()); });
    page.on("console", msg=>{ if(msg.type() === "error") errors.push(msg.text()); });
    await page.goto(origin + "/build/", {waitUntil:"networkidle"});
    const link = page.getByRole("link", {name:"Explore a worked accountability example",exact:false});
    assert.equal(await link.count(),1);
    await link.click();
    await page.waitForURL("**/build/accountability-demo/");
    const document = await page.request.get(page.url());
    assert.equal(sha(await document.body()),sha(await readFile(path.join(root,"build/accountability-demo/index.html"))));
    assert.equal(await page.locator("h1").count(), 1);
    assert.match(await page.locator("h1").innerText(), /Did the agent actually finish/);
    assert.equal(await page.locator("[data-proof=subtotal]").innerText(), "$0.02");
    assert.equal(await page.locator("[data-proof=total]").innerText(), "Unknown");
    await page.evaluate(()=>window.scrollTo(0,0));
    await page.waitForTimeout(350);
    if(screenshotDir) await page.screenshot({path:path.join(screenshotDir,`hero-${width}.png`),animations:"disabled"});
    const allSummaries = page.locator(".accountability-demo summary");
    assert.equal(await allSummaries.count(), 5);
    for (const summary of await allSummaries.all()) {
      await summary.scrollIntoViewIfNeeded();
      const rect=await summary.boundingBox();
      assert.ok(rect.height >= 48, "touch size");
      await summary.focus();
      await page.keyboard.press("Enter");
      assert.equal(await summary.evaluate(el=>el.parentElement.open),true);
    }
    assert.match(await page.locator(".demo-choice").last().innerText(), /Supported next step/);
    assert.match(await page.locator(".demo-choice").first().innerText(), /Not authorized/);
    assert.match(await page.locator(".demo-choice").nth(1).innerText(), /Not supported/);
    for (const name of ["scenario.json","fixture-receipt.json"]) {
      const response=await page.request.get(origin + "/build/accountability-demo/" + name);
      assert.equal(response.status(),200);
      assert.equal(sha(await response.body()),sha(await readFile(path.join(root,"build/accountability-demo",name))));
    }
    const wide=await page.evaluate(()=>({
      viewport:window.innerWidth, page:document.documentElement.scrollWidth,
      clipped:[...document.querySelectorAll(".accountability-demo article,.accountability-demo details")].filter(el=>el.scrollWidth>el.clientWidth+2).map(el=>el.textContent.slice(0,50))
    }));
    assert.equal(wide.page, wide.viewport, "horizontal page overflow");
    assert.deepEqual(wide.clipped, [], "card overflow");
    await page.evaluate(()=>window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(350);
    const contact=page.getByRole("link",{name:"Discuss an audit",exact:false});
    assert.match(await contact.getAttribute("href"), /^mailto:/);
    assert.ok(await contact.isVisible());
    if(screenshotDir) await page.screenshot({path:path.join(screenshotDir,`full-${width}.png`),fullPage:true,animations:"disabled"});
    await page.goto(origin + "/build/sample-audit/",{waitUntil:"networkidle"});
    await page.getByRole("link",{name:"Explore the synthetic accountability example",exact:false}).click();
    await page.waitForURL("**/build/accountability-demo/");
    assert.deepEqual(errors,[]);
    console.log(`${width}×${height}: Build and sample audit links, served bytes, keyboard decisions, source receipts, no overflow or page errors.`);
    await context.close();
  }
} finally {
  if(browser) await browser.close();
  await new Promise(resolve => server.close(resolve));
}
