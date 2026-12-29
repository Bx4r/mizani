import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {mkdir} from 'node:fs/promises';
import {shift} from '../src/domain.ts';

const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href);
const base=process.env.MIZANI_URL||'http://127.0.0.1:4173';
const dir=process.env.CHART_SHOTS||'qa/round5';
await mkdir(dir,{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH});
const context=await browser.newContext({viewport:{width:320,height:844},hasTouch:true,colorScheme:'light',reducedMotion:'reduce'});
const page=await context.newPage(),errors=[];
page.setDefaultTimeout(5500);
page.on('pageerror',e=>errors.push(e.message));
page.on('request',req=>{if(/^https?:/.test(req.url())&&new URL(req.url()).origin!==base)errors.push(req.url());});
const get=s=>page.locator(s),panel=get('.trend-panel');
const click=s=>get(s).first().click();
const route=async name=>{
 await page.goto(base+'/#'+name);
 await page.waitForFunction(k=>document.documentElement.dataset.route===k,name);
};
const shot=async (name,locator=panel)=>{
 await page.evaluate(()=>document.fonts.ready);
 await locator.screenshot({path:dir+'/'+name+'.png',animations:'disabled',style:'.mobile-nav,.skip-link,#toast{visibility:hidden!important}'});
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'document overflow '+name);
 assert(await locator.evaluate(el=>el.scrollWidth<=el.clientWidth+1),'overflow '+name);
};
const state=async seed=>page.evaluate(async seed=>{
 const db=await new Promise((resolve,reject)=>{
  const r=indexedDB.open('mizani',1);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);
 });
 try{
  return await new Promise((resolve,reject)=>{
   const tx=db.transaction('state',seed?'readwrite':'readonly'),store=tx.objectStore('state'),r=store.get('current');
   r.onsuccess=()=>{
    if(!seed)return;
    Object.assign(r.result.data,seed);r.result.revision=37;
    store.put(r.result,'current');
   };
   tx.oncomplete=()=>resolve(r.result);tx.onabort=()=>reject(tx.error);
  });
 }finally{db.close();}
},seed);
try{
 await page.goto(base);
 await click('[data-action=weight-only]');
 await click('#features-form button[type=submit]');
 for(const [key,v] of Object.entries({name:'تجربة',startWeight:'79.5',goal:'76.5'}))await get('#profile-form [name='+key+']').fill(v);
 await click('#profile-form button[type=submit]');
 await panel.waitFor();

 const day=(date,approved=null)=>({date,approved,tdee:0,target:0,complete:false,water:0,steps:0,note:''});
 const old={id:'old',date:'2024-05-06',time:'08:00',kg:78,note:''};
 const recent={...old,id:'new',date:'2024-06-05',kg:77};
 const food={id:'snack',date:'2023-01-07',meal:'سناك',name:'عينة',quantity:1,unit:'حبة',kcal:30,protein:0,carbs:0,fat:0,note:''};
 const original=await state({weights:[old],days:[day(old.date,old.id),day(food.date)],foods:[food]});
 const sample=structuredClone(original.data);
 sample.weights=[recent,old];sample.days.push(day(recent.date,recent.id));
 const conflict=structuredClone(sample);conflict.weights[1].kg=80;
 conflict.weights.push({...recent,id:'other'});
 await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
 await context.setOffline(true);
 await page.reload();await panel.waitFor();await route('settings');
 const form=get('#import-form'),mode=form.locator('[name=mode]'),apply=form.locator('[type=submit]');
 async function choose(data){
  await get('#import-file').setInputFiles({name:'test-backup.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
  await form.waitFor();
 }
 await choose(conflict);
 assert(await apply.isDisabled());
 assert.match(await form.innerText(),/بمعرّف مختلف/);
 assert.deepEqual(await form.locator('dd').allTextContents(),['2','0','1']);
 await mode.selectOption('replace');assert(await apply.isEnabled());
 assert.match(await form.innerText(),/ستفقد/);
 await click('#import-form [data-action=close]');
 await form.waitFor({state:'detached'});
 assert.deepEqual(await state(),original);
 await choose(sample);
 assert.equal(await mode.inputValue(),'merge');
 assert.deepEqual(await form.locator('dd').allTextContents(),['1','1','0']);
 assert.deepEqual(await form.locator('.date-text').allTextContents(),['06 / 05 / 2024','05 / 06 / 2024']);
 assert.deepEqual(await state(),original);
 await shot('mobile',get('#modal'));
 let prompt='';
 page.once('dialog',async d=>{prompt=d.message();await d.accept();});
 await apply.click();await form.waitFor({state:'detached'});
 assert.match(prompt,/دمج/);
 const saved=await state();
 assert.deepEqual(saved.data.weights,[old,recent]);
 assert.deepEqual(saved.data.days,sample.days);
 assert.deepEqual(saved.data.foods,[food]);
 assert.equal(saved.data.features.calories,false);
 assert.equal(saved.revision,37);
 assert.deepEqual(errors,[]);
 console.log('PASS: offline, 320px, conflict guard, distinct IDs, replace warning, cancel, reselect, weight dates, confirmed merge, hidden food retained.');
}catch(err){console.log(errors);await page.screenshot({path:dir+'/failure.png'});throw err;}finally{await browser.close();}
