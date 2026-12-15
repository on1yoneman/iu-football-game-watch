import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {chromium,devices} from 'playwright';
const base=process.env.AUDIT_URL||'http://localhost:8080';
const expected=process.env.EXPECTED_REVISION;
const output=process.env.EVIDENCE_DIR||'browser-evidence';
await fs.mkdir(output,{recursive:true});
const browser=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
const failures=[];
for(const [name,options] of [['desktop',{viewport:{width:1440,height:900}}],['mobile',devices['iPhone 13']]]){
 const context=await browser.newContext(options);
 const errors=[];
 const page=await context.newPage();
 page.on('pageerror',e=>errors.push(String(e)));
 page.on('requestfailed',r=>{if(new URL(r.url()).origin===new URL(base).origin)errors.push(r.url()+' '+r.failure()?.errorText)});
 page.on('response',r=>{if(new URL(r.url()).origin===new URL(base).origin&&r.status()>=400)errors.push(r.status()+' '+r.url())});
 try {
  for(const pass of name==='desktop'?['fresh','returning']:['fresh']){
   const root=await page.goto(base+'/?audit=1',{waitUntil:'domcontentloaded'});
   assert(root?.ok(),'HTTP failure on candidate');
   await page.waitForFunction(()=>window.__siteAudit!==undefined,{},{timeout:20000});
   const audit=await page.evaluate(()=>window.__siteAudit);
   const manifest=await context.request.get(base+'/edition.json');
   assert(manifest.ok(),'Missing edition manifest');
   const info=await manifest.json();
   const htmlRev=await page.locator('meta[name=game-watch-revision]').getAttribute('content');
   assert.equal(htmlRev,info.revision,'HTML/manifest revision mismatch');
   if(expected)assert.equal(htmlRev,expected,'Unexpected deployed revision');
   await fs.writeFile(output+'/'+name+'-'+pass+'.json',JSON.stringify({info,audit},null,2));
   assert(audit.ok===true && audit.checks.length>=23,audit.errors.join('; '));
   assert((await page.locator('#site-audit-results').innerText()).includes('AUDIT PASSED'));
   const tabs=await page.locator('a.tab').evaluateAll(a=>a.map(x=>x.getAttribute('href')));
   assert.equal(tabs.length,6);
   for(const target of tabs){
    await page.locator('a.tab[href="'+target+'"]').click();
    await page.locator(target).waitFor({state:'visible'});
    await page.screenshot({path:output+'/'+name+'-'+pass+'-'+target.slice(1)+'.png'});
   }
   const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2);
   assert(!overflow,'Page overflows horizontally');
   assert.equal(errors.length,0,errors.join('\n'));
   console.log(name,pass,info.edition,htmlRev,audit.checks.length+' checks; six tabs');
  }
 }catch(e){
  failures.push(name+': '+e.message);
  await page.screenshot({path:output+'/'+name+'-failure.png'}).catch(()=>{});
 }
 await context.close();
}
await browser.close();
assert.equal(failures.length,0,failures.join('\n'));
