import {landscape} from './landscape.ts';
import {weightProgress as milestones,approved,currentWeight,dayStats,goalForecast,shift,weightMean,type Data,type Food} from './domain.ts';
import {forecastPanel} from './features.ts';
import {actionOptions,preferences,visibleActions,visibleCards,type HomeCard} from './preferences.ts';
import {button,card,dateLabel,empty,esc,icon,n,weightChart} from './ui.ts';

export function quickButtons(d:Data){const p=preferences(d),f=d.features!;return visibleActions(p,f).map(key=>{
 const option=actionOptions.find(x=>x[0]===key)!,action={weight:'weight-add',food:'food-add',water:'water',note:'note-add',backup:'export'}[key];
 return button(icon(option[2])+`<span>${key==='water'?`+ ${p.waterStep} مل ماء`:option[1]}</span>`,action,'quick-action');
}).join('');}
// Berry's layered primary card, with an illustrated route tied to approved readings.
function goal(d:Data,date:string){
 const p=d.profile!,w=currentWeight(d,date)!,progress=milestones(d,date).current;
 const last=approved(d).filter(x=>x.date<=date).at(-1);
 const reached=goalForecast(d,date).status==='reached';
 return `<section class="goal-card summit" aria-label="الوزن والهدف">
   <div class="summit-art">${landscape('home',progress)}</div>
   <div class="summit-info">
    <div class="summit-label">${icon('weight')} ${last?'آخر وزن معتمد':'وزن البداية'}</div>
    <div class="current-weight private-value"><bdi dir="ltr">${n(w,1)}</bdi><small>كجم</small></div>
    <p class="weight-asof">${last?dateLabel(last.date):'حسب ملفك الشخصي'}</p>
   </div>
   <div class="summit-bottom">
    <div class="journey-head"><span>${icon('target')} هدفك <b class="private-value">${n(p.goal,1)} كجم</b></span><strong class="private-value">${n(progress)}%</strong></div>
    <div class="journey-track" role="progressbar" aria-label="تقدمك نحو الهدف" aria-valuenow="${Math.round(progress)}" aria-valuemin="0" aria-valuemax="100"><i style="width:${progress}%"></i></div>
    <div class="goal-remaining">${reached?'وصلت إلى هدفك':`متبقي <b class="private-value">${n(Math.abs(w-p.goal),1)} كجم</b>`}</div>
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

function dashboardChart(d:Data,date:string,span:number){
 const p=preferences(d);
 return `<section class="panel">
   <div class="panel-heading">
    <h2>${icon('chart')} اتجاه الوزن</h2>
    <div class="segments" aria-label="فترة الرسم">
     ${[[7,'أسبوع'],[30,'شهر'],[90,'3 أشهر'],[365,'سنة'],[0,'الكل']].map(([period,label])=>
       button(String(label),'range',span===period?'selected':'',`data-value="${period}" aria-pressed="${span===period}"`)).join('')}
    </div>
   </div>
   <div class="private-value">${weightChart(d,date,span,p.chartAverage,p.chartGoal)}</div>
   <a href="#weight" class="text-button chart-history">عرض سجل الوزن ${icon('arrow')}</a>
 </section>`;
}

function weekly(d:Data,date:string){const ws=approved(d).filter(x=>x.date>=shift(date,-6)&&x.date<=date),avg=weightMean(d,date),previous=weightMean(d,shift(date,-7));return `<section class="panel weekly-panel"><div class="panel-heading"><div><span class="eyebrow">من سجلاتك</span><h2>أسبوعك في نظرة</h2></div>${icon('calendar')}</div><div class="week-days">${Array.from({length:7},(_,i)=>{const day=shift(date,i-6),w=ws.find(x=>x.date===day);return `<div class="week-day ${w?'recorded':''}" title="${esc(day)}" aria-label="${esc(day)}: ${w?'قراءة معتمدة':'دون قراءة'}"><small>${new Intl.DateTimeFormat('ar',{weekday:'short',timeZone:'UTC'}).format(new Date(day+'T12:00Z'))}</small><span>${w?'✓':'·'}</span></div>`;}).join('')}</div><div class="weekly-summary"><strong>${ws.length}<small> أيام مسجلة من 7</small></strong><span>${avg!==null?`المتوسط <b class="private-value">${n(avg,1)}</b> كجم`:'سجّل أول وزن لهذا الأسبوع'}</span></div><p class="body-copy">${avg!==null&&previous!==null?`تغير متوسطك <strong class="private-value">${n(avg-previous,2)} كجم</strong> مقارنة بالأسبوع السابق.`:'تظهر مقارنة المتوسطات عندما تتوفر قراءات في الأسبوعين.'}</p><p class="hint">الأيام غير المسجلة تُستبعد من المتوسط.</p></section>`;}
function milestoneCard(d:Data,date:string){const m=milestones(d,date);return `<section class="panel milestone-panel"><div class="panel-heading"><div><span class="eyebrow">على مهل، خطوة بخطوة</span><h2>محطات رحلتك</h2></div>${icon('target')}</div><div class="milestone-track">${m.marks.map(mark=>`<div class="milestone ${m.current>=mark?'achieved':''}"><span>${m.current>=mark?'✓':icon('target')}</span><strong>${mark}%</strong><small>${mark===100?'الهدف':mark===25?'ربع الطريق':mark===50?'نصف الطريق':'ثلاثة أرباع'}</small></div>`).join('')}</div><p class="body-copy">قطعت <strong>${n(m.current)}%</strong> من المسافة بين وزن البداية والهدف، بحسب آخر قراءة معتمدة.</p><p class="hint">هذه صورة تقدمك الحالي؛ تتغير المحطات مع وزنك وهدفك.</p></section>`;}
function habits(d:Data,date:string){const f=d.features!,p=d.profile!,s=dayStats(d,date),day=d.days.find(x=>x.date===date);return `<section class="panel" data-section="habits"><div class="panel-heading"><div><span class="eyebrow">أشياء اخترتها أنت</span><h2>متابعتك اليومية</h2></div><a href="#goals" class="text-button">تعديل الأهداف</a></div>${f.water?`<div class="habit"><span class="habit-icon">${icon('drop')}</span><div><strong>شرب الماء</strong><small>${n(day?.water??0)} ${p.water?'/ '+n(p.water):''} مل</small></div>${button('+ '+preferences(d).waterStep,'water','button secondary small','aria-label="إضافة ماء"')}</div>`:''}${f.protein?`<div class="habit"><span class="habit-icon">${icon('food')}</span><div><strong>البروتين</strong><small>${n(s.protein)} ${p.protein?'/ '+n(p.protein):''} جرام</small></div></div>`:''}${f.steps?`<div class="habit"><span class="habit-icon">${icon('target')}</span><div><strong>خطوات المشي</strong><small>${n(day?.steps??0)} ${p.steps?'/ '+n(p.steps):''} خطوة</small></div>${button('تعديل','day-edit','text-button')}</div>`:''}</section>`;}
export function personalDashboard(d:Data,date:string,calories:()=>string,foods:(items:Food[])=>string,span:number){
 const p=preferences(d),f=d.features!,cards=visibleCards(p,f),day=d.days.find(x=>x.date===date);
 const renderers:Record<HomeCard,()=>string>={
 goal:()=>goal(d,date),stats:()=>stats(d,date),graph:()=>dashboardChart(d,date,span),
 forecast:()=>forecastPanel(d,date),weekly:()=>weekly(d,date),milestones:()=>milestoneCard(d,date),calories,habits:()=>habits(d,date),food:()=>`<section class="panel"><div class="panel-heading"><h2>طعام اليوم</h2><a href="#food" class="text-button">فتح الدفتر</a></div>${foods(d.foods.filter(x=>x.date===date).slice(-3))}</section>`
 };
 const shortcuts=quickButtons(d);
 return `<div class="home-tools">${shortcuts?`<div class="quick-actions" aria-label="اختصاراتك">${shortcuts}</div>`:'<span></span>'}<a href="#customize" class="customize-link">${icon('tune')} تخصيص الرئيسية</a></div><div class="personal-dashboard">${cards.map(key=>`<div class="home-card home-card-${key}" data-home-card="${key}">${renderers[key]()}</div>`).join('')}</div>${p.motivation?'<p class="daily-message"><span>✦</span> ركّز على اتجاه الأسابيع، وخلّ كل قراءة تضيف للصورة.</p>':''}${!cards.length?empty('مساحة على اختيارك','أضف البطاقات التي تهمك من التخصيص.','<a class="button" href="#customize">ترتيب الرئيسية</a>'):''}${day?.note?`<section class="panel daily-note"><div class="panel-heading"><h2>ملاحظة اليوم</h2>${button('تعديل','note-add','text-button')}</div><p>${esc(day.note)}</p></section>`:''}${f.reminders&&!day?.approved?'<div class="gentle-note">تذكير: سجّل وزنك اليوم في الوقت المعتاد.</div>':''}`;
}
