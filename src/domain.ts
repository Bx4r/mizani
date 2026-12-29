import {validatePreferences,type Preferences} from './preferences.ts';
export type Profile = {name:string;sex:'male'|'female'|null;dob:string|null;height:number|null;startWeight:number;goal:number;activity:number;rate:number;manualTdee:number|null;manualTarget:number|null;protein:number;water:number;steps:number;weeklyDays:number;zone:string;theme:'system'|'light'|'dark';dateFormat:'ar-SA'|'en-GB';reminders:boolean};
export type Features={weightGraph:boolean;forecast:boolean;calories:boolean;water:boolean;steps:boolean;protein:boolean;reports:boolean;calendar:boolean;reminders:boolean};
export const defaultFeatures=():Features=>({weightGraph:true,forecast:true,calories:false,water:false,steps:false,protein:false,reports:true,calendar:false,reminders:false});
export type Weight = {id:string;date:string;time:string;kg:number;note:string};
export type Food = {id:string;date:string;meal:string;name:string;kcal:number;quantity:number;unit:string;protein:number;carbs:number;fat:number;note:string};
export type Day = {date:string;approved:string|null;tdee:number;target:number;complete:boolean;water:number;steps:number;note:string};
export type Favorite = Omit<Food,'date'|'meal'>;
export type Recipe = {id:string;name:string;servings:number;ingredients:{name:string;kcal:number;protein:number;carbs:number;fat:number}[]};
export type Data = {schema:1;profile:Profile|null;weights:Weight[];foods:Food[];days:Day[];favorites:Favorite[];recipes:Recipe[];features?:Features;preferences?:Preferences};
export const emptyData = ():Data=>({schema:1,profile:null,weights:[],foods:[],days:[],favorites:[],recipes:[]});
export function today(zone='Asia/Riyadh', now=new Date()):string {return new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'}).format(now);}
export function shift(date:string,n:number):string {const d=new Date(date+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);}
export function age(dob:string,date:string):number {return +date.slice(0,4)-+dob.slice(0,4)-(date.slice(5)<dob.slice(5)?1:0);}
export function estimate(p:Profile,weight:number,date=today(p.zone)) {if(!p.dob||!p.height||!p.sex)return {bmr:0,tdee:0,target:0,deficit:0,weekly:0,warning:false,available:false};const years=age(p.dob,date);const bmr=10*weight+6.25*p.height-5*years+(p.sex==='male'?5:-161);const tdee=p.manualTdee??Math.round(bmr*p.activity);const floor=p.sex==='male'?1500:1200;const deficit=Math.min(p.rate*7700/7,tdee*.25,750);const target=p.manualTarget??Math.round(Math.max(floor,tdee-deficit));return {bmr:Math.round(bmr),tdee,target,deficit:tdee-target,weekly:(tdee-target)*7/7700,warning:target<floor||target<tdee*.65||years<18||p.goal/(p.height/100)**2<18.5,available:true};}
export function approved(d:Data):Weight[] {return d.days.flatMap(day=>{const w=d.weights.find(w=>w.id===day.approved&&w.date===day.date);return w?[w]:[];}).sort((a,b)=>a.date.localeCompare(b.date));}
export function currentWeight(d:Data,date=today(d.profile?.zone)):number|null {return approved(d).filter(w=>w.date<=date).at(-1)?.kg??d.profile?.startWeight??null;}
export function mean(values:number[]):number|null {return values.length?values.reduce((a,b)=>a+b,0)/values.length:null;}
export function weightMean(d:Data,end:string,span=7):number|null {const start=shift(end,1-span);return mean(approved(d).filter(w=>w.date>=start&&w.date<=end).map(w=>w.kg));}
export function ensureDay(d:Data,date:string):Day {let day=d.days.find(x=>x.date===date);if(!day){if(!d.profile)throw Error('أكمل ملفك أولًا');const e=estimate(d.profile,currentWeight(d,date)!,date);day={date,approved:null,tdee:e.tdee,target:e.target,complete:false,water:0,steps:0,note:''};d.days.push(day);}return day;}
export function dayStats(d:Data,date:string) {const day=d.days.find(x=>x.date===date);const e=d.profile?estimate(d.profile,currentWeight(d,date)!,date):{target:0,tdee:0};const foods=d.foods.filter(f=>f.date===date);const kcal=foods.reduce((s,f)=>s+f.kcal,0);const tdee=day?.tdee||e.tdee,target=day?.target||e.target;return {kcal,tdee,target,remaining:target-kcal,deficit:tdee-kcal,protein:foods.reduce((s,f)=>s+f.protein,0),carbs:foods.reduce((s,f)=>s+f.carbs,0),fat:foods.reduce((s,f)=>s+f.fat,0),complete:day?.complete??false};}
export function period(d:Data,end:string,span=7) {const start=shift(end,1-span);const days=d.days.filter(x=>x.date>=start&&x.date<=end&&x.complete);const stats=days.map(x=>dayStats(d,x.date));return {count:days.length,deficit:stats.reduce((s,x)=>s+x.deficit,0),average:mean(stats.map(x=>x.deficit)),calories:mean(stats.map(x=>x.kcal)),total:stats.reduce((s,x)=>s+x.kcal,0)};}
export function trend(d:Data,end:string) {const ws=approved(d).filter(w=>w.date>=shift(end,-27)&&w.date<=end);if(ws.length<12||ws[0].date>shift(end,-20))return null;const points=ws.map(w=>({x:(Date.parse(w.date)-Date.parse(ws[0].date))/86400000,y:w.kg}));const mx=mean(points.map(p=>p.x))!,my=mean(points.map(p=>p.y))!;const slope=points.reduce((s,p)=>s+(p.x-mx)*(p.y-my),0)/points.reduce((s,p)=>s+(p.x-mx)**2,0);return {weekly:slope*7,plateau:Math.abs(slope*7)<.1,days:slope<-.01&&d.profile&&currentWeight(d)!>d.profile.goal?Math.ceil((currentWeight(d)!-d.profile.goal)/-slope):null};}
const validDate=(s:unknown):s is string=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s+'T12:00Z').toISOString().slice(0,10)===s;
const num=(v:unknown,min=0,max=100000):v is number=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
const str=(v:unknown,max=500):v is string=>typeof v==='string'&&v.length<=max;
const id=(v:unknown):v is string=>typeof v==='string'&&/^[a-zA-Z0-9_-]{1,80}$/.test(v);
export function goalForecast(d:Data,end=today(d.profile?.zone)) {
 const p=d.profile,ws=approved(d).filter(w=>w.date<=end&&w.date>=shift(end,-55));
 const last=ws.at(-1),direction=p&&p.goal>p.startWeight?1:-1;
 const base={weekly:null as number|null,days:null as number|null,arrival:null as string|null,count:ws.length,asOf:last?.date??null};
 if(!p)return {...base,status:'insufficient' as const};
 const current=currentWeight(d,end)!;
 if((p.goal-current)*direction<=0)return {...base,status:'reached' as const,days:0};
 if(ws.length<3||(Date.parse(last!.date)-Date.parse(ws[0].date))/86400000<7)return {...base,status:'insufficient' as const};
 // Fit approved observations to their actual dates, without filling unrecorded days with zero.
 const origin=Date.parse(ws[0].date),points=ws.map(w=>({x:(Date.parse(w.date)-origin)/86400000,y:w.kg}));
 const mx=mean(points.map(p=>p.x))!,my=mean(points.map(p=>p.y))!;
 const slope=points.reduce((s,p)=>s+(p.x-mx)*(p.y-my),0)/points.reduce((s,p)=>s+(p.x-mx)**2,0);
 const weekly=slope*7,result={...base,weekly};
 if(last!.date<shift(end,-14))return {...result,status:'stale' as const};
 if(Math.abs(weekly)<.05)return {...result,status:'stable' as const};
 if(slope*direction<=0)return {...result,status:'away' as const};
 const days=Math.ceil(Math.abs(p.goal-current)/Math.abs(slope));
 if(days>3650)return {...result,status:'distant' as const};
 return {...result,status:'projected' as const,days,arrival:shift(last!.date,days)};
}
export function validateData(input:unknown):Data {
 if(!input||typeof input!=='object')throw Error('نسخة احتياطية غير صالحة');const d=input as Data;
 if(d.schema!==1)throw Error('إصدار النسخة غير مدعوم');
 if(d.preferences!==undefined)validatePreferences(d.preferences);
 if(d.features!==undefined){if(!d.features||typeof d.features!=='object'||Object.keys(defaultFeatures()).some(key=>typeof d.features![key as keyof Features]!=='boolean')||(d.features.protein&&!d.features.calories))throw Error('خيارات تخصيص غير صالحة');}
 for(const key of ['weights','foods','days','favorites','recipes'] as const){if(!Array.isArray(d[key])||d[key].length>30000)throw Error('قائمة بيانات غير صالحة');const keys=d[key].map(x=>'id'in x?x.id:x.date);if(new Set(keys).size!==keys.length)throw Error('معرّفات مكررة');}
 const p=d.profile;if(p!==null){if(!p||!str(p.name,80)||!(p.sex===null||['male','female'].includes(p.sex))||!(p.dob===null||validDate(p.dob))||!(p.height===null||num(p.height,100,250))||!num(p.startWeight,25,400)||!num(p.goal,25,400)||!num(p.activity,1.2,1.9)||!num(p.rate,0,1)||!num(p.protein,0,500)||!num(p.water,0,10000)||!num(p.steps,0,100000)||!num(p.weeklyDays,1,7)||!str(p.zone,100)||!p.zone||!['system','light','dark'].includes(p.theme)||!['ar-SA','en-GB'].includes(p.dateFormat)||typeof p.reminders!=='boolean'||!(p.manualTdee===null||num(p.manualTdee,500,10000))||!(p.manualTarget===null||num(p.manualTarget,500,10000)))throw Error('بيانات الملف الشخصي غير صالحة');try{today(p.zone);}catch{throw Error('منطقة زمنية غير صالحة');}if(p.dob&&(age(p.dob,today(p.zone))<18||age(p.dob,today(p.zone))>120))throw Error('الحاسبة مخصصة للبالغين من 18 سنة');}
 for(const w of d.weights)if(!id(w.id)||!validDate(w.date)||w.date>today(p?.zone)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(w.time)||!num(w.kg,25,400)||!str(w.note))throw Error('قراءة وزن غير صالحة');
 const foodValid=(f:Favorite)=>id(f.id)&&str(f.name,120)&&f.name.trim().length>0&&num(f.kcal,0,15000)&&num(f.quantity,.01,100000)&&['جرام','حبة','مل','حصة'].includes(f.unit)&&num(f.protein,0,2000)&&num(f.carbs,0,3000)&&num(f.fat,0,2000)&&str(f.note);
 for(const f of d.foods)if(!foodValid(f)||!validDate(f.date)||f.date>today(p?.zone)||!['إفطار','غداء','عشاء','سناك'].includes(f.meal))throw Error('عنصر طعام غير صالح');
 for(const f of d.favorites)if(!foodValid(f))throw Error('طعام مفضل غير صالح');
 for(const day of d.days)if(!validDate(day.date)||day.date>today(p?.zone)||!num(day.tdee,0,10000)||!num(day.target,0,10000)||typeof day.complete!=='boolean'||!num(day.water,0,20000)||!num(day.steps,0,100000)||!str(day.note)||!(day.approved===null||d.weights.some(w=>w.id===day.approved&&w.date===day.date)))throw Error('سجل يوم غير صالح');
 if(d.weights.some(w=>!d.days.some(x=>x.date===w.date))||d.foods.some(f=>!d.days.some(x=>x.date===f.date)))throw Error('سجل يوم مفقود');
 for(const r of d.recipes)if(!id(r.id)||!str(r.name,120)||!r.name.trim()||!num(r.servings,.1,1000)||!Array.isArray(r.ingredients)||!r.ingredients.length||r.ingredients.length>100||r.ingredients.some(i=>!str(i.name,120)||!i.name.trim()||!num(i.kcal,0,15000)||!num(i.protein,0,2000)||!num(i.carbs,0,3000)||!num(i.fat,0,2000)))throw Error('وصفة غير صالحة');
 if(!p&&(d.weights.length||d.foods.length||d.days.length))throw Error('ملف شخصي مفقود');
 return structuredClone(d);
}
export type Conflict={collection:string;key:string;local:unknown;remote:unknown};
const same=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
export function merge(base:Data,local:Data,remote:Data,choices:Record<string,'local'|'remote'>={}) {const conflicts:Conflict[]=[];const out=emptyData();function pick(collection:string,key:string,b:unknown,l:unknown,r:unknown){if(same(l,r)||same(r,b))return l;if(same(l,b))return r;const choice=choices[collection+':'+key];if(!choice)conflicts.push({collection,key,local:l,remote:r});return choice==='remote'?r:l;}
 out.profile=pick('profile','profile',base.profile,local.profile,remote.profile) as Profile|null;
 out.features=pick('features','features',base.features,local.features,remote.features) as Features|undefined;
 out.preferences=pick('preferences','preferences',base.preferences,local.preferences,remote.preferences) as Preferences|undefined;
 for(const c of ['weights','foods','days','favorites','recipes'] as const){const key=(x:any)=>c==='days'?x.date:x.id;const bm=new Map(base[c].map(x=>[key(x),x] as const)),lm=new Map(local[c].map(x=>[key(x),x] as const)),rm=new Map(remote[c].map(x=>[key(x),x] as const));(out[c] as unknown[])=Array.from(new Set([...bm.keys(),...lm.keys(),...rm.keys()])).map(k=>pick(c,k,bm.get(k),lm.get(k),rm.get(k))).filter(x=>x!==undefined);}
 // Concurrent delete/approval edits must not leave dangling references.
 for(const day of out.days)if(day.approved&&!out.weights.some(w=>w.id===day.approved&&w.date===day.date))day.approved=null;
 return {data:out,conflicts};
}
export function csv(rows:unknown[][]):string {return '\uFEFF'+rows.map(row=>row.map(v=>'"'+String(v??'').replace(/^[=+@\-\t\r]/,"'$&").replaceAll('"','""')+'"').join(',')).join('\r\n');}

export function weightProgress(d:Data,end:string){
 const readings=approved(d).filter(w=>w.date<=end);
 const first=readings[0],last=readings.at(-1),goal=d.profile?.goal;
 const empty={first,last,current:null,marks:[],remaining:null} as const;
 if(goal===undefined||!Number.isFinite(goal)||goal<25||goal>400)return {...empty,status:'invalid' as const};
 if(!first||!last)return {...empty,status:'empty' as const};
 const span=goal-first.kg;
 if(!span)return {...empty,status:'same' as const};
 const direction=Math.sign(span);
 const remaining=Math.max(0,(goal-last.kg)*direction);
 const fraction=(last.kg-first.kg)/span;
 // Compare against the actual thresholds, not the displayed percentage.
 const marks=[25,50,75,100].map(percent=>{
  const kg=percent===100?goal:Number((first.kg+span*percent/100).toFixed(10));
  const left=Math.max(0,(kg-last.kg)*direction);
  return {percent,kg,left};
 });
 const current=remaining===0?100:Math.max(0,Math.min(99.9,Math.floor(fraction*1000+1e-9)/10));
 return {first,last,current,marks,remaining,status:'ready' as const};
}
