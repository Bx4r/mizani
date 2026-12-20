import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {writeFile,mkdir} from 'node:fs/promises';
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href);
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH});
const page=await browser.newPage();
const report={url:process.env.QA_URL||'http://127.0.0.1:4173',responses:[],errors:[],console:[]};
page.on('response',r=>report.responses.push({url:r.url(),status:r.status(),type:r.headers()['content-type']}));
page.on('pageerror',e=>report.errors.push(e.message));
page.on('console',m=>{if(['warning','error'].includes(m.type()))report.console.push(m.text());});
try{
 await page.goto(report.url,{waitUntil:'networkidle'});
 await page.locator('#features-form button[type=submit]').click();
 await page.locator('#profile-form').waitFor({timeout:10000});
 for(const [key,value] of Object.entries({name:'اختبار الإنتاج',startWeight:'100',goal:'80'}))await page.locator(`[name="${key}"]`).fill(value);
 await page.locator('#profile-form button[type=submit]').click();
 await page.locator('.page-heading').waitFor();
 await page.locator('[data-action=weight-add]').first().click();
 await page.locator('#weight-form [name=kg]').fill('99.5');
 await page.locator('#weight-form button[type=submit]').click();
 await page.locator('#modal').waitFor({state:'hidden'});
 assert.match(await page.locator('.current-weight').innerText(),/99.5/);
 await page.evaluate(async()=>{ await navigator.serviceWorker.ready; });
 await page.reload({waitUntil:'networkidle'});
 assert.match(await page.locator('.current-weight').innerText(),/99.5/);
 const manifest=await page.evaluate(async()=>{const r=await fetch('/manifest.webmanifest');return {status:r.status,type:r.headers.get('content-type'),data:await r.json()};});
 assert.equal(manifest.status,200);assert.match(manifest.type,/manifest\+json/);
 assert(!report.responses.some(r=>/\/src\/|\.ts($|\?)/.test(r.url)));
 await page.context().setOffline(true);
 await page.reload({waitUntil:'domcontentloaded'});
 assert.match(await page.locator('.current-weight').innerText(),/99.5/);
 assert.deepEqual(report.errors,[]);
 report.manifest=manifest;report.result='PASS: interface, weight save and reload, production JS and manifest';
}catch(e){report.result='FAIL: '+e.message;process.exitCode=1;}
finally{await mkdir('qa',{recursive:true});await writeFile('qa/production-smoke.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));await browser.close();}
