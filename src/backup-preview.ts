import {emptyData,merge,type Data,type Weight} from './domain.ts';
import {dateLabel,esc,icon,select} from './ui.ts';

const groups:Record<string,string>={weights:'قياسات الوزن',days:'السجل اليومي',profile:'الملف الشخصي',preferences:'التخصيص',features:'الميزات',foods:'الطعام',favorites:'المفضلة',recipes:'الوصفات'};
const signature=(w:Weight)=>[w.date,w.time,w.kg].join('|');

export function inspectBackup(local:Data,file:Data){
 // Run the existing merge on a copy. It may normalize an approved reference.
 const {conflicts}=merge(emptyData(),structuredClone(local),file);
 const conflictIds=new Set(conflicts.filter(c=>c.collection==='weights').map(c=>c.key));
 const categories=[...new Set(conflicts.map(c=>groups[c.collection]))];
 const ids=new Set(local.weights.map(w=>w.id)),seen=new Set(local.weights.map(signature));
 let identical=0,added=0,similar=0,first='',last='';
 for(const w of file.weights){
  if(!first||w.date<first)first=w.date;
  if(w.date>last)last=w.date;
  if(ids.has(w.id)){
   if(!conflictIds.has(w.id))identical++;
  }else{
   added++;
   if(seen.has(signature(w)))similar++;
  }
  seen.add(signature(w));
 }
 return {first,last,identical,added,similar,changed:conflictIds.size,conflicts:conflicts.length,categories};
}
type Report=ReturnType<typeof inspectBackup>;

export function previewFields(name:string,data:Data,r:Report){
 const period=!r.first?'لا توجد قياسات وزن':r.first===r.last?dateLabel(r.first):dateLabel(r.first)+' إلى '+dateLabel(r.last);
 const metric=(label:string,count:number)=>`<div><dt>${label}</dt><dd>${count}</dd></div>`;
 return `<div class="backup-preview full">
  <div class="backup-file">${icon('shield')}<bdi class="private-value">${esc(name)}</bdi></div>
  <div class="backup-summary private-value">
   <div><b>${data.weights.length}</b> قياسات الوزن في الملف</div>
   <div class="backup-range">${period}</div>
   <dl>${metric('جديدة',r.added)}${metric('مطابقة',r.identical)}${metric('متعارضة',r.changed)}</dl>
  </div>
  <details><summary>بقية محتويات النسخة</summary>
   <p class="private-value">أيام السجل ${data.days.length} · عناصر الطعام ${data.foods.length} · المفضلة ${data.favorites.length} · الوصفات ${data.recipes.length}</p>
   <p>${data.profile?'تتضمن ملفًا شخصيًا.':'لا يوجد ملف شخصي.'} ${data.features===undefined||data.preferences===undefined?'بعض خيارات العرض غير مضمّنة. قد تحتاج إلى ضبطها عند الاستبدال.':''}</p>
  </details>
  ${select('طريقة الاستعادة','mode',[['merge','دمج مع بيانات الجهاز'],['replace','استبدال بيانات الجهاز بالكامل']],'merge')}
  <div class="backup-impact" role="status" aria-live="polite"></div>
  <p class="backup-local">المعاينة محلية. لن يتغيّر شيء قبل التأكيد.</p>
 </div>`;
}

export function updatePreview(form:HTMLFormElement,local:Data,file:Data,r:Report){
 const replace=form.querySelector<HTMLSelectElement>('[name=mode]')!.value==='replace';
 const info=form.querySelector<HTMLElement>('.backup-impact')!;
 const submit=form.querySelector<HTMLButtonElement>('[type=submit]')!;
 submit.disabled=!replace&&r.conflicts>0;
 submit.textContent=replace?'تأكيد الاستبدال':'تأكيد الدمج';
 info.classList.toggle('attention',replace||submit.disabled||r.similar>0);
 if(replace){
  info.innerHTML=`<strong>سيحلّ الملف محل بيانات الجهاز</strong>
   <p class="private-value">قياسات الوزن الآن ${local.weights.length}، وبعد الاستبدال ${file.weights.length}.</p>
   <p>ستفقد السجلات والإعدادات غير الموجودة في الملف، بما فيها بيانات الميزات المخفية. احتفظ بنسخة من بياناتك أولًا.</p>`;
  return;
 }
 const outcome=r.conflicts?
  `<strong>الدمج غير متاح</strong><p>تعارضات البيانات <bdi>${r.conflicts}</bdi> في ${r.categories.join('، ')}. لن يُطبّق دمج جزئي.</p>`:
  `<strong>ستبقى بيانات الجهاز</strong><p class="private-value">قياسات الوزن بعد الدمج ${local.weights.length+r.added}. لا تُضاف القياسات المطابقة مرّة أخرى.</p>`;
 info.innerHTML=outcome+(r.similar?`<p>من القياسات الجديدة ${r.similar} لها نفس التاريخ والوقت والوزن بمعرّف مختلف. تُحسب منفصلة عند الدمج.</p>`:'');
}
