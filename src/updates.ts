const release='__RELEASE__';
const repo='Bx4r/mizani';
const site='https://github.com/'+repo+'/releases/';
const api='https://api.github.com/repos/'+repo+'/releases/latest';
const android=location.hostname==='appassets.androidplatform.net';
const windows=location.hostname==='mizani.local';
const native=windows||android;
const host=window as Window & {
  MizaniAndroid?:{update:(version:string)=>void};
  __mizaniExitOnClose?:boolean;
  chrome?:{webview?:{postMessage:(message:string)=>void;addEventListener?:(name:'message',callback:(e:MessageEvent)=>void)=>void}};
  mizaniProgress?:(percent:number)=>void;
};
const download='<svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12m-5-5 5 5 5-5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/></svg>';
let toast=(message:string)=>{};
export function placeInstall(){
 if(native)return;
 const ua=navigator.userAgent;
 const platform=(navigator as Navigator & {userAgentData?:{platform?:string}}).userAgentData?.platform;
 if(/iPhone|iPad|iPod|Windows Phone/i.test(ua)||/^(iOS|iPadOS)$/i.test(platform||'')||
   (navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1))return;
 const apk=platform?/^Android$/i.test(platform):/\bAndroid\b/i.test(ua);
 const win=platform?/^Windows$/i.test(platform):/Windows NT/i.test(ua)||/^Win(32|64)$/i.test(navigator.platform);
 const slot=document.querySelector('.top-actions,.welcome-story');
 if(!slot||(!win&&!apk)||slot.querySelector('.install-app'))return;
 const file=apk?'Mizani.apk':'Mizani-Setup.exe';
 const link=document.createElement('a');
 link.className='install-app';
 link.href=site+'latest/download/'+file;
 link.rel='noreferrer';
 link.download=file;
 link.title=apk?'تثبيت ميزاني لأندرويد (APK)':'تحميل مثبّت ميزاني لويندوز';
 link.setAttribute('aria-label',link.title);
 link.innerHTML=download+'تثبيت';
 link.addEventListener('click',event=>{
   if(!navigator.onLine){event.preventDefault();toast('اتصل بالإنترنت لتحميل ميزاني');}
 });
 slot.append(link);
}
let exitOnClose=host.__mizaniExitOnClose===true;
function closeHint(){
 return exitOnClose?'ينتهي تشغيل ميزاني عند إغلاق النافذة.':'يبقى ميزاني بجانب الساعة. افتح الاختصار للعودة إلى نفس النافذة.';
}
function desktopSettings(){
 if(!windows||typeof host.__mizaniExitOnClose!=='boolean')return '';
 return '<div class="version-check close-mode"><div><label for="windowCloseMode">عند إغلاق النافذة</label>'+
  '<p id="closeModeHint" aria-live="polite">'+closeHint()+'</p></div>'+
  '<select id="windowCloseMode" aria-describedby="closeModeHint">'+
  '<option value="background"'+(!exitOnClose?' selected':'')+'>الاستمرار في الخلفية</option>'+
  '<option value="exit"'+(exitOnClose?' selected':'')+'>إغلاق ميزاني تمامًا</option></select></div>';
}
function watchCloseMode(){
 const bridge=host.chrome?.webview;
 if(!windows||!bridge||typeof host.__mizaniExitOnClose!=='boolean')return;
 bridge.addEventListener?.('message',({data})=>{
   if(data?.op!=='closeMode'||typeof data.exit!=='boolean')return;
   exitOnClose=data.exit;
   const input=document.querySelector<HTMLSelectElement>('#windowCloseMode');
   if(input)input.value=exitOnClose?'exit':'background';
   const hint=document.querySelector('#closeModeHint');
   if(hint)hint.textContent=closeHint();
   if(data.saved===false)toast('تعذّر حفظ اختيار الإغلاق');
 });
 document.addEventListener('change',event=>{
   const select=event.target;
   if(select instanceof HTMLSelectElement&&select.id==='windowCloseMode')
     bridge.postMessage(select.value==='exit'?'close:exit':'close:background');
 });
 bridge.postMessage('close:read');
}
export function updateSettings(){
 return desktopSettings()+'<div class="version-check"><span>ميزاني <bdi>'+release+'</bdi></span><button type="button" class="text-button" id="check-version">التحقق من التحديثات</button></div>';
}
function newer(v:string){
 if(!/^(0|[1-9]\d{0,4})(\.(0|[1-9]\d{0,4})){2}$/.test(v))return false;
 const next=v.split('.').map(Number),current=release.split('.').map(Number);
 for(let i=0;i<3;i++)if(next[i]!==current[i])return next[i]>current[i];
 return false;
}
export function initUpdates(notify:typeof toast,dirty:()=>boolean,flush:()=>Promise<void>){
 toast=notify;
 watchCloseMode();
 const rail=document.createElement('div');
 rail.id='update-rail';
 rail.dir='rtl';
 rail.hidden=true;
 rail.innerHTML='<button type="button" id="apply-update">'+download+'<span aria-live="polite"></span></button><button type="button" id="later-update" aria-label="تذكيري لاحقًا">×</button>';
 document.body.append(rail);
 const apply=rail.querySelector('button')!,label=apply.querySelector('span')!,later=rail.querySelectorAll('button')[1];
 let offered='',busy=false,checking=false,last=0,manual=false,dismissed='',reloading=false;
 let sw:ServiceWorkerRegistration|undefined;
 let reloadTimer=0;
 const build=document.documentElement.dataset.build;
 const status=(text:string)=>{
   label.textContent=text;
   later.hidden=busy;
   apply.disabled=busy;
   document.querySelector('#app')?.toggleAttribute('inert',busy);
   rail.setAttribute('aria-busy',String(busy));
 };
 function show(id:string,force=false){
   if(!id||busy||(!force&&dismissed===id))return;
   if(force)dismissed='';
   offered=id;
   rail.hidden=false;
   status(native?'تحديث '+id:'تحديث متاح');
   apply.title=native?'تحديث ميزاني إلى '+id:'اضغط لتطبيق التحديث الآن';
 }
 later.onclick=()=>{dismissed=offered;rail.hidden=true;};
 function fail(message:string){
   window.clearTimeout(reloadTimer);
   busy=false;
   status('إعادة المحاولة');
   toast(message);
 }
 function reload(){
   if(reloading)return;
   reloading=true;
   window.clearTimeout(reloadTimer);
   location.reload();
 }
 function describe(worker:ServiceWorker){
   return new Promise<string>(resolve=>{
     const channel=new MessageChannel();
     const timer=setTimeout(()=>{channel.port1.close();resolve('');},2500);
     channel.port1.onmessage=e=>{clearTimeout(timer);channel.port1.close();resolve(e.data?.build||'');};
     worker.postMessage('MIZANI_BUILD',[channel.port2]);
   });
 }
 async function inspect(force=false){
   const waiting=sw?.waiting;
   const worker=waiting||navigator.serviceWorker.controller;
   if(!worker)return;
   const id=await describe(worker);
   if(worker!==sw?.waiting&&worker!==navigator.serviceWorker.controller)return;
   if(!waiting&&sw?.installing)return;
   if(id===build){
     // A fresh online load may already have the new shell and an older controller.
     if(waiting)waiting.postMessage('MIZANI_APPLY');
     else if(!busy){rail.hidden=true;offered='';}
   }else if(id||waiting)show(id||'waiting',force);
 }
 function watch(worker:ServiceWorker|null){
   if(!worker)return;
   worker.addEventListener('statechange',()=>{
     if(worker.state==='installed'||worker.state==='activated')void inspect();
     if(worker.state==='redundant'&&busy&&!sw?.waiting)void inspect();
   });
 }
 async function register(){
   if(!('serviceWorker' in navigator))throw Error();
   const service=navigator.serviceWorker;
   service.addEventListener('controllerchange',()=>{
     if(busy&&!native)reload();
     else void inspect();
   });
   sw=await service.register('/sw.js',{updateViaCache:'none'});
   sw.addEventListener('updatefound',()=>watch(sw!.installing));
   watch(sw.installing);
   await inspect();
 }
 async function getLatest(){
   for(let attempt=0;attempt<2;attempt++){
     const abort=new AbortController();
     const timer=setTimeout(()=>abort.abort(),12000);
     try{
       const response=await fetch(api,{credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',signal:abort.signal,redirect:'error'});
       if(response.status===403||response.status===429)break;
       if(!response.ok)throw Error();
       return await response.json();
     }catch{if(attempt===0)await new Promise(r=>setTimeout(r,900));}
     finally{clearTimeout(timer);}
   }
   throw Error();
 }
 async function check(requested=false){
   if(busy)return;
   if(checking){manual||=requested;return;}
   if(!requested&&last!==0&&(document.hidden||Date.now()-last<15*60000))return;
   if(!navigator.onLine&&native){if(requested)toast('تحقق من اتصالك بالإنترنت');return;}
   manual=requested;checking=true;
   try{
     if(native){
       const info=await getLatest();
       const tag=info.tag_name;
       if(info.draft||info.prerelease||typeof tag!=='string'||!/^v\d+\.\d+\.\d+$/.test(tag))throw Error();
       const version=tag.slice(1),file=android?'Mizani.apk':'Mizani.exe';
       if(newer(version)){
         if(!info.assets?.some((x:{name:string;state:string;size:number;browser_download_url:string})=>
           x.name===file&&x.state==='uploaded'&&x.size>0&&x.browser_download_url===site+'download/'+tag+'/'+file))throw Error();
         show(version,manual);
       }else if(manual)toast('أنت تستخدم أحدث إصدار متاح');
     }else{
       if(!sw)await register();
       else if(!sw.waiting&&!sw.installing)await sw.update();
       if(!navigator.onLine&&!sw?.waiting)throw Error();
       await inspect(manual);
       if(manual&&!offered)toast(sw?.installing?'جارٍ تجهيز التحديث…':'أنت تستخدم أحدث إصدار متاح');
     }
     last=Date.now();
   }catch{
     last=Date.now()-12*60000;
     if(manual)toast('تعذّر التحقق من التحديثات. تحقق من اتصالك وحاول مجددًا.');
   }finally{checking=false;manual=false;}
 }
 if(native)host.mizaniProgress=(n:number)=>{
   if(!busy)return;
   if(n>=0)status(n>=100?'جارٍ التحقق…':'تحديث '+Math.floor(n)+'%');
   else if(n===-2)status('اسمح بالتثبيت');
   else if(n===-3)status('أكمل التثبيت');
   else if(n===-6)status('إعادة الاتصال…');
   else fail(({'-4':'لم يكتمل التثبيت. يمكنك المحاولة مجددًا.','-5':'يلزم السماح لميزاني بتثبيت التحديث.','-7':'تعذّر تنزيل التحديث. تحقق من اتصالك.','-8':'لا يمكن تحديث الملف في هذا المجلد. انقله إلى مجلد قابل للكتابة.','-9':'تعذّر التحقق من سلامة النسخة. لم يتغير التطبيق.'} as Record<string,string>)[n]||'تعذّر إكمال التحديث. حاول مجددًا.');
 };
 apply.onclick=async()=>{
   if(busy||!offered)return;
   if(dirty()||document.querySelector('#app form[data-edited],dialog[open] form[data-edited]')){
     toast('احفظ تعديلاتك أو ألغها قبل التحديث');return;
   }
   if(native&&!navigator.onLine){toast('اتصل بالإنترنت لتنزيل التحديث');return;}
   busy=true;status('جارٍ التحديث…');
   try{
     await flush();
     if(android)host.MizaniAndroid!.update(offered);
     else if(windows)host.chrome!.webview!.postMessage('update:'+offered);
     else{
       const waiting=sw?.waiting;
       if(!waiting){reload();return;}
       waiting.addEventListener('statechange',()=>{if(busy&&waiting.state==='activated')reload();});
       // Listen before signalling. Other tabs keep their unsaved work and can refresh separately.
       reloadTimer=window.setTimeout(()=>fail('تعذّر تفعيل التحديث. حاول مجددًا.'),20000);
       waiting.postMessage('MIZANI_APPLY');
     }
   }catch{fail('لم يكتمل التحديث. حاول مجددًا.');}
 };
 document.addEventListener('input',event=>{
   const form=(event.target as HTMLElement).closest('form');
   if(form&&form.id!=='preferences-form')form.dataset.edited='true';
 });
 document.addEventListener('click',event=>{
   if((event.target as HTMLElement).closest('#check-version'))void check(true);
 });
 window.addEventListener('online',()=>{last=0;void check();});
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)void check();});
 window.addEventListener('focus',()=>void check());
 setInterval(()=>void check(),15*60000);
 void check();
}
