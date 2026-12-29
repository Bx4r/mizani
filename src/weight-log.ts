import {currentWeight,ensureDay,estimate,today,type Data,type Weight} from './domain.ts';

export type LogAction =
 | {kind:'add'|'edit';reading:Weight;star:boolean;repeat:boolean}
 | {kind:'star';reading:Weight}
 | {kind:'delete';reading:Weight};

export function duplicate(weights:Weight[],w:Weight){
 const same=weights.filter(v=>v.id!==w.id&&v.date===w.date&&v.kg===w.kg);
 return same.find(v=>v.time===w.time)??same[0];
}

// Keep just the touched records in memory. Never restore an entire backup over newer edits.
function snapshot(d:Data,dates:string[]){
 return {
  weights:structuredClone(d.weights.filter(w=>dates.includes(w.date))),
  days:structuredClone(d.days.filter(day=>dates.includes(day.date)))
 };
}
const same=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
const conflict='تغيّر السجل منذ فتح القراءة. راجع البيانات ثم أعد المحاولة.';
export type UndoLog=ReturnType<typeof changeLog>;

export function changeLog(d:Data,opened:Data,action:LogAction){
 const w=action.reading;
 const old=opened.weights.find(v=>v.id===w.id);
 if(!d.profile||!same(opened.profile,d.profile)||Boolean(old)!==(action.kind!=='add'))throw Error(conflict);
 const dates=[...new Set([old?.date??w.date,w.date])];
 const before=snapshot(d,dates),index=d.weights.findIndex(v=>v.id===w.id);
 if(!same(before,snapshot(opened,dates))||Boolean(old)!==(index>=0))throw Error(conflict);
 const prior=old&&d.days.find(day=>day.date===old.date);
 if(old&&!prior)throw Error(conflict);
 if(action.kind==='star'){
  if(prior!.approved===w.id)throw Error('هذه هي القراءة المعتمدة بالفعل.');
  prior!.approved=w.id;
 }else if(action.kind==='delete'){
  if(prior!.approved===w.id)prior!.approved=null;
  d.weights.splice(index,1);
 }else{
  if(!Number.isFinite(w.kg)||w.kg<25||w.kg>400||!/^\d{4}-\d{2}-\d{2}$/.test(w.date)||
     !Number.isFinite(Date.parse(w.date))||new Date(w.date).toISOString().slice(0,10)!==w.date||
     w.date>today(d.profile.zone)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(w.time))throw Error('تحقق من الوزن والتاريخ والوقت.');
  const other=old&&old.kg===w.kg&&old.date===w.date&&old.time===w.time?undefined:duplicate(before.weights,w);
  if(other&&(other.time===w.time||!action.repeat))throw Error(other.time===w.time?
   'الوزن محفوظ في هذا الوقت. عدّل القراءة الموجودة أو اختر وقتًا مختلفًا.':'تأكّد من رغبتك في تسجيل الوزن نفسه مرة أخرى.');
  if(old&&same(old,w)&&(prior!.approved===w.id)===action.star)throw Error('لم تتغيّر القراءة.');
  if(prior?.approved===w.id)prior.approved=null;
  const day=ensureDay(d,w.date);
  if(old)d.weights[index]={...old,...w};else d.weights.push(w);
  if(action.star)day.approved=w.id;
 }
 const day=d.days.find(x=>x.date===today(d.profile!.zone));
 if(day&&!day.complete&&dates.includes(day.date)){
  const totals=estimate(d.profile,currentWeight(d)!);
  day.tdee=totals.tdee;day.target=totals.target;
 }
 return {kind:action.kind,id:w.id,dates,index,before,after:snapshot(d,dates),profile:structuredClone(d.profile)};
}

export function undoLog(d:Data,undo:UndoLog){
 const {dates,before,after,id,index}=undo;
 const pos=d.weights.findIndex(w=>w.id===id);
 if(!same(d.profile,undo.profile)||!same(snapshot(d,dates),after)||(pos<0)!==(undo.kind==='delete'))
  throw Error('تغيّرت بيانات القراءة بعد حفظها. أبقينا التغييرات الأحدث.');
 const old=before.weights.find(w=>w.id===id);
 if(!old)d.weights.splice(pos,1);
 else if(pos<0)d.weights.splice(index,0,old);
 else d.weights[pos]=old;
 for(const date of dates){
  const original=before.days.find(day=>day.date===date);
  const i=d.days.findIndex(day=>day.date===date);
  if(original)d.days[i]=original;
  else if(i>=0&&!d.foods.some(f=>f.date===date))d.days.splice(i,1);
 }
}

