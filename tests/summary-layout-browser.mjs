import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {mkdir} from 'node:fs/promises';
import {shift} from '../src/domain.ts';

const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href);
const base=process.env.MIZANI_URL||'http://127.0.0.1:4173';
const dir=process.env.CHART_SHOTS||'qa/round2';
await mkdir(dir,{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH});
const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,colorScheme:'light',reducedMotion:'reduce'});
const page=await context.newPage(),errors=[];
page.setDefaultTimeout(5500);
page.on('pageerror',e=>errors.push(e.message));
page.on('request',req=>{if(/^https?:/.test(req.url())&&new URL(req.url()).origin!==base)errors.push(req.url());});
const get=s=>page.locator(s),panel=get('.trend-panel');
const click=s=>get(s).first().click();
const add=()=>click('.trend-header [data-action=weight-add]');
const submit=()=>click('#weight-form button[type=submit]');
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
 await route('weight');
 assert.match(await get('.summary-empty').innerText(),/تسجيل وزن/);
 const end=await get('.date-picker input').first().inputValue();
 const weights=[],days=[];
 for(let i=0;i<60;i++){
  if([2,8,12,15,23,31,36,41,48,52].includes(i))continue;
  const date=shift(end,-i),id='log'+i;
  const kg=Number((77.4+.035*i+.26*Math.sin(i*.73)+.17*Math.cos(i*.3)).toFixed(1));
  weights.push({id,date,time:'08:00',kg,note:''});
  days.push({date,approved:id,tdee:0,target:0,complete:false,water:0,steps:0,note:''});
 }
 weights.push({...weights[0],time:'13:00',kg:85.5,id:'unstarred'});
 const old=await state({weights,days});
 await page.reload();
 const edit=get('[data-action=summary-edit]'),summary=get('.period-summary'),modal=get('#modal');
 const key=(id,action)=>get('#modal [data-metric="'+id+'"] [data-layout="'+action+'"]');
 const layout=()=>get('.period-values [data-metric]').evaluateAll(nodes=>nodes.map(el=>el.dataset.metric));
 const save=async()=>{await click('[data-layout=save]');await modal.waitFor({state:'hidden'});};
 const baseline=['latest','first','change','count'];
 await summary.waitFor();
 assert.deepEqual(await layout(),baseline);
 await edit.click();
 await key('first','up').focus();
 await page.keyboard.press('Enter');
 assert.equal(await key('first','up').isDisabled(),true);
 assert.equal(await key('first','down').evaluate(el=>el===document.activeElement),true);
 await key('change','hide').tap();
 await shot('editor',modal);
 await save();
 assert.deepEqual(await layout(),['first','latest','count']);
 await shot('phone',summary);
 await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
 await context.setOffline(true);
 const reload=await page.reload();assert(reload.fromServiceWorker());
 await edit.waitFor();
 assert.deepEqual(await layout(),['first','latest','count']);
 await route('reports');
 assert.deepEqual(await layout(),['first','latest','count']);
 await page.setViewportSize({width:320,height:780});
 await edit.tap();await key('change','show').tap();
 await key('first','down').tap();await shot('compact',modal);
 await page.keyboard.press('Escape');
 assert.deepEqual(await layout(),['first','latest','count']);
 await edit.tap();
 for(const id of ['first','latest','count'])await key(id,'hide').tap();
 await save();
 assert.match(await summary.innerText(),/مخفية/);
 assert(await get('.trend-header [data-action=weight-add]').isVisible());
 await shot('hidden',summary);
 await page.reload();await edit.waitFor();assert.deepEqual(await layout(),[]);
 await edit.tap();await click('[data-layout=reset]');await save();
 assert.deepEqual(await layout(),baseline);
 await shot('narrow',summary);
 await page.setViewportSize({width:1440,height:920});
 await route('weight');await shot('desktop',summary);
 assert.deepEqual(await state(),old);
 await route('settings');
 await page.evaluate(()=>{const create=URL.createObjectURL;URL.createObjectURL=b=>{window.backup=b.text();return create(b);};});
 await click('[data-action=export]');
 assert.deepEqual(JSON.parse(await page.evaluate(()=>window.backup)),old.data);
 assert.deepEqual(errors,[]);
 console.log('PASS: summary order, keyboard focus, hide/show, cancel, offline reopening, restore, weight-only routes, existing records and exported data.');
}catch(e){
 console.log(page.url(),errors);await page.screenshot({path:dir+'/failure.png'});throw e;
}finally{await browser.close();}
