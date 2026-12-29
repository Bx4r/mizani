import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {mkdir} from 'node:fs/promises';
import {shift} from '../src/domain.ts';
import {rangeStart} from '../src/weight-series.ts';

const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href);
const base=process.env.MIZANI_URL||'http://127.0.0.1:4173';
const out=process.env.CHART_SHOTS||'qa/weight-trend';
await mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH});
const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,colorScheme:'light',reducedMotion:'reduce'});
const page=await context.newPage(),errors=[];
page.setDefaultTimeout(6500);
page.on('pageerror',err=>errors.push(err.message));
page.on('request',req=>{if(/^https?:/.test(req.url())&&new URL(req.url()).origin!==base)errors.push(req.url());});
const panel=page.locator('.trend-panel'),dots=panel.locator('circle[data-day]');
const go=async hash=>{
 await page.goto(base+'/#'+hash);
 await page.waitForFunction(key=>document.documentElement.dataset.route===key,hash);
 await panel.waitFor();
};
const shot=async name=>{
 await page.evaluate(()=>document.fonts.ready);
 await panel.screenshot({path:out+'/'+name+'.png',animations:'disabled'});
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 assert(await panel.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
};
const read=async seed=>page.evaluate(async seed=>{
 const db=await new Promise((resolve,reject)=>{
  const r=indexedDB.open('mizani',1);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);
 });
 try {
  return await new Promise((resolve,reject)=>{
   const tx=db.transaction('state',seed?'readwrite':'readonly'),store=tx.objectStore('state'),r=store.get('current');
   r.onsuccess=()=>{
    if(!seed)return;
    // Only this temporary browser context is modified. Simulate legacy metadata and unsorted imports.
    const state=r.result;
    state.data.weights=seed.weights;
    state.data.days=seed.days;
    state.revision=37;
    state.extra={legacy:true};
    store.put(state,'current');
   };
   tx.oncomplete=()=>resolve(r.result);tx.onabort=()=>reject(tx.error);
  });
 }finally{db.close();}
},seed);
const choose=async span=>panel.locator('[data-action=range][data-value="'+span+'"]').click();
try{
 await page.goto(base);
 await page.locator('[data-action=weight-only]').click();
 await page.locator('#features-form button[type=submit]').click();
 for(const [name,value] of Object.entries({name:'بدر',startWeight:'83',goal:'76.5'}))
  await page.locator('#profile-form [name='+name+']').fill(value);
 await page.locator('#profile-form button[type=submit]').click();
 await panel.waitFor();
 assert.equal(await dots.count(),0);
 assert.match(await panel.innerText(),/ابدأ بأول قراءة/);
 await panel.locator('[data-action=weight-add]').click();
 await page.locator('#weight-form [name=kg]').fill('82.2');
 await page.locator('#weight-form button[type=submit]').click();
 await dots.first().waitFor();
 assert.equal(await dots.first().getAttribute('data-mean'),'82.2');
 const end=await dots.first().getAttribute('data-day');
 const weights=[],days=[];
 for(let i=0;i<=380;i++){
  if([4,10,11,21].includes(i)||i>32&&i%3===0)continue;
  const date=shift(end,-i),id='sample'+i;
  const kg=[77.5,77.9,77.5,78,0,77.8,78.3][i]??Number((77.7+Math.min(i,36)*0.045+i*.01+.32*Math.sin(.92*i)+.11*Math.cos(1.78*i)).toFixed(1));
  weights.push({id,date,time:'08:15',kg,note:''});
  days.push({date,approved:id,tdee:0,target:0,complete:false,water:0,steps:0,note:''});
 }
 weights.splice(1,0,{...weights[0],time:'21:30',kg:102,id:'other'});
 const before=await read({weights,days});
 await page.reload();
 await go('weight');
 await panel.locator('#plot-goal').check();
 assert.equal(await panel.locator('[data-goal-line] title').textContent(),'الهدف 76.5 كجم');
 assert.equal(await panel.locator('.trend-daily').getAttribute('d').then(s=>s.match(/M/g).length),4);
 await shot('mobile');
 console.log('PASS: weight-only onboarding, empty chart, new reading, stored target, real gaps');
 const ranges=[7,180,365,0,90,30];
 for(const span of ranges){
  await choose(span);
  assert.deepEqual(await dots.evaluateAll(list=>list.map(c=>c.dataset.day)),days.map(d=>d.date).reverse().filter(date=>date>=rangeStart(end,span)));
  assert.equal(await dots.last().getAttribute('data-count'),'6');
  assert(Math.abs(Number(await dots.last().getAttribute('data-mean'))-77.83333333333333)<1e-6);
 }
 assert.match(await panel.locator('.trend-diff').innerText(),/0.33/);
 await panel.locator('[data-step="-1"]').tap();
 assert.equal(await panel.locator('.trend-date').getAttribute('data-id'),'sample1');
 const plot=panel.locator('.trend-points');
 const width=await plot.evaluate(el=>el.getBoundingClientRect().width);
 await plot.tap({position:{x:width/29,y:136}});
 assert.equal(await panel.locator('.trend-date').getAttribute('data-id'),'sample28');
 await panel.locator('.trend-date').tap();
 await page.locator('#modal .reading-summary').waitFor();
 await page.locator('#modal [data-action=close]').first().click();
 await page.setViewportSize({width:320,height:760});
 await shot('small');
 await go('reports');
 await page.setViewportSize({width:1440,height:1000});
 await shot('desktop');
 await dots.last().focus();
 await page.keyboard.press('ArrowLeft');
 assert.equal(await panel.locator('.trend-date').getAttribute('data-id'),'sample1');
 await page.keyboard.press('Enter');
 await page.locator('#modal .reading-summary').waitFor();
 await page.keyboard.press('Escape');
 await panel.locator('#moving').uncheck();
 assert.equal(await panel.locator('.trend-date').getAttribute('data-id'),'sample1');
 assert.equal(await panel.locator('.trend-mean').count(),0);
 assert.equal(await panel.locator('.trend-stat').count(),1);
 await panel.locator('#moving').check();
 await go('home');
 await page.emulateMedia({colorScheme:'dark'});
 await shot('home-dark');
 assert.equal(await page.locator('.calorie-panel').count(),0);
 await page.locator('[data-action=privacy]').first().click();
 assert(await panel.locator('.trend-body').evaluate(el=>el.inert));
 await page.locator('[data-action=privacy]').first().click();
 assert.deepEqual(await read(),before);
 console.log('PASS: dates and starred reading across six filters, touch/keyboard, privacy, layout, unchanged legacy state');
 await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
 await context.setOffline(true);
 const res=await page.reload();
 assert(res.fromServiceWorker());
 await panel.waitFor();
 await go('weight');
 await choose(7);
 assert.equal(await dots.count(),6);
 assert.deepEqual(await read(),before);
 await panel.locator('.trend-header [data-action=weight-add]').click();
 await page.locator('#weight-form [name=kg]').fill('77.8');
 await page.locator('#weight-form [name=approved]').check();
 await page.locator('#weight-form button[type=submit]').click();
 await page.locator('#modal').waitFor({state:'hidden'});
 await page.reload();
 await dots.last().waitFor();
 assert.equal(await dots.last().getAttribute('data-kg'),'77.8');
 const saved=await read();
 assert.deepEqual(saved.data.weights.slice(0,-1),before.data.weights);
 assert.equal(saved.data.weights.length,weights.length+1);
 assert.equal(saved.revision,37);
 assert.deepEqual(saved.extra,before.extra);
 await page.goto(base+'/#customize');
 await page.locator('[data-action=custom-tab][data-value=chart]').click();
 await page.locator('[name=chartRange]').selectOption('180');
 await page.locator('[name=chartGoal]').check();
 await page.locator('#preferences-form button[type=submit]').click();
 await page.waitForFunction(()=>document.querySelector('.custom-savebar').dataset.dirty==='false');
 await page.reload();
 await page.locator('#preferences-form').waitFor();
 assert.equal(await page.locator('[name=chartRange]').inputValue(),'180');
 await go('weight');
 assert.equal(await panel.locator('[data-action=range][aria-pressed=true]').getAttribute('data-value'),'180');
 assert(await panel.locator('#plot-goal').isChecked());
 assert.deepEqual((await read()).data.weights,saved.data.weights);
 assert.deepEqual(errors,[]);
 console.log('PASS: service-worker offline reload, saving a duplicate and reloading it without overwriting earlier readings or metadata');
} catch(error){
 console.error('Page:',page.url(),errors);
 await page.screenshot({path:out+'/failure.png'});
 throw error;
} finally{await browser.close();}
