import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import fs from 'node:fs';
import http from 'node:http';
import {extname} from 'node:path';
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href);
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH});
fs.mkdirSync('qa',{recursive:true});
const baseFiles=fs.readdirSync('dist',{recursive:true}).filter(p=>fs.statSync('dist/'+p).isFile());
const files=new Map(baseFiles.map(p=>['/'+p.replaceAll('\\','/'),fs.readFileSync('dist/'+p)]));
const build=files.get('/index.html').toString().match(/data-build="([^"]+)"/)[1];
const mime={'.js':'text/javascript','.html':'text/html','.css':'text/css','.ttf':'font/ttf','.webmanifest':'application/manifest+json','.svg':'image/svg+xml','.png':'image/png','.ico':'image/x-icon','.txt':'text/plain'};
let phase='first';
const server=http.createServer((req,res)=>{
 const path=req.url==='/'?'/index.html':req.url.split('?')[0];
 let buf=files.get(path);
 if(!buf){res.writeHead(404);res.end();return}
 if(phase==='second'&&['/index.html','/sw.js'].includes(path))
   buf=Buffer.from(buf.toString().replaceAll(build,'eeeeeeeeeeee').replace(/mizani-[0-9a-f]{16}/g,'mizani-eeeeeeeeeeeeeeee').replaceAll('eeeeeeeeeeee.js',build+'.js').replaceAll('eeeeeeeeeeee.css',build+'.css'));
 res.writeHead(200,{'Content-Type':mime[extname(path)]||'text/plain','Cache-Control':'no-cache'});res.end(buf)
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const url='http://127.0.0.1:'+server.address().port;
let errors=[];
async function device(platform,width,ua=platform){
 const ctx=await browser.newContext({viewport:{width,height:860},userAgent:ua});
 await ctx.addInitScript(p=>{Object.defineProperty(navigator,'userAgentData',{value:{platform:p}})},platform);
 const page=await ctx.newPage();
 page.on('pageerror',e=>errors.push(e.message));
 page.setDefaultTimeout(10000);
 return {ctx,page};
}
async function onboard(p){
 await p.locator('#features-form button[type=submit]').click();
 for(let [k,v] of Object.entries({name:'تجربة',startWeight:'90',goal:'70'}))await p.locator('#profile-form [name="'+k+'"]').fill(v);
 await p.locator('#profile-form button[type=submit]').click();await p.locator('.current-weight').first().waitFor();
}
try{
 for(const [pf,w,ext,ua] of [['Android',390,'apk'],['iOS',393,'','Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)'],['Windows',1330,'exe'],['macOS',1000,''],['Linux',760,'']]){
  const {page,ctx}=await device(pf,w,ua);
  await page.goto(url);
  await page.locator('#features-form').waitFor();
  const link=page.locator('.install-app');
  assert.equal(await link.count(),ext?1:0);
  if(ext){
   const file=ext==='exe'?'Mizani-Setup.exe':'Mizani.apk';
   assert.equal(await link.getAttribute('href'),'https://github.com/Bx4r/mizani/releases/latest/download/'+file);
   await page.screenshot({path:'qa/welcome-'+pf+'.png'});
   await onboard(page);await page.evaluate(()=>document.fonts.ready);
   for(const width of pf==='Android'?[320,350,390,430,740]:[741,821,980,1000,1090,1130,1300]){
    await page.setViewportSize({width,height:870});
    const l=await link.boundingBox();
    const s=await page.evaluate(()=>[innerWidth,document.documentElement.scrollWidth,document.querySelector('.top-actions').getBoundingClientRect().left,document.querySelector('.topbar-identity').getBoundingClientRect().right]);
    assert(l&&l.x>=0&&l.x+l.width<=width,JSON.stringify({width,l}));
    assert(s[1]<=width+1,JSON.stringify(s));
    if(width===390||width===1300||width===320)await page.screenshot({path:'qa/install-'+width+'.png'});
   }
   await page.route('https://github.com/**',r=>r.fulfill({body:'Mizani',headers:{'Content-Type':'application/octet-stream','Content-Disposition':'attachment; filename='+file}}));
   const [d]=await Promise.all([page.waitForEvent('download'),link.click()]);
   assert.equal(d.suggestedFilename(),file);assert(page.url().startsWith(url));
  }
  console.log('PASS',pf,ext||'no install');await ctx.close();
 }
 const {page:p,ctx}=await device('Windows',1200);
 await p.goto(url);await onboard(p);
 await p.evaluate(async()=>{await navigator.serviceWorker.ready;});
 await p.waitForFunction(()=>navigator.serviceWorker.controller!==null);
 const p2=await ctx.newPage();await p2.goto(url+'/#settings');await p2.locator('#profile-form [name=name]').fill('لم أحفظ بعد');
 await p.goto(url+'/#settings');
 await p.locator('#check-version').waitFor();
 assert.equal(await p.locator('#windowCloseMode').count(),0);
 assert(!await p.locator('#apply-update').isVisible());
 phase='second';
 await p.locator('#check-version').click();
 await p.locator('#apply-update').waitFor();
 await p.screenshot({path:'qa/upgrade.png'});
 let navigations=0;p.on('framenavigated',()=>navigations++);
 await p.locator('#apply-update').click();
 await p.waitForFunction(()=>document.documentElement.dataset.build==='eeeeeeeeeeee');
 await p.locator('#profile-form').waitFor();
 await p.waitForTimeout(600);
 assert.equal(navigations,1);
 assert.equal(await p2.locator('#profile-form [name=name]').inputValue(),'لم أحفظ بعد');
 assert.equal(await p.locator('#profile-form [name=name]').inputValue(),'تجربة');
 assert(!await p.locator('#apply-update').isVisible());
 await ctx.setOffline(true);await p.reload();await p.locator('#check-version').waitFor();
 assert.equal(await p.evaluate(()=>document.documentElement.dataset.build),'eeeeeeeeeeee');
 console.log('PASS one click, one reload, preserved data, second tab, offline');await ctx.close();
 for(const kind of ['windows','android']){
  const {page:q,ctx}=await device(kind==='windows'?'Windows':'Android',390);
  const host=kind==='windows'?'mizani.local':'appassets.androidplatform.net';
  const ext=kind==='windows'?'exe':'apk';
  await q.addInitScript(kind=>{window.applied=[];if(kind==='windows')window.chrome.webview={postMessage:x=>window.applied.push(x)};else window.MizaniAndroid={update:x=>window.applied.push(x)}},kind);
  await q.route('https://'+host+'/**',r=>{let file=new URL(r.request().url()).pathname;return r.fulfill({body:files.get(file),contentType:mime[extname(file)]})});
  await q.route('https://api.github.com/**',r=>r.fulfill({headers:{'access-control-allow-origin':'*'},json:{tag_name:'v3.2.0',draft:false,prerelease:false,assets:[{name:'Mizani.'+ext,state:'uploaded',size:14000,browser_download_url:'https://github.com/Bx4r/mizani/releases/download/v3.2.0/Mizani.'+ext}]}}));
  await q.goto('https://'+host+'/index.html');
  await q.locator('#apply-update').waitFor();
  assert.equal(await q.locator('.install-app').count(),0);
  await q.locator('#apply-update').click();
  await q.waitForFunction(()=>window.applied.length===1);
  assert.deepEqual(await q.evaluate(()=>window.applied),[kind==='windows'?'update:3.2.0':'3.2.0']);
  await q.evaluate(()=>window.mizaniProgress(47));assert.match(await q.locator('#apply-update').innerText(),/47/);
  await q.evaluate(()=>window.mizaniProgress(-9));assert(await q.locator('#apply-update').isEnabled());
  await ctx.close();console.log('PASS native interaction',kind);
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close();server.close();}
