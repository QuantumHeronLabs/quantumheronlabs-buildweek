// Hermetic actual browser checks; no external network, form submission or deployment.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root=path.resolve(fileURLToPath(new URL('../', import.meta.url)));
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const mime={'.html':'text/html','.css':'text/css','.js':'text/javascript','.svg':'image/svg+xml','.png':'image/png','.ico':'image/x-icon','.webp':'image/webp','.jpg':'image/jpeg','.woff2':'font/woff2','.json':'application/json'};
const csp="default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; font-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'";
const server=createServer(async(req,res)=>{
  try{
    let p=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));
    if(!p.startsWith(root+'/')&&p!==root) throw Error('outside root');
    if((await stat(p)).isDirectory())p=path.join(p,'index.html');
    const b=await readFile(p);res.writeHead(200,{'Content-Type':mime[path.extname(p)]||'application/octet-stream','Content-Security-Policy':csp});res.end(b);
  }catch{res.writeHead(404);res.end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
const routes=[...(await readFile(path.join(root,'sitemap.xml'),'utf8')).matchAll(/<loc>https:\/\/quantumheronlabs\.com([^<]*)<\/loc>/g)].map(m=>m[1]);
assert.equal(routes.length,15);
let browser,checks=0,focusStops=0,targets=0;
const viewports=[[320,568],[640,360],[834,1024],[1440,900]];
const requested=process.env.ACCESSIBILITY_VIEWPORTS?.split(',');
if(requested)assert.ok(requested.every(x=>viewports.some(([w,h])=>x===w+'x'+h)),'unknown test viewport');
const usable=async(locator,label)=>{
  for(const el of await locator.all()){
    if(!await el.isVisible())continue;
    const r=await el.boundingBox();
    assert.ok(r&&r.width>=47.95&&r.height>=47.95,label+' target '+JSON.stringify(r));targets++;
  }
};
const inside=async(page,selector)=>page.evaluate(sel=>document.querySelector(sel).contains(document.activeElement),selector);
try{
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_BIN||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
  for(const [width,height] of viewports.filter(([w,h])=>!requested||requested.includes(w+'x'+h))){
    const context=await browser.newContext({viewport:{width,height},reducedMotion:'reduce'});
    await context.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());
    const page=await context.newPage();page.setDefaultTimeout(5000);let errors=[];
    page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url().replace(origin,''));});
    for(const route of routes){
      const prefix=width+'x'+height+' '+route;
      errors=[];await page.goto(origin+route,{waitUntil:'load'});
      const overflow=await page.evaluate(()=>({width:innerWidth,page:document.documentElement.scrollWidth}));
      assert.equal(overflow.width,overflow.page,prefix+' horizontal overflow');
      await usable(page.locator('.skip-link,.brand,.menu-button,.footer-nav a,.footer-contact a,.footer-bar-links a,.pillnav .pill,.hero-cta-row a'),prefix);
      await page.locator('.skip-link').focus(); await page.keyboard.press('Enter');
      assert.ok(await page.locator('#main').evaluate(e=>e===document.activeElement),prefix+' skip link focus');
      if(width<=1180){
        const menu=page.getByRole('button',{name:'Open menu'});
        await menu.focus(); await page.keyboard.press('Enter');
        const open=page.getByRole('button',{name:'Close menu'});
        assert.equal(await open.getAttribute('aria-expanded'),'true');
        await usable(page.locator('.site-nav > a'),prefix+' menu');
        await page.locator('.site-nav > a').last().focus();
        const visible=await page.locator('.site-nav > a').last().evaluate(e=>{
          const r=e.getBoundingClientRect(),n=e.closest('nav').getBoundingClientRect();
          return r.top>=n.top-1&&r.bottom<=Math.min(n.bottom,innerHeight)+1;
        });
        assert.ok(visible,prefix+' last menu target reachable');
        await page.keyboard.press('Escape');assert.equal(await page.getByRole('button',{name:'Open menu'}).getAttribute('aria-expanded'),'false');
        assert.ok(await page.getByRole('button',{name:'Open menu'}).evaluate(e=>e===document.activeElement));
      }else await usable(page.locator('.site-nav > a'),prefix+' desktop nav');
      if(route==='/'){
        await usable(page.locator('.stat b a,.pillar-tile > a,.section-links a'),prefix+' home evidence');
        assert.deepEqual(await page.locator('.stat b a').evaluateAll(es=>es.map(e=>[e.textContent,e.getAttribute('aria-label'),e.getAttribute('href')])),[
          ['416','416 reported tests — Task Fabric','work/#task-fabric'],
          ['2','2 live estimator demonstrations','work/#palmetteaux'],
          ['908','908 recorded study attempts','work/#heron-learning']]);
      }
      if(route==='/build/'){
        await usable(page.locator('.pilot-brief input,.pilot-brief textarea,.pilot-brief button'),prefix+' pilot form');
        assert.equal(await page.getByRole('textbox',{name:'Who uses it?'}).count(),1);
        await page.getByRole('textbox',{name:'Who uses it?'}).focus();
        assert.ok(await page.locator('#brief-users').evaluate(e=>e===document.activeElement));
      }
      // Horizontal pill navigation must reach both ends despite narrow screens.
      for(const el of [page.locator('.pillnav .pill').first(),page.locator('.pillnav .pill').last()]){
        await el.focus();
        const visible=await el.evaluate(e=>{const r=e.getBoundingClientRect(),p=e.closest('.pillnav').getBoundingClientRect();return r.left>=p.left-1&&r.right<=p.right+1;});
        assert.ok(visible,prefix+' pill scroll reaches control');
      }
      const contact=page.locator('[data-contact-open]');
      await contact.focus();await page.keyboard.press('Enter');
      assert.ok(await page.locator('dialog').evaluate(e=>e.open),prefix+' contact opened');
      await usable(page.locator('.contact-close,.contact-email a,.contact-tags a'),prefix+' contact');
      const stops=await page.locator('dialog button,dialog a[href]').count();
      // Exhaustive two-cycle traversal on home plus the two shared chrome
      // pages with a distinct stylesheet; exercise both directions on every other route.
      const cycles=['/','/privacy/','/contracting/palmetteaux-estimator/'].includes(route)?stops*2:2;
      for(const key of ['Tab','Shift+Tab']){
        for(let n=0;n<cycles;n++){
          assert.ok(await inside(page,'dialog'),prefix+' modal focus escaped '+key);
          await page.keyboard.press(key);focusStops++;
        }
      }
      // Tall modal must allow its last mail link to scroll into view without opening mail.
      await page.locator('.contact-tags a').last().focus();
      assert.ok(await page.locator('.contact-tags a').last().evaluate(e=>{
        const r=e.getBoundingClientRect(),d=e.closest('dialog').getBoundingClientRect();
        return r.top>=Math.max(0,d.top)-1&&r.bottom<=Math.min(innerHeight,d.bottom)+1;
      }),prefix+' final contact link clipped');
      await page.keyboard.press('Escape');
      assert.ok(await page.locator('dialog').evaluate(e=>!e.open));assert.ok(await contact.evaluate(e=>e===document.activeElement));
      // Close button remains functional, and verify backdrop on root.
      await page.keyboard.press('Enter');await page.locator('.contact-close').click();
      assert.ok(await page.locator('dialog').evaluate(e=>!e.open));
      if(route==='/'){await contact.focus();await page.keyboard.press('Enter');await page.mouse.click(2,2);assert.ok(await page.locator('dialog').evaluate(e=>!e.open));}
      await page.evaluate(()=>window.scrollTo(0,document.body.scrollHeight));
      const footer=await page.locator('.footer-bar-links a').last().evaluate(e=>{
        const r=e.getBoundingClientRect(),p=document.querySelector('.pillnav').getBoundingClientRect();
        return r.bottom<=p.top+1&&r.top>=0;
      });assert.ok(footer,prefix+' footer obscured');
      assert.deepEqual(errors,[],prefix+' errors');
      checks++;console.log('PASS '+prefix);
    }
    await context.close();
  }
  assert.equal((await fetch(origin+'/platform/')).status,404,'private platform remains excluded');
}finally{if(browser)await browser.close();await new Promise(r=>server.close(r));}
console.log(JSON.stringify({routeViewportChecks:checks,tapTargets:targets,modalTabChecks:focusStops,physicalScreenReaderVerified:false}));
