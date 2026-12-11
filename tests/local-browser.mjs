import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {readFile,mkdir} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href);
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH});
const context=await browser.newContext({serviceWorkers:'block',viewport:{width:1440,height:1000}});
const errors=[],requests=[];
await context.route('https://mizani.test/**',async route=>{const u=new URL(route.request().url());requests.push(u.pathname);assert(!u.pathname.startsWith('/api/'),'Unexpected backend request');try{const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webmanifest':'application/manifest+json'};const p=resolve('dist','.'+(u.pathname==='/'?'/index.html':u.pathname));await route.fulfill({contentType:types[extname(p)]||'application/octet-stream',body:await readFile(p)});}catch{await route.fulfill({status:404,body:'Not found'});}});
const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
async function saveFeatures(){
 const expected=await page.locator('#features-form').evaluate(f=>Object.fromEntries([...f.querySelectorAll('input[type=checkbox]')].map(el=>[el.name,el.checked])));
 await page.locator('#features-form button[type=submit]').click();
 await page.waitForFunction(async values=>{const script=Array.from(document.scripts).find(s=>s.src.includes('/assets/main.'));const {get}=await import(script.src.replace('main.','store.'));const button=document.querySelector('#features-form button[type=submit]');return (!button||!button.disabled)&&Object.entries(values).every(([key,value])=>get().features?.[key]===value);},expected);
}

try{
await page.goto('https://mizani.test');await page.locator('#features-form').waitFor();await saveFeatures();await page.locator('#profile-form').waitFor();assert.equal(await page.locator('[name=dob],[name=height]').count(),0);
assert.equal(await page.locator('[data-action=login]').count(),0);
for(const [key,value] of Object.entries({name:'اختبار محلي',startWeight:'100',goal:'80'}))await page.locator(`[name="${key}"]`).fill(value);
await page.locator('#profile-form button[type=submit]').click();await page.locator('.page-heading').waitFor();assert.equal(await page.locator('a[href="#food"],[data-action=water],.calorie-panel').count(),0);assert.match(await page.locator('.date-picker .date-value').innerText(),/^\d{2} \/ \d{2} \/ \d{4}$/);
await page.locator('[data-action=weight-add]').first().click();await page.locator('#weight-form [name=kg]').fill('99.5');await page.locator('#weight-form button[type=submit]').click();await page.locator('#modal').waitFor({state:'hidden'});
await page.reload();await page.locator('.current-weight').waitFor();assert.match(await page.locator('.current-weight').innerText(),/99.5/);
// Preserve the state format used by older releases, including unrelated cloud metadata.
await page.evaluate(async()=>{const db=await new Promise(resolve=>{const r=indexedDB.open('mizani',1);r.onsuccess=()=>resolve(r.result);});await new Promise(resolve=>{const tx=db.transaction('state','readwrite'),r=tx.objectStore('state').get('current');r.onsuccess=()=>tx.objectStore('state').put({...r.result,user:{id:'old',email:'old@example.test'},dirty:true,revision:4},'current');tx.oncomplete=resolve;});db.close();});
await page.reload();assert.match(await page.locator('.current-weight').innerText(),/99.5/);
await page.goto('https://mizani.test/#settings');await page.locator('#profile-form').waitFor();assert.equal(await page.locator('[data-action=login],[data-action=sync],[data-action=delete-account]').count(),0);
await page.evaluate(()=>{const old=URL.createObjectURL;URL.createObjectURL=b=>{window.backup=b.text();return old(b);};});await page.locator('[data-action=export]').click();const backup=await page.evaluate(()=>window.backup);assert.equal(JSON.parse(backup).weights[0].kg,99.5);
await page.locator('#import-file').setInputFiles({name:'backup.json',mimeType:'application/json',buffer:Buffer.from(backup)});await page.locator('#import-form').waitFor();page.on('dialog',d=>d.accept());await page.locator('#import-form button[type=submit]').click();await page.locator('#modal').waitFor({state:'hidden'});
await page.goto('https://mizani.test/#home');await mkdir('qa',{recursive:true});await page.screenshot({path:'qa/navy-desktop.png',fullPage:true});
await page.setViewportSize({width:390,height:844});for(const r of ['home','weight','reports','goals','settings']){await page.goto('https://mizani.test/#'+r);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),r+' overflows');}
await page.goto('https://mizani.test/#home');await page.screenshot({path:'qa/navy-mobile.png',fullPage:true});
// Editing the same latest daily observation changes the arrival without any calorie entries.
await page.evaluate(async()=>{const {shift}=await import('/assets/'+Array.from(document.scripts).find(s=>s.src.includes('/assets/main.')).src.split('/').at(-1).replace('main.','domain.'));const db=await new Promise(resolve=>{const r=indexedDB.open('mizani',1);r.onsuccess=()=>resolve(r.result);});await new Promise(resolve=>{const tx=db.transaction('state','readwrite'),r=tx.objectStore('state').get('current');r.onsuccess=()=>{const state=r.result,end=document.querySelector('#selected-date').value;state.data.weights=[100,99,98].map((kg,i)=>({id:'forecast'+i,date:shift(end,-(2-i)*7),time:'08:00',kg,note:''}));state.data.days=state.data.weights.map(w=>({date:w.date,approved:w.id,tdee:0,target:0,complete:false,water:0,steps:0,note:''}));tx.objectStore('state').put(state,'current');};tx.oncomplete=resolve;});db.close();});
await page.reload();const before=await page.locator('[data-arrival]').getAttribute('data-arrival');assert(before);
await page.locator('[data-action=weight-add]').first().click();await page.locator('#weight-form [name=kg]').fill('98.4');await page.locator('#weight-form button[type=submit]').click();await page.locator('#modal').waitFor({state:'hidden'});const later=await page.locator('[data-arrival]').getAttribute('data-arrival');assert(later>before);
await page.locator('[data-action=weight-add]').first().click();await page.locator('#weight-form [name=kg]').fill('97.5');await page.locator('#weight-form button[type=submit]').click();await page.locator('#modal').waitFor({state:'hidden'});const earlier=await page.locator('[data-arrival]').getAttribute('data-arrival');assert(earlier<before);
await page.goto('https://mizani.test/#settings');
for(const key of ['calories','water','steps','protein','calendar'])await page.locator('#features-form [name='+key+']').check();
await saveFeatures();await page.locator('#profile-form [name=dob]').fill('1990-01-01');await page.locator('#profile-form [name=height]').fill('180');await page.locator('#profile-form button[type=submit]').click();
await page.goto('https://mizani.test/#home');assert.equal(await page.locator('.calorie-panel').count(),1);assert.equal(await page.locator('[data-action=water]').count(),1);
await page.locator('[data-action=food-add]').first().click();await page.locator('#food-form [name=name]').fill('سجل محفوظ');await page.locator('#food-form [name=kcal]').fill('500');await page.locator('#food-form button[type=submit]').click();await page.locator('#modal').waitFor({state:'hidden'});
await page.goto('https://mizani.test/#settings');await page.locator('#features-form [name=calories]').uncheck();assert(await page.locator('#features-form [name=protein]').isDisabled());for(const key of ['water','steps','calendar','weightGraph','forecast','reports'])await page.locator('#features-form [name='+key+']').uncheck();await saveFeatures();
await page.goto('https://mizani.test/#home');assert.equal(await page.locator('.calorie-panel,.chart,[data-forecast],[data-action=water]').count(),0);await page.goto('https://mizani.test/#food');await page.waitForURL('**/#home');assert.equal(new URL(page.url()).hash,'#home');assert.equal(await page.locator('a[href="#reports"],a[href="#calendar"]').count(),0);
await page.goto('https://mizani.test/#settings');await page.locator('#features-form [name=calories]').check();await saveFeatures();await page.goto('https://mizani.test/#food');await page.getByText('سجل محفوظ',{exact:true}).first().waitFor();await page.locator('[data-action=food-edit]').first().click();assert.equal(await page.locator('#food-form [name=protein]').count(),0);await page.locator('#modal [data-action=close]').first().click();
await page.goto('https://mizani.test/#settings');await page.locator('#features-form [data-action=weight-only]').click();await saveFeatures();await page.reload();assert.equal(await page.locator('#features-form [name=calories]').isChecked(),false);
// An older release has no features key: customization must appear without resetting its records.
await page.evaluate(async()=>{const db=await new Promise(resolve=>{const r=indexedDB.open('mizani',1);r.onsuccess=()=>resolve(r.result);});await new Promise(resolve=>{const tx=db.transaction('state','readwrite'),r=tx.objectStore('state').get('current');r.onsuccess=()=>{const state=r.result;delete state.data.features;tx.objectStore('state').put(state,'current');};tx.oncomplete=resolve;});db.close();});await page.reload();await page.locator('.customize-onboarding #features-form').waitFor();await page.screenshot({path:'qa/customize-mobile.png',fullPage:true});await saveFeatures();await page.goto('https://mizani.test/#home');assert.match(await page.locator('.current-weight').innerText(),/97.5/);await page.screenshot({path:'qa/customized-mobile.png',fullPage:true});

assert.deepEqual(errors,[]);assert(requests.every(p=>!p.includes('/src/')&&!p.endsWith('.ts')));
console.log('PASS: local save/reload, old data retained, JSON backup/import, no backend requests, feature hide/restore and route guards, arrival updates in both directions, legacy customization, mobile pages, zero JavaScript errors. Browser uses in-process asset routes; service worker lifecycle not tested.');
}finally{await browser.close();}
