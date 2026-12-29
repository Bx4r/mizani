import {moveItem} from './preferences.ts';
import {icon} from './ui.ts';

const options={
 latest:['آخر قياس معتمد','weight'],
 first:['أول قياس معتمد','calendar'],
 change:['التغيّر حتى آخر قياس','change'],
 count:['عدد القياسات','chart']
} as const;
export type Metric=keyof typeof options;
const defaults=Object.keys(options) as Metric[];
const storageKey='mizani.period-cards.v1';

// A list of visible keys is a display preference. No readings or backup fields.
export function summaryLayout():Metric[]{
 try{
  const keys:unknown=JSON.parse(localStorage.getItem(storageKey)??'null');
  if(Array.isArray(keys)&&keys.length<=defaults.length&&new Set(keys).size===keys.length&&
     keys.every(key=>typeof key==='string'&&Object.hasOwn(options,key)))return keys;
 }catch{}
 return [...defaults];
}

export function summaryEditor(){
 return `<div class="summary-editor">
  <p>اختر بطاقات ملخص الفترة في الوزن والإحصائيات. تُحفظ اختياراتك على هذا الجهاز فقط.</p>
  <div class="layout-list"></div>
  <p class="trend-sr" role="status" aria-live="polite"></p>
  <p class="layout-error" role="alert"></p>
  <div class="layout-actions">
   <button type="button" data-layout="reset">استعادة الافتراضي</button>
   <button type="button" data-layout="save" class="button">حفظ الترتيب</button>
  </div>
 </div>`;
}

export function connectSummaryEditor(modal:HTMLDialogElement,applied:()=>void){
 const editor=modal.querySelector<HTMLElement>('.summary-editor')!;
 const list=editor.querySelector<HTMLElement>('.layout-list')!;
 const status=editor.querySelector<HTMLElement>('[role=status]')!;
 const error=editor.querySelector<HTMLElement>('[role=alert]')!;
 let visible=summaryLayout();
 function row(key:Metric,index:number){
  const [label,symbol]=options[key],shown=index>=0;
  const control=(action:string,title:string,content:string,disabled=false)=>
   `<button type="button" data-layout="${action}" aria-label="${title} ${label}" title="${title}" ${disabled?'disabled':''}>${content}</button>`;
  return `<li data-metric="${key}"><span class="layout-symbol">${icon(symbol)}</span>
   <span class="layout-name">${label}</span>
   ${shown?control('up','رفع','↑',index===0)+control('down','خفض','↓',index===visible.length-1):''}
   ${shown?control('hide','إخفاء',icon('eye-off')+'<span>إخفاء</span>'):control('show','إظهار',icon('eye')+'<span>إظهار</span>')}
  </li>`;
 }
 function draw(){
  const hidden=defaults.filter(key=>!visible.includes(key));
  list.innerHTML=`<h3>البطاقات الظاهرة <b>${visible.length} من ${defaults.length}</b></h3>
   ${visible.length?`<ol>${visible.map(row).join('')}</ol>`:'<p>أظهر بطاقة من القائمة أدناه أو استعد الترتيب الافتراضي.</p>'}
   ${hidden.length?`<h3>بطاقات مخفية</h3><ul>${hidden.map(k=>row(k,-1)).join('')}</ul>`:''}`;
 }
 editor.onclick=e=>{
  const button=(e.target as Element).closest<HTMLButtonElement>('[data-layout]');
  if(!button||button.disabled)return;
  const action=button.dataset.layout;
  error.textContent='';
  if(action==='save'){
   try{
    if(visible.join()===defaults.join())localStorage.removeItem(storageKey);
    else localStorage.setItem(storageKey,JSON.stringify(visible));
   }catch{
    error.textContent='تعذّر حفظ ترتيب البطاقات على الجهاز. تحقّق من أذونات التخزين.';
    return;
   }
   modal.close();
   applied();
   return;
  }
  if(action==='reset'){
   visible=[...defaults];
   draw();
   status.textContent='عاد الترتيب الافتراضي. اضغط حفظ الترتيب لتطبيقه.';
   return;
  }
  const key=button.closest<HTMLElement>('[data-metric]')!.dataset.metric as Metric;
  const label=options[key][0];
  if(action==='hide')visible=visible.filter(v=>v!==key);
  else if(action==='show')visible.push(key);
  else visible=moveItem(visible,key,action==='up'?-1:1);
  draw();
  const item=list.querySelector<HTMLElement>('[data-metric="'+key+'"]')!;
  const target=action==='hide'?'show':action==='show'?'hide':action;
  const focus=item.querySelector<HTMLButtonElement>('[data-layout="'+target+'"]:enabled')??item.querySelector<HTMLButtonElement>('button:enabled')!;
  focus.focus();
  status.textContent=action==='hide'?'أُخفيت بطاقة '+label:label+' في الموضع '+(visible.indexOf(key)+1)+' من '+visible.length;
 };
 draw();
}

