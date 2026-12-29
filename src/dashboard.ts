import {landscape} from './landscape.ts';
import {weightProgress,approved,currentWeight,dayStats,shift,weightMean,type Data,type Food} from './domain.ts';
import {forecastPanel} from './features.ts';
import {actionOptions,preferences,visibleActions,visibleCards,type HomeCard} from './preferences.ts';
import {button,card,dateLabel,empty,esc,icon,n} from './ui.ts';

export function quickButtons(d:Data){const p=preferences(d),f=d.features!;return visibleActions(p,f).map(key=>{
 const option=actionOptions.find(x=>x[0]===key)!,action={weight:'weight-add',food:'food-add',water:'water',note:'note-add',backup:'export'}[key];
 return button(icon(option[2])+`<span>${key==='water'?`+ ${p.waterStep} مل ماء`:option[1]}</span>`,action,'quick-action');
}).join('');}
// Berry's layered primary card, with an illustrated route tied to approved readings.
type Progress=ReturnType<typeof weightProgress>;
const kg=(value:number)=>`<bdi dir="ltr">${n(value,4)}</bdi> كجم`;
function progressHint(m:Progress){
 if(m.status==='invalid')return 'حدّد وزنًا مستهدفًا صالحًا في الأهداف.';
 if(m.status==='empty')return 'سجّل وزنك واعتمد القراءة بالنجمة لعرض التقدّم.';
 if(m.status==='same')return 'الهدف يساوي أول قراءة معتمدة. لا توجد مسافة لحساب التقدّم.';
 return m.remaining===0?'بلغت الهدف حسب آخر قراءة معتمدة.':`المتبقي للهدف <b>${kg(m.remaining)}</b>`;
}
function goal(d:Data,m:Progress,showLink:boolean){
 const last=m.last;
 return `<section class="goal-card summit" aria-label="الوزن والهدف">
   <div class="summit-art">${landscape('home',m.current??undefined)}</div>
   <div class="summit-info">
    <div class="summit-label">${icon('weight')} آخر وزن معتمد</div>
    <div class="current-weight private-value">${last?`<bdi dir="ltr">${n(last.kg,2)}</bdi><small>كجم</small>`:'—'}</div>
    <p class="weight-asof">${last?dateLabel(last.date):'لا توجد قراءة معتمدة'}</p>
   </div>
   <div class="summit-bottom">
    <div class="journey-head"><span>${icon('target')} هدفك <b class="private-value">${m.status==='invalid'?'غير محدد':kg(d.profile!.goal)}</b></span>
     ${m.current===null?'':`<strong class="private-value"><bdi>${n(m.current,1)}%</bdi></strong>`}</div>
    ${m.current===null?'':`<div class="journey-track" role="progressbar" aria-label="تقدمك من أول قياس معتمد" aria-valuenow="${m.current}" aria-valuemin="0" aria-valuemax="100"><i style="width:${m.current}%"></i></div>`}
    <div class="goal-remaining"><span class="private-value">${progressHint(m)}</span>
     ${showLink?button('محطات رحلتك '+icon('down'),'show-milestones','milestone-jump','type="button" aria-controls="journey-milestones"'):''}</div>
   </div>
 </section>`;
}

function stats(d:Data,date:string){
 const w=currentWeight(d,date)!,avg=weightMean(d,date),prev=weightMean(d,shift(date,-7));
 const readings=approved(d).filter(x=>x.date<=date);
 const delta=w-d.profile!.startWeight;
 const weeklyChange=avg!==null&&prev!==null?avg-prev:null;
 return `<div class="stats-grid weight-stats private-value">
   ${card('التغيّر منذ البداية','<bdi dir="ltr">'+(delta>0?'+':'')+n(delta,1)+'</bdi> <small>كجم</small>',`البداية ${n(d.profile!.startWeight,1)} كجم`,'change')}
   ${card('متوسط آخر 7 أيام',n(avg,1)+' <small>كجم</small>',weeklyChange===null?'من الأيام المسجّلة فقط':`<bdi dir="ltr">${n(weeklyChange,2)}</bdi> كجم عن الأسبوع السابق`,'mean')}
   ${card('أيام التسجيل',String(readings.length)+' <small>يوم</small>',readings.length?'منذ '+dateLabel(readings[0].date):'تبدأ مع أول قراءة معتمدة','count')}
 </div>`;
}

function weekly(d:Data,date:string){const ws=approved(d).filter(x=>x.date>=shift(date,-6)&&x.date<=date),avg=weightMean(d,date),previous=weightMean(d,shift(date,-7));return `<section class="panel weekly-panel"><div class="panel-heading"><div><span class="eyebrow">من سجلاتك</span><h2>أسبوعك في نظرة</h2></div>${icon('calendar')}</div><div class="week-days">${Array.from({length:7},(_,i)=>{const day=shift(date,i-6),w=ws.find(x=>x.date===day);return `<div class="week-day ${w?'recorded':''}" title="${esc(day)}" aria-label="${esc(day)}: ${w?'قراءة معتمدة':'دون قراءة'}"><small>${new Intl.DateTimeFormat('ar',{weekday:'short',timeZone:'UTC'}).format(new Date(day+'T12:00Z'))}</small><span>${w?'✓':'·'}</span></div>`;}).join('')}</div><div class="weekly-summary"><strong>${ws.length}<small> أيام مسجلة من 7</small></strong><span>${avg!==null?`المتوسط <b class="private-value">${n(avg,1)}</b> كجم`:'سجّل أول وزن لهذا الأسبوع'}</span></div><p class="body-copy">${avg!==null&&previous!==null?`تغير متوسطك <strong class="private-value">${n(avg-previous,2)} كجم</strong> مقارنة بالأسبوع السابق.`:'تظهر مقارنة المتوسطات عندما تتوفر قراءات في الأسبوعين.'}</p><p class="hint">الأيام غير المسجلة تُستبعد من المتوسط.</p></section>`;}
function milestoneCard(m:Progress){
 const next=m.marks.find(mark=>mark.left>0);
 const message=next?`باقي ${kg(next.left)} حتى محطة <bdi>${next.percent}%</bdi>`:progressHint(m);
 return `<section id="journey-milestones" class="panel milestone-panel" tabindex="-1" aria-labelledby="milestone-heading">
  <div class="panel-heading"><h2 id="milestone-heading">${icon('target')} محطات رحلتك</h2>
   ${m.status==='empty'?button('تسجيل وزن','weight-add','text-button'):'<a href="#goals" class="text-button">تعديل الهدف</a>'}</div>
  <div class="milestone-content">
   <p class="milestone-note">${message}</p>
   ${m.status!=='ready'?'':`<div class="milestone-track" role="list" aria-label="محطات الوزن">
    ${m.marks.map(mark=>`<div role="listitem" class="milestone ${!mark.left?'achieved':mark===next?'next':''}" ${mark===next?'aria-current="step"':''}>
     <span><bdi>${mark.percent}%</bdi></span>
     <strong>${kg(mark.kg)}</strong>
     <small>${!mark.left?'✓ تحققت':mark===next?'التالية':mark.percent===100?'الهدف':'لاحقًا'}</small>
    </div>`).join('')}
   </div>
   <div class="milestone-source"><span>أول قياس معتمد <b>${kg(m.first.kg)}</b> · ${dateLabel(m.first.date)}</span>
   <span>آخر قياس معتمد <b>${kg(m.last.kg)}</b> · ${dateLabel(m.last.date)}</span></div>`}
  </div>
 </section>`;
}
function habits(d:Data,date:string){const f=d.features!,p=d.profile!,s=dayStats(d,date),day=d.days.find(x=>x.date===date);return `<section class="panel" data-section="habits"><div class="panel-heading"><div><span class="eyebrow">أشياء اخترتها أنت</span><h2>متابعتك اليومية</h2></div><a href="#goals" class="text-button">تعديل الأهداف</a></div>${f.water?`<div class="habit"><span class="habit-icon">${icon('drop')}</span><div><strong>شرب الماء</strong><small>${n(day?.water??0)} ${p.water?'/ '+n(p.water):''} مل</small></div>${button('+ '+preferences(d).waterStep,'water','button secondary small','aria-label="إضافة ماء"')}</div>`:''}${f.protein?`<div class="habit"><span class="habit-icon">${icon('food')}</span><div><strong>البروتين</strong><small>${n(s.protein)} ${p.protein?'/ '+n(p.protein):''} جرام</small></div></div>`:''}${f.steps?`<div class="habit"><span class="habit-icon">${icon('target')}</span><div><strong>خطوات المشي</strong><small>${n(day?.steps??0)} ${p.steps?'/ '+n(p.steps):''} خطوة</small></div>${button('تعديل','day-edit','text-button')}</div>`:''}</section>`;}
export function personalDashboard(d:Data,date:string,calories:()=>string,foods:(items:Food[])=>string,graph:()=>string){
 const p=preferences(d),f=d.features!,cards=visibleCards(p,f),day=d.days.find(x=>x.date===date);
 const progress=cards.includes('goal')||cards.includes('milestones')?weightProgress(d,date):null;
 const renderers:Record<HomeCard,()=>string>={
 goal:()=>goal(d,progress!,cards.includes('milestones')),stats:()=>stats(d,date),graph,
 forecast:()=>forecastPanel(d,date),weekly:()=>weekly(d,date),milestones:()=>milestoneCard(progress!),calories,habits:()=>habits(d,date),food:()=>`<section class="panel"><div class="panel-heading"><h2>طعام اليوم</h2><a href="#food" class="text-button">فتح الدفتر</a></div>${foods(d.foods.filter(x=>x.date===date).slice(-3))}</section>`
 };
 const shortcuts=quickButtons(d);
 return `<div class="home-tools">${shortcuts?`<div class="quick-actions" aria-label="اختصاراتك">${shortcuts}</div>`:'<span></span>'}<a href="#customize" class="customize-link">${icon('tune')} تخصيص الرئيسية</a></div><div class="personal-dashboard">${cards.map(key=>`<div class="home-card home-card-${key}" data-home-card="${key}">${renderers[key]()}</div>`).join('')}</div>${p.motivation?'<p class="daily-message"><span>✦</span> ركّز على اتجاه الأسابيع، وخلّ كل قراءة تضيف للصورة.</p>':''}${!cards.length?empty('مساحة على اختيارك','أضف البطاقات التي تهمك من التخصيص.','<a class="button" href="#customize">ترتيب الرئيسية</a>'):''}${day?.note?`<section class="panel daily-note"><div class="panel-heading"><h2>ملاحظة اليوم</h2>${button('تعديل','note-add','text-button')}</div><p>${esc(day.note)}</p></section>`:''}${f.reminders&&!day?.approved?'<div class="gentle-note">تذكير: سجّل وزنك اليوم في الوقت المعتاد.</div>':''}`;
}
