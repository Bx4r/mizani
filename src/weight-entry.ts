import {approved,shift,today,type Data,type Weight} from './domain.ts';
import {button,dateLabel,esc,field,icon,n,note} from './ui.ts';
import {duplicate} from './weight-log.ts';

const step=(dir:number)=>button(dir<0?'−':'+','weight-step','step-key',`type="button" data-value="${dir/10}" aria-label="${dir<0?'إنقاص':'زيادة'} مئة جرام"`);
export function weightEntry(d:Data,date:string,w?:Weight){
 const zone=d.profile!.zone,now=today(zone);
 const time=new Intl.DateTimeFormat('en-GB',{timeZone:zone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date());
 const star=!w||d.days.find(day=>day.date===w.date)?.approved===w.id;
 return `<input type="hidden" name="id" value="${esc(w?.id??'')}">
 <div class="weigh-block full">
  <div class="weight-stepper">${step(-1)}${field('الوزن بالكيلوجرام','kg',w?.kg??'','number','min="25" max="400" step="0.1" inputmode="decimal" required autofocus aria-describedby="entry-context"')}${step(1)}</div>
  <div id="entry-context"></div>
 </div>
 <div class="entry-dates full">
  <div class="entry-presets">${icon('calendar')}وقت القياس
    ${[[now,'اليوم'],[shift(now,-1),'أمس']].map(([v,label])=>`<button type="button" data-set-date="${v}">${label}</button>`).join('')}
  </div>
  <div class="entry-fields">${field('التاريخ','date',w?.date??date,'date',`max="${now}" required`)}${field('الوقت','time',w?.time??time,'time','required')}</div>
 </div>
 <div class="entry-options full">
  <label class="check"><input type="checkbox" name="approved" ${star?'checked':''}>اعتماد هذه القراءة في الرسم والمتوسط</label>
  <div class="entry-hint" aria-live="polite"></div>
  <label class="check repeat-choice" hidden><input type="checkbox" name="repeat">تسجيل قياس آخر بنفس الوزن ووقت مختلف</label>
  <details ${w?.note?'open':''}><summary>ملاحظة اختيارية</summary>${note('الملاحظة','note',w?.note)}</details>
 </div>`;
}

export function connectEntry(form:HTMLFormElement,d:Data,w?:Weight){
 const weights=approved(d);
 const input=(name:string)=>form.elements.namedItem(name) as HTMLInputElement;
 const kg=input('kg'),date=input('date'),time=input('time'),repeat=input('repeat');
 const context=form.querySelector<HTMLElement>('#entry-context')!;
 const status=form.querySelector<HTMLElement>('.entry-hint')!;
 const submit=form.querySelector('button[type=submit]')!;
 let submitContent='';
 function update(){
  const last=weights.findLast(v=>v.date<=date.value&&v.id!==w?.id);
  const selected=last?.date===date.value&&input('approved').checked;
  const valid=kg.validity.valid&&Number.isFinite(kg.valueAsNumber);
  const changed=!w||w.kg!==kg.valueAsNumber||w.date!==date.value||w.time!==time.value;
  const other=valid&&changed&&duplicate(d.weights,{id:w?.id??'',kg:kg.valueAsNumber,date:date.value,time:time.value,note:''});
  const warning=other?other.time===time.value?'هذه القراءة مسجلة في الوقت نفسه.':'سبق تسجيل الوزن نفسه في هذا اليوم.':'';
  status.textContent=warning||(selected?'ستتغيّر نجمة الاعتماد وتبقى القراءة السابقة في السجل.':!input('approved').checked?'ستُحفظ في السجل فقط.':'');
  repeat.closest('label')!.hidden=!other||other.time===time.value;
  const editing=w?'حفظ التعديل':'تسجيل الوزن';
  const caption=valid?`${icon('check')} ${w?'حفظ':'تسجيل'} <bdi>${n(kg.valueAsNumber,2)}</bdi> كجم`:editing;
  // A blur/change fires between pointerdown and click. Preserve the hit target.
  if(caption!==submitContent){submitContent=caption;submit.innerHTML=caption;}
  for(const b of form.querySelectorAll<HTMLElement>('[data-set-date]'))b.setAttribute('aria-pressed',String(date.value===b.dataset.setDate));
  const key=last?.id??'';
  if(context.dataset.key!==key){
   context.dataset.key=key;
   context.innerHTML=last?`<span>آخر قراءة <bdi>${n(last.kg,2)}</bdi> كجم · ${dateLabel(last.date)}</span><button type="button" data-use="${last.kg}">استخدامها</button>`:'أدخل وزنك أو استخدم زري الزيادة والنقصان';
  }
 }
 form.addEventListener('input',e=>{
  if([kg,date,time].includes(e.target as HTMLInputElement))repeat.checked=false;
  form.querySelector('.form-error')!.textContent='';
  update();
 });
 form.addEventListener('change',update);
 form.addEventListener('click',e=>{
  const target=(e.target as Element).closest('button');
  if(target?.dataset.setDate){
   date.value=target.dataset.setDate;
   date.dispatchEvent(new Event('input',{bubbles:true}));
   date.dispatchEvent(new Event('change',{bubbles:true}));
  }
  if(target?.dataset.use){
   kg.value=target.dataset.use;kg.dispatchEvent(new Event('input',{bubbles:true}));kg.focus();kg.select();
  }
 });
 update();
}

