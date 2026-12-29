import {initUpdates,placeInstall,updateSettings} from './updates.ts';
import {weightEntry,connectEntry} from './weight-entry.ts';
import {changeLog,undoLog,type UndoLog,type LogAction} from './weight-log.ts';
import {summaryEditor,connectSummaryEditor} from './summary-layout.ts';
import {chartPanel,connectChart,readingDetails} from './weight-chart.ts';
import {landscape} from './landscape.ts';
import './style.css';
import {stepFeedback,captureMotion,restoreMotion,refreshMotion,dialogMotion} from './motion.ts';
import {brand,renderShell,navigationSheet,visibleNavigation} from './shell.ts';
import {chartPeriod,preferences,validatePreferences,defaultPreferences,moveItem,preset,landingRoute,type Preferences,type HomeCard,type Route,type QuickAction} from './preferences.ts';
import {applyPresentation,refreshOrders,collectPreferences,customizationPage,type CustomizeTab} from './customize.ts';
import {personalDashboard} from './dashboard.ts';
import {defaultFeatures,goalForecast,type Features,age,approved,csv,currentWeight,dayStats,emptyData,ensureDay,estimate,mean,merge,period,shift,today,trend,validateData,weightMean,type Data,type Food,type Profile,type Recipe,type Weight} from './domain.ts';
import * as store from './store.ts';
import {inspectBackup,previewFields,updatePreview} from './backup-preview.ts';
import {featureForm,forecastPanel} from './features.ts';
import {dateControl,dateLabel,dateText,button,calorieChart,card,empty,esc,field,icon,n,note,select} from './ui.ts';
const app=document.querySelector<HTMLDivElement>('#app')!,modal=document.querySelector<HTMLDialogElement>('#modal')!;
let compare=false;
try{compare=localStorage.getItem('mizani.compare')==='yes';}catch{}
let date=today(),route=location.hash.slice(1)||'home',range=30,moving=true,showGoal=false,search='',month=date.slice(0,7),reportSpan=7;
const previews=new WeakMap<HTMLFormElement,{local:Data;file:Data;report:ReturnType<typeof inspectBackup>}>();
let previewRequest=0;
let recipeIngredients:Recipe['ingredients']=[],editingRecipe:string|null=null;
let storageReady=false;
let customDraft:Preferences|null=null,customTheme:Profile['theme']='system',customTab:CustomizeTab='appearance',customDirty=false,privateMode=false;
function captureDraft(){const f=document.querySelector<HTMLFormElement>('#preferences-form');if(f&&customDraft){const collected=collectPreferences(f,customDraft);customDraft=collected.preferences;customTheme=collected.theme;}}
function markDraft(){captureDraft();if(customDraft)refreshOrders(customDraft,features());customDirty=true;const bar=document.querySelector<HTMLElement>('.custom-savebar');if(bar)bar.dataset.dirty='true';const status=document.querySelector('#draft-status');if(status)status.textContent='عندك تغييرات لم تُحفظ';const preview=document.querySelector<HTMLElement>('#appearance-preview');if(preview&&customDraft)applyPresentation(customDraft,customTheme,preview);refreshMotion();}
function customizePage(){if(!customDraft){customDraft=preferences(store.get());customTheme=store.get().profile!.theme;}return customizationPage(customDraft,features(),customTheme,customTab,customDirty);}

let toastTimer:ReturnType<typeof setTimeout>|undefined;
function toast(text:string){clearTimeout(toastTimer);const el=document.querySelector('#toast')!;el.textContent=text;el.classList.add('show');toastTimer=setTimeout(()=>el.classList.remove('show'),4500);}
function open(title:string,html:string){const wasOpen=modal.open;modal.dataset.kind='form';modal.setAttribute('aria-label',title);modal.innerHTML=`<div class="dialog-head"><h2>${title}</h2><button type="button" class="icon-button" data-action="close" aria-label="إغلاق">×</button></div>${html}`;if(!modal.open)modal.showModal();dialogMotion(modal,wasOpen);}
function form(id:string,html:string,label='حفظ'){return `<form id="${id}" class="form-grid">${html}<p class="form-error full" role="alert"></p><div class="form-actions full"><button class="button" type="submit">${label}</button>${button('إلغاء','close','button secondary')}</div></form>`;}

function humanDate(value:string){return new Intl.DateTimeFormat(store.get().profile?.dateFormat??'ar-SA',{calendar:'gregory',weekday:'long',month:'long',day:'numeric',timeZone:'UTC'}).format(new Date(value+'T12:00Z'));}
const heading=(title:string,sub:string,actions='')=>`<div class="section-title"><div><h2>${title}</h2><p>${sub}</p></div>${actions}</div>`;
const features=()=>store.get().features??defaultFeatures();
function visibleNav(){return visibleNavigation(features());}
function render(selectedReading?:string){if(!storageReady)return;const snapshot=captureMotion();const d=store.get(),key=!d.features?'features':!d.profile?'profile':route;renderView();connectChart(privateMode,selectedReading);placeInstall();restoreMotion(snapshot,{route:key,tab:customTab});}
function welcomeStep(p:Profile|null) {
 const first=!store.get().features;
 return `<main class="welcome-flow ${first?'customize-onboarding':'onboarding'}" tabindex="-1">
   <aside class="welcome-story">
    <div class="brand">${brand()}</div>
    <div class="story-copy">
     <h2>${first?'كل رحلة تبدأ<br>بخطوة.':'من هنا<br>تبدأ رحلتك.'}</h2>
     <p>${first?'تابع وزنك وشاهد تقدّمك نحو هدفك.':'سجّل قراءاتك في وقت متقارب لتتابع التغيّر بوضوح.'}</p>
    </div>
    ${landscape('intro')}
   </aside>
   <section class="welcome-form">
    <div class="step-track" role="img" aria-label="${first?'الخطوة الأولى من خطوتين':'الخطوة الثانية من خطوتين'}"><i></i><i></i></div>
    <h1>${first?'وش يهمك تتابع؟':'حدّد هدفك'}</h1>
    <p>${first?'اختر الأقسام اللي تناسبك. تقدر تغيّرها في أي وقت.':'أدخل وزن البداية والوزن اللي تبي توصله.'}</p>
    ${first?featureForm(defaultFeatures(),true):profileForm(p,true)+button(icon('arrow')+' تعديل اختياراتي','customize','text-button')}
    <div class="local-note">${icon('shield')} بياناتك محفوظة على هذا الجهاز.</div>
   </section>
 </main>`;
}


function renderView(){if(!storageReady)return;const d=store.get(),p=d.profile;applyPresentation(preferences(d),p?.theme??'system');document.documentElement.dataset.private=privateMode?'yes':'no';if(!d.features||!p){
  app.innerHTML=welcomeStep(p);
  return;
 }
 if(!visibleNav().some(([id])=>id===route)){
  route='home';
  history.replaceState(null,'','#home');
 }
 const content=(({home:dashboard,weight:weightPage,food:foodPage,reports:reportsPage,calendar:calendarPage,goals:goalsPage,settings:settingsPage,customize:customizePage} as Record<string,()=>string>)[route]??dashboard)();
 document.documentElement.dataset.route=route;
 app.innerHTML=renderShell(d,date,route,content,privateMode,store.status);
 const preview=document.querySelector<HTMLElement>('#appearance-preview');if(preview&&customDraft)applyPresentation(customDraft,customTheme,preview);
}
function setChartDefaults(){const pref=preferences(store.get());range=chartPeriod(pref);moving=pref.chartAverage;showGoal=pref.chartGoal;}
function dashboard(){return personalDashboard(store.get(),date,caloriePanel,foodList,()=>chartPanel(store.get(),date,range,moving,showGoal,'home'));}

function caloriePanel(){const d=store.get(),p=d.profile!,s=dayStats(d,date),w=currentWeight(d,date)!;return `<section class="panel calorie-panel">${!estimate(p,w).available?'<p class="notice">أكمل بيانات حاسبة السعرات من الإعدادات لتظهر أهدافك.</p>':''}<div class="panel-heading"><div><span class="eyebrow">توازن يومك</span><h2>السعرات الحرارية</h2></div><span class="pill">${s.complete?'مكتمل التسجيل':'قيد التسجيل'}</span></div><div class="calorie-body"><div class="ring" style="--progress:${(s.target?Math.min(s.kcal/s.target,1):0)*100}%"><div><span>تناولت اليوم</span><strong>${n(s.kcal)}</strong><small>من ${n(s.target)} سعرة</small></div></div><div class="calorie-details"><div><span><i class="dot"></i>هدف الأكل</span><b>${n(s.target)} <small>سعرة</small></b></div><div><span><i class="dot light"></i>${s.remaining>=0?'المتبقي من الهدف':'فوق هدف الأكل'}</span><b>${n(Math.abs(s.remaining))} <small>سعرة</small></b></div><div><span><i class="dot gold-bg"></i>احتياج المحافظة</span><b>${n(s.tdee)} <small>سعرة</small></b></div><p>${s.complete?`${s.deficit>=0?'عجز':'فائض'} اليوم: <strong>${n(Math.abs(s.deficit))}</strong> سعرة`:'أكمل التسجيل ليُحتسب عجز اليوم في الإحصائيات.'}</p></div></div><div class="panel-bottom">${button(icon('plus')+' إضافة طعام','food-add','button')}${button(s.complete?icon('check')+' اليوم مكتمل':'إنهاء تسجيل اليوم','complete','button secondary')}</div></section>`;}
let logMonth='';
function weightHistory(d:Data){
 if(!d.weights.length){logMonth='';return empty('البداية من قراءة واحدة','اختر «تسجيل وزن» لإضافة أول قراءة.');}
 const rows=[...d.weights].sort((a,b)=>(b.date+b.time).localeCompare(a.date+a.time));
 const months=new Set(rows.map(w=>w.date.slice(0,7)));
 if(logMonth)months.add(logMonth);
 const shown=logMonth?rows.filter(w=>w.date.startsWith(logMonth+'-')):rows;
 const label=new Intl.DateTimeFormat('ar-SA',{calendar:'gregory',month:'long',year:'numeric',timeZone:'UTC'});
 const options:[string,string][]=[['','كل الشهور']];
 for(const key of months)options.push([key,label.format(new Date(key+'-01T12:00Z'))]);
 return `<div class="log-filter">
  ${select('شهر القياس','logMonth',options,logMonth)}
  <span class="private-value">النتائج <bdi>${shown.length} من ${rows.length}</bdi></span>
  ${button('كل القياسات','log-all','text-button','type="button" '+(logMonth?'':'disabled'))}
 </div><div class="table-wrap"><table><thead><tr><th>التاريخ</th><th>الوقت</th><th>الوزن</th><th>الملاحظة</th><th>إجراءات</th></tr></thead><tbody>${shown.map(w=>`<tr><td>${dateLabel(w.date)}</td><td>${esc(w.time)}</td><td class="private-value"><strong>${n(w.kg,1)}</strong> كجم</td><td>${esc(w.note)||'—'}</td><td><div class="row-actions">${button(d.days.find(x=>x.date===w.date)?.approved===w.id?'★ معتمدة':'☆ اعتماد','weight-approve','text-button',`data-id="${w.id}"`)}${button('تعديل','weight-edit','text-button',`data-id="${w.id}"`)}${button('حذف','weight-delete','text-button danger',`data-id="${w.id}"`)}</div></td></tr>`).join('')}</tbody></table>${!shown.length?empty('لا توجد قراءات في هذا الشهر','اختر شهرًا آخر أو ارجع لكل القياسات.'):''}</div>`;
}
function filterLog(value:string){
 const log=app.querySelector<HTMLElement>('#weight-history');
 if(!log)return;
 logMonth=/^\d{4}-(0[1-9]|1[0-2])$/.test(value)?value:'';
 log.querySelector('.log-results')!.innerHTML=weightHistory(store.get());
 if(!privateMode)log.querySelector('[role=status]')!.textContent=log.querySelector('.log-filter span.private-value')?.textContent??'';
 log.querySelector('select')?.focus({preventScroll:true});
}
function weightPage(){
 const d=store.get(),ws=approved(d),cur=ws.findLast(w=>w.date<=date)?.kg;
 const graph=features().weightGraph;
 const stats=`<div class="stats-grid private-value">${card('أول قراءة',n(ws[0]?.kg,1)+' <small>كجم</small>',ws[0]?dateLabel(ws[0].date):'لم تُسجل قراءة')}${card('الوزن الحالي',n(cur,1)+' <small>كجم</small>','آخر قراءة معتمدة')}${card('أقل وزن مسجل',n(d.weights.length?Math.min(...d.weights.map(w=>w.kg)):null,1)+' <small>كجم</small>','يشمل جميع القراءات')}${card('المتوسط الأسبوعي',n(weightMean(d,date),1)+' <small>كجم</small>','الأيام غير المسجلة لا تُحسب صفرًا')}</div>`;
 return `${graph?chartPanel(d,date,range,moving,showGoal,'weight',compare):stats}
 ${graph&&d.weights.length?`<details class="period-archive"><summary>إحصائيات سجل الوزن</summary>${stats}</details>`:''}
 <section class="panel">${heading('سجل القراءات','نجمة واحدة لكل يوم؛ هي التي تدخل في المتوسطات.','<div class="log-actions">'+undoButton()+button('تسجيل وزن','weight-add')+'</div>')}<div id="weight-history"><span class="trend-sr" role="status"></span><div class="log-results">${weightHistory(d)}</div></div></section>`;}
function foodList(foods:Food[]){if(!foods.length)return empty('مساحة لوجبتك الأولى','أضف طعامًا بالتفاصيل أو سجّل السعرات فقط.',button('إضافة طعام','food-add','button small'));return `<div class="food-list">${foods.map(f=>`<div class="food-row"><span class="food-symbol">${icon('food')}</span><div class="food-name"><strong>${esc(f.name)}</strong><small>${esc(f.meal)} · ${n(f.quantity,2)} ${esc(f.unit)} ${f.note?'· '+esc(f.note):''}</small></div><div class="food-energy"><strong>${n(f.kcal)}</strong><small>سعرة</small></div><div class="row-actions">${button('☆','favorite-save','icon-button',`data-id="${f.id}" aria-label="حفظ ${esc(f.name)} في المفضلة"`)}${button('تعديل','food-edit','text-button',`data-id="${f.id}"`)}${button('×','food-delete','icon-button danger',`data-id="${f.id}" aria-label="حذف ${esc(f.name)}"`)}</div></div>`).join('')}</div>`;}
function foodPage(){const d=store.get(),s=dayStats(d,date);const foods=d.foods.filter(f=>f.date===date&&f.name.includes(search));return `<div class="stats-grid">${card('السعرات المسجلة',n(s.kcal),'الهدف '+n(s.target))}${features().protein?`${card('البروتين',n(s.protein,1)+' <small>جم</small>','اختياري')}${card('الكربوهيدرات',n(s.carbs,1)+' <small>جم</small>','اختياري')}${card('الدهون',n(s.fat,1)+' <small>جم</small>','اختياري')}`:''}</div><section class="panel">${heading('ماذا أكلت اليوم؟','السعرات المدخلة لإجمالي الكمية، وليست لكل جرام.',`<div class="row-actions">${button('سعرات سريعة','quick-food','button secondary')}${button(icon('plus')+' إضافة طعام','food-add')}</div>`)}<div class="toolbar"><input id="food-search" type="search" placeholder="ابحث في طعام هذا اليوم…" aria-label="البحث في الطعام" value="${esc(search)}"><div class="row-actions">${button('نسخ من يوم سابق','copy-day','button secondary small')}${button(s.complete?'✓ اليوم مكتمل':'إكمال تسجيل اليوم','complete','button secondary small')}</div></div>${foodList(foods)}<div class="summary-line"><span>المتبقي من هدف الأكل <b>${n(s.remaining)}</b></span><span>${s.complete?'العجز':'العجز المؤقت'} مقابل المحافظة <b>${n(s.deficit)}</b></span></div><p class="hint">${s.complete?'يدخل هذا اليوم في المتوسطات. أي تعديل للطعام يعيد اليوم إلى حالة غير مكتمل.':'هذا اليوم غير مكتمل؛ لا يدخل في متوسط السعرات أو العجز.'}</p></section><div class="two-col"><section class="panel">${heading('أطعمتك المعتادة','سجّل العنصر مرة، وكرره بسهولة.')}${d.favorites.length?d.favorites.map(f=>`<div class="simple-row"><div><strong>${esc(f.name)}</strong><small>${n(f.kcal)} سعرة · ${n(f.quantity,2)} ${esc(f.unit)}</small></div><div class="row-actions">${button('إضافة','favorite-add','button small',`data-id="${f.id}"`)}${button('حذف','favorite-delete','text-button danger',`data-id="${f.id}"`)}</div></div>`).join(''):empty('المفضلة جاهزة لك','اضغط ☆ بجوار أي طعام مسجل.')}</section><section class="panel">${heading('وصفاتي','مكونات واضحة وحصص محسوبة.',button('وصفة جديدة','recipe-add','text-button'))}${d.recipes.length?d.recipes.map(r=>`<div class="simple-row"><div><strong>${esc(r.name)}</strong><small>${n(r.ingredients.reduce((s,i)=>s+i.kcal,0)/r.servings)} سعرة للحصة · ${n(r.servings)} حصص</small></div><div class="row-actions">${button('أضف حصة','recipe-log','button small',`data-id="${r.id}"`)}${button('تعديل','recipe-edit','text-button',`data-id="${r.id}"`)}${button('حذف','recipe-delete','text-button danger',`data-id="${r.id}"`)}</div></div>`).join(''):empty('وجباتك بطريقتك','اجمع مكونات وصفتك وحدد عدد الحصص.')}</section></div><section class="panel">${heading('البحث في السجل كاملًا','اعثر على طعام قديم وكرره دون إعادة الكتابة.')}<input type="search" id="history-search" placeholder="اسم الطعام…" aria-label="البحث في تاريخ الطعام"><div id="history-results"></div></section>`;}
function reportsPage(){return weightReports()+(features().calories?calorieReports():'');}
function calorieReports(){const d=store.get(),week=period(d,date),span=period(d,date,reportSpan);return `<section class="panel">${heading('إحصائيات السعرات','الأيام المكتملة فقط.')}<div class="stats-grid compact">${card('متوسط العجز الأسبوعي',n(week.average),'سعرة')}${card('أيام التسجيل المكتملة',String(week.count),'من 7 أيام')}</div><div class="segments">${[[7,'أسبوع'],[30,'شهر'],[365,'سنة']].map(([v,label])=>button(String(label),'report-range',reportSpan===v?'selected':'',`data-value="${v}"`)).join('')}</div>${calorieChart(d,date,reportSpan)}<div class="summary-line"><span>المتوسط <b>${n(span.calories)}</b> سعرة</span><span>المجموع <b>${n(span.total)}</b> سعرة</span><span><b>${span.count}</b> أيام مكتملة</span></div></section>`;}
function calendarPage(){if(!features().calories)return weightCalendar();const d=store.get(),first=month+'-01',start=new Date(first+'T12:00Z').getUTCDay(),count=new Date(+month.slice(0,4),+month.slice(5),0).getDate(),s=dayStats(d,date),day=d.days.find(x=>x.date===date);return `<div class="two-col"><section class="panel"><div class="panel-heading">${button('الشهر السابق','month-prev','text-button')}<h2>${new Intl.DateTimeFormat(d.profile!.dateFormat,{month:'long',year:'numeric',calendar:'gregory',timeZone:'UTC'}).format(new Date(first+'T12:00Z'))}</h2>${button('الشهر التالي','month-next','text-button')}</div><div class="calendar-grid">${['أحد','اثنين','ثلاثاء','أربعاء','خميس','جمعة','سبت'].map(x=>`<span class="weekday">${x}</span>`).join('')}${'<span></span>'.repeat(start)}${Array.from({length:count},(_,i)=>{const key=month+'-'+String(i+1).padStart(2,'0'),day=d.days.find(x=>x.date===key);return `<button class="calendar-day ${key===date?'selected':''}" data-action="date" data-value="${key}" ${key>today(d.profile!.zone)?'disabled':''}><strong>${i+1}</strong><span>${day?.approved?'●':''}${d.foods.some(f=>f.date===key)?' ·':''}${day?.complete?' ✓':''}</span></button>`;}).join('')}</div><p class="hint">● وزن معتمد · طعام ✓ مكتمل</p></section><section class="panel">${heading(humanDate(date),'تفاصيل اليوم المختار',button('تعديل اليوم','day-edit','text-button'))}<div class="stats-grid compact">${card('وزن اليوم',n(d.weights.find(w=>w.id===day?.approved)?.kg,1),'كجم')}${card('سعرات الطعام',n(s.kcal),s.complete?'مكتمل':'غير مكتمل')}${card('هدف ذلك اليوم',n(s.target),'سعرة')}${card('احتياج المحافظة',n(s.tdee),'سعرة')}</div><p>العجز ${s.complete?'':'المؤقت'}: <strong>${n(s.deficit)}</strong> سعرة</p><p class="hint">${esc(day?.note)||'لا توجد ملاحظات.'}</p>${foodList(d.foods.filter(f=>f.date===date))}</section></div>`;}
function goalsPage(){return customGoals();}

function weightReports(){const d=store.get(),a=weightMean(d,date),b=weightMean(d,shift(date,-7)),m=weightMean(d,shift(date,-30)),f=features();return `<section class="review private-value"><span class="eyebrow">مراجعتك الأسبوعية</span><h2>${a!==null&&b!==null?`اتجاه وزنك ${a<b?'انخفض':a>b?'ارتفع':'استقر'} ${n(Math.abs(a-b),2)} كجم`:'رحلتك تتضح مع كل تسجيل'}</h2><p>إحصائيات من أوزانك المعتمدة. الأيام بدون قراءة لا تُحسب صفرًا.</p></section><div class="stats-grid weight-stats private-value">${card('التغير الأسبوعي','<bdi dir="ltr">'+n(a!==null&&b!==null?a-b:null,2)+'</bdi> <small>كجم</small>','فرق متوسطَي فترتين من 7 أيام')}${card('التغير الشهري','<bdi dir="ltr">'+n(a!==null&&m!==null?a-m:null,2)+'</bdi> <small>كجم</small>','مقارنة المتوسط الحالي بما قبل 30 يومًا')}${card('المتوسط الحالي',n(a,1)+' <small>كجم</small>','قراءات آخر 7 أيام')}</div>${f.forecast?forecastPanel(d,date):''}${f.weightGraph?chartPanel(d,date,range,moving,showGoal,'reports',compare):''}`;}
function weightCalendar(){const d=store.get(),first=month+'-01',start=new Date(first+'T12:00Z').getUTCDay(),count=new Date(Date.UTC(+month.slice(0,4),+month.slice(5),0)).getUTCDate(),day=d.days.find(x=>x.date===date),f=features();return `<div class="two-col"><section class="panel"><div class="panel-heading">${button('الشهر السابق','month-prev','text-button')}<h2>${new Intl.DateTimeFormat(d.profile!.dateFormat,{month:'long',year:'numeric',calendar:'gregory',timeZone:'UTC'}).format(new Date(first+'T12:00Z'))}</h2>${button('الشهر التالي','month-next','text-button')}</div><div class="calendar-grid">${['أحد','اثنين','ثلاثاء','أربعاء','خميس','جمعة','سبت'].map(x=>`<span class="weekday">${x}</span>`).join('')}${'<span></span>'.repeat(start)}${Array.from({length:count},(_,i)=>{const key=month+'-'+String(i+1).padStart(2,'0'),day=d.days.find(x=>x.date===key);return `<button class="calendar-day ${key===date?'selected':''}" data-action="date" data-value="${key}" ${key>today(d.profile!.zone)?'disabled':''}><strong>${i+1}</strong><span>${day?.approved?'●':''}</span></button>`;}).join('')}</div><p class="hint">● قراءة وزن معتمدة</p></section><section class="panel">${heading(humanDate(date),'سجل اليوم المختار',button('تعديل الملاحظات','day-edit','text-button'))}${card('وزن اليوم',n(d.weights.find(w=>w.id===day?.approved)?.kg,1),'كجم')}${f.water?card('الماء',n(day?.water??0),'مل'):''}${f.steps?card('الخطوات',n(day?.steps??0),'خطوة'):''}<p class="hint">${esc(day?.note)||'لا توجد ملاحظات.'}</p>${button('تسجيل وزن','weight-add')}</section></div>`;}
function customGoals(){const d=store.get(),p=d.profile!,f=features(),e=estimate(p,currentWeight(d)!);return `${f.forecast?forecastPanel(d,date):''}<section class="panel">${heading('أهدافك','الخيارات التي فعلتها فقط.')}<form id="goals-form" class="form-grid">${field('الوزن المستهدف (كجم)','goal',p.goal,'number','min="25" max="400" step="0.1" required')}${f.protein?field('هدف البروتين (جم)','protein',p.protein,'number','min="0" max="500"'):''}${f.water?field('هدف الماء (مل)','water',p.water,'number','min="0" max="10000"'):''}${f.steps?field('هدف الخطوات','steps',p.steps,'number','min="0" max="100000"'):''}${f.calories?field('أيام تسجيل الطعام أسبوعيًا','weeklyDays',p.weeklyDays,'number','min="1" max="7" required'):''}<p class="form-error full" role="alert"></p><button class="button" type="submit">حفظ الأهداف</button></form></section>${f.calories?`<section class="panel">${heading('حاسبة احتياجك',e.available?'تقديرات حسب بياناتك.':'أكمل الطول وتاريخ الميلاد في الإعدادات.')}<div class="stats-grid compact">${card('الأيض الأساسي BMR',n(e.available?e.bmr:null),'سعرة / يوم')}${card('المحافظة TDEE',n(e.available?e.tdee:null),'سعرة / يوم')}${card('هدف الأكل',n(e.available?e.target:null),'سعرة / يوم')}${card('العجز المتوقع',n(e.available?e.deficit:null),'سعرة / يوم')}</div><a href="#settings" class="button secondary">تعديل بيانات الحاسبة</a></section>`:''}<section class="panel">${heading('اختصاراتك','خياراتك الحالية.')}<div class="row-actions">${button('تسجيل وزن','weight-add')}${f.calories?button('تسجيل طعام','food-add','button secondary'):''}${f.water||f.steps?button('تعديل اليوم','day-edit','button secondary'):''}${f.calendar?'<a href="#calendar" class="button secondary">فتح التقويم</a>':''}<a href="#customize" class="button secondary">تخصيص التطبيق</a></div></section>`;}

function profileForm(p:Profile|null,onboarding=false){const f=features();return `<form id="profile-form" class="form-grid">${field('الاسم (اختياري)','name',p?.name??'','text','maxlength="80" autocomplete="given-name"')}${field('وزن البداية (كجم)','startWeight',p?.startWeight??'','number','min="25" max="400" step="0.1" required')}${field('الوزن المستهدف (كجم)','goal',p?.goal??'','number','min="25" max="400" step="0.1" required')}${f.calories?`${select('الجنس للحساب','sex',[['male','ذكر'],['female','أنثى']],p?.sex??'male')}${field('تاريخ الميلاد','dob',p?.dob??'','date','required')}${field('الطول (سم)','height',p?.height??'','number','min="100" max="250" step="0.1" required')}${select('مستوى النشاط','activity',[['1.2','قليل الحركة'],['1.375','خفيف (1–3 أيام)'],['1.55','متوسط (3–5 أيام)'],['1.725','مرتفع (6–7 أيام)'],['1.9','نشاط بدني شديد']],p?.activity??1.2)}${select('النزول المرغوب أسبوعيًا لحاسبة السعرات','rate',[['0','المحافظة'],['0.25','0.25 كجم'],['0.5','0.5 كجم'],['0.75','0.75 كجم'],['1','1 كجم']],p?.rate??.5)}${onboarding?'':`${field('سعرات المحافظة يدويًا (اختياري)','manualTdee',p?.manualTdee??'','number','min="500" max="10000"')}${field('هدف السعرات يدويًا (اختياري)','manualTarget',p?.manualTarget??'','number','min="500" max="10000"')}<label class="check full"><input type="checkbox" name="updateToday"> تحديث هدف السعرات لليوم أيضًا</label>`}<p class="hint full">حاسبة السعرات للبالغين 18 سنة فأكثر. توقع الوصول يعتمد على أوزانك الفعلية، لا على معدل النزول المختار هنا.</p>`:''}${onboarding?'':`${field('المنطقة الزمنية','zone',p?.zone??'Asia/Riyadh','text','required')}${select('المظهر','theme',[['system','حسب النظام'],['light','فاتح'],['dark','داكن']],p?.theme??'system')}${select('لغة التاريخ','dateFormat',[['ar-SA','عربي (ميلادي)'],['en-GB','English (Gregorian)']],p?.dateFormat??'ar-SA')}`}<p class="form-error full" role="alert"></p><button class="button ${onboarding?'full':''}" type="submit">${onboarding?'ابدأ رحلتك '+icon('arrow'):'حفظ الإعدادات'}</button></form>`;}

function settingsPage(){const p=store.get().profile!;return `<div class="settings-layout"><section class="panel">${heading('ملفك الشخصي','تعديلات الحاسبة تطبق على الأيام الجديدة. الأهداف المحفوظة تاريخيًا تبقى كما هي.')}${profileForm(p)}${updateSettings()}</section><div><section class="panel" id="customization">${heading('خصص ميزاني','اختر ما يظهر لك في التطبيق.')}<a href="#customize" class="button secondary wide customize-entry">${icon('settings')} الشكل، الرئيسية والاختصارات ${icon('arrow')}</a>${featureForm(features())}</section><section class="panel">${heading('الحفظ على جهازك','لا تحتاج حسابًا أو اتصالًا بالإنترنت بعد أول فتح.')}<p class="body-copy">تُحفظ بياناتك تلقائيًا في هذا المتصفح. استخدم تصدير JSON للاحتفاظ بنسخة احتياطية أو نقل بياناتك إلى جهاز آخر. مسح بيانات الموقع يحذف النسخة المحلية.</p></section><section class="panel">${heading('نسخة احتياطية بيدك','احفظ نسخة خارج المتصفح بانتظام.')}<div class="stack">${button('تصدير كل البيانات · JSON','export','button secondary')}${button('تصدير الوزن · CSV','export-weight','button secondary')}${features().calories?button('تصدير الطعام · CSV','export-food','button secondary'):''}<button type="button" class="button secondary file-label" data-action="pick-backup">استيراد نسخة JSON</button><input type="file" id="import-file" accept=".json,application/json" hidden>${button('طلب الاحتفاظ بتخزين الجهاز','persist','text-button')}</div></section><section class="panel">${heading('تثبيت ميزاني','وصول أسرع من الشاشة الرئيسية.')}<p class="body-copy">على الآيفون: افتح الموقع في Safari، ثم المشاركة ← إضافة إلى الشاشة الرئيسية.<br>على الكمبيوتر: استخدم زر تثبيت التطبيق في شريط المتصفح.</p><p class="hint">التذكيرات داخل التطبيق فقط. الدعم في iOS قد يختلف، وقد يحذف النظام بيانات المواقع عند ضيق المساحة؛ النسخ الاحتياطية تحمي من فقد نسخة الجهاز.</p><a href="#goals" class="text-button">الأهداف والعادات</a> · ${features().calendar?'<a href="#calendar" class="text-button">التقويم</a>':''}</section><section class="panel danger-zone">${heading('إدارة الحذف','هذه الإجراءات تحتاج تأكيدًا.')}<div class="stack">${button('حذف سجلاتي مع إبقاء الملف الشخصي','reset-data','button secondary danger')}</div></section></div></div>`;}
let lastUndo:UndoLog|undefined;
const logForms=new WeakMap<HTMLFormElement,Data>();
let writing=false;
function weightDialog(id?:string){
 const d=store.get(),w=d.weights.find(v=>v.id===id);
 if(id&&!w)throw Error('هذه القراءة غير موجودة.');
 open(w?'تعديل قراءة الوزن':'تسجيل سريع',form('weight-form',weightEntry(d,date,w),'تسجيل الوزن'));
 const f=modal.querySelector<HTMLFormElement>('#weight-form')!;
 logForms.set(f,d);
 connectEntry(f,d,w);
}
function undoButton(){
 return lastUndo?button('تراجع','weight-undo','undo-log','type="button" aria-label="تراجع عن آخر تغيير في الوزن"'):'';
}
async function writeLog(opened:Data,action:LogAction){
 if(writing)return;
 writing=true;
 try{
  let undo:UndoLog|undefined;
  await store.change(d=>{undo=changeLog(d,opened,action);});
  lastUndo=undo;
  const label={add:'حُفظت القراءة',edit:'عُدّلت القراءة',star:'اعتُمدت القراءة',delete:'حُذفت القراءة'}[action.kind];
  const w=action.reading;
  if(modal.open)modal.close();
  render();
  clearTimeout(toastTimer);
  const el=document.querySelector<HTMLElement>('#toast')!;
  el.innerHTML=`<div class="log-result">${icon('check')}<span>${label}<small class="private-value">${n(w.kg,2)} كجم · ${dateLabel(w.date)}</small></span>${undoButton()}</div>`;
  el.classList.add('show');
  toastTimer=setTimeout(()=>{el.classList.remove('show');el.replaceChildren();},9000);
 }finally{writing=false;}
}
async function revertReading(){
 if(!lastUndo||writing)return;
 const undo=lastUndo;
 writing=true;
 try{
  await store.change(d=>undoLog(d,undo));
  lastUndo=undefined;
  render();
  toast('تم التراجع عن آخر تغيير في الوزن');
 }finally{writing=false;}
}
function foodDialog(id?:string,quick=false,template?:Partial<Food>){const f=store.get().foods.find(x=>x.id===id)??template;open(id?'تعديل الطعام':quick?'سعرات سريعة':'إضافة طعام',form('food-form',`<input type="hidden" name="id" value="${esc(id??'')}">${field('اسم الطعام','name',f?.name??(quick?'سعرات إضافية':''),'text','maxlength="120" required autofocus')}${field('السعرات لإجمالي الكمية','kcal',f?.kcal===undefined?'':Math.round(f.kcal*10)/10,'number','min="0" max="15000" step="0.1" required')}${select('الوجبة','meal',['إفطار','غداء','عشاء','سناك'].map(x=>[x,x]),f?.meal??'سناك')}${field('التاريخ','date',id?f?.date:date,'date',`required max="${today(store.get().profile!.zone)}"`)}${field('الكمية','quantity',f?.quantity??1,'number','min="0.01" max="100000" step="0.01" required')}${select('الوحدة','unit',['جرام','حبة','مل','حصة'].map(x=>[x,x]),f?.unit??'حصة')}${features().protein?`<details class="full" ${f?.protein||f?.carbs||f?.fat?'open':''}><summary>المغذيات والملاحظات (اختياري)</summary><div class="form-grid">${field('البروتين (جم)','protein',Math.round((f?.protein??0)*10)/10,'number','min="0" max="2000" step="0.1"')}${field('الكربوهيدرات (جم)','carbs',Math.round((f?.carbs??0)*10)/10,'number','min="0" max="3000" step="0.1"')}${field('الدهون (جم)','fat',Math.round((f?.fat??0)*10)/10,'number','min="0" max="2000" step="0.1"')}${note('ملاحظة','note',f?.note)}</div></details>`:''}${!features().protein?note('ملاحظة','note',f?.note):''}`));}
function dayDialog(){const d=store.get(),f=features(),day=d.days.find(x=>x.date===date),s=dayStats(d,date);open('تفاصيل '+dateText(date),form('day-form',`${f.calories?`${field('هدف السعرات لهذا اليوم','target',s.target,'number','min="0" max="10000" required')}${field('سعرات المحافظة لهذا اليوم','tdee',s.tdee,'number','min="0" max="10000" required')}`:''}${f.water?field('الماء (مل)','water',day?.water??0,'number','min="0" max="20000"'):''}${f.steps?field('خطوات المشي','steps',day?.steps??0,'number','min="0" max="100000"'):''}${note('ملاحظات اليوم','note',day?.note)}<p class="hint full">تعديل هذه القيم لا يغير أيامك الأخرى.</p>`));}
function recipeDialog(id?:string){const r=store.get().recipes.find(x=>x.id===id);editingRecipe=id??null;recipeIngredients=structuredClone(r?.ingredients??[]);open(r?'تعديل الوصفة':'وصفة جديدة',`<form id="recipe-form" class="form-grid">${field('اسم الوصفة','name',r?.name??'','text','required maxlength="120"')}${field('عدد الحصص','servings',r?.servings??1,'number','min="0.1" max="1000" step="0.1" required')}<div class="full" id="ingredients"></div><fieldset class="full"><legend>مكوّن جديد — قيم الكمية المستخدمة كاملة</legend><div class="form-grid">${field('المكوّن','ingredient','','text','maxlength="120"')}${field('السعرات','ingredientKcal','','number','min="0" max="15000" step="0.1"')}${features().protein?`${field('بروتين','ingredientProtein',0,'number','min="0" max="2000" step="0.1"')}${field('كربوهيدرات','ingredientCarbs',0,'number','min="0" max="3000" step="0.1"')}${field('دهون','ingredientFat',0,'number','min="0" max="2000" step="0.1"')}`:''}</div>${button('إضافة المكوّن','ingredient-add','button secondary small')}</fieldset><p class="form-error full" role="alert"></p><button class="button" type="submit">حفظ الوصفة</button></form>`);renderIngredients();}
function renderIngredients(){document.querySelector('#ingredients')!.innerHTML=recipeIngredients.map((i,index)=>`<div class="simple-row"><span>${esc(i.name)} · ${n(i.kcal)} سعرة</span>${button('حذف','ingredient-delete','text-button danger',`data-value="${index}"`)}</div>`).join('')+`<p class="hint">إجمالي الوصفة: ${n(recipeIngredients.reduce((s,i)=>s+i.kcal,0))} سعرة</p>`;}
const androidBridge=(window as Window & {MizaniAndroid?:{save:(filename:string,content:string)=>void}}).MizaniAndroid;
function download(filename:string,content:string,mime='application/json'){
 if(androidBridge){androidBridge.save(filename,content);return;}
 const url=URL.createObjectURL(new Blob([content],{type:mime}));const a=document.createElement('a');a.href=url;a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),10000);}
async function action(target:HTMLElement){if(!storageReady)return;const a=target.dataset.action,id=target.dataset.id,v=target.dataset.value,d=store.get();switch(a){
 case 'weight-step':{
   const field=modal.querySelector<HTMLInputElement>('[name=kg]');
   if(!field)return;
   const kg=field.valueAsNumber;
   const day=modal.querySelector<HTMLInputElement>('[name=date]')?.value||date;
   const base=Number.isFinite(kg)?kg:currentWeight(d,day)!;
   field.value=Math.min(400,Math.max(25,Math.round((base+Number(v))*10)/10)).toFixed(1);
   field.dispatchEvent(new Event('input',{bubbles:true}));
   stepFeedback(field,Number(v));
   break;
 }
 case 'pick-backup':document.querySelector<HTMLInputElement>('#import-file')?.click();break;
 case 'close':modal.close();break;
 case 'navigation-menu':open('كل صفحاتك',navigationSheet(features(),route));modal.dataset.kind='navigation';break;
 case 'skip-content':document.querySelector<HTMLElement>('main,[role=main]')?.focus();break;
 case 'custom-tab':captureDraft();customTab=v as CustomizeTab;render();document.querySelector<HTMLElement>('[data-action="custom-tab"][data-value="'+v+'"]')?.focus();break;
 case 'card-up':case 'card-down':captureDraft();if(customDraft){customDraft.homeOrder=moveItem(customDraft.homeOrder,v as HomeCard,a==='card-up'?-1:1);customDirty=true;render();document.querySelector<HTMLElement>('[data-action="'+a+'"][data-value="'+v+'"]')?.focus();}break;
 case 'nav-up':case 'nav-down':case 'quick-up':case 'quick-down':captureDraft();if(customDraft){const direction=a.endsWith('up')?-1:1;if(a.startsWith('nav'))customDraft.mobileNav=moveItem(customDraft.mobileNav,v as Route,direction);else customDraft.quickActions=moveItem(customDraft.quickActions,v as QuickAction,direction);customDirty=true;render();document.querySelector<HTMLElement>('[data-action="'+a+'"][data-value="'+v+'"]')?.focus();}break;
 case 'custom-cancel':customDraft=null;customDirty=false;render();toast('أُلغيت التغييرات؛ رجعت اختياراتك المحفوظة');break;
 case 'preset':captureDraft();customDraft=preset(v!);customTab='dashboard';customDirty=true;render();toast('تم تجهيز القالب للمعاينة؛ احفظ اختياراتك لتطبيقه');break;
 case 'appearance-reset':captureDraft();if(customDraft){const defaults=defaultPreferences();for(const key of ['accent','scenery','density','font','fontSize','corners','reducedMotion','motivation'] as const)(customDraft as unknown as Record<string,unknown>)[key]=defaults[key];customTheme='system';customDirty=true;render();}break;
 case 'privacy':privateMode=!privateMode;render();toast(privateMode?'الأرقام مخفية مؤقتًا على الشاشة':'الأرقام ظاهرة');break;
 case 'add-menu':open('وش تحب تسجّل؟',`<div class="add-menu-grid">${button(icon('weight')+' قراءة وزن','weight-add','quick-action')}${features().calories?button(icon('food')+' طعام','food-add','quick-action'):''}${features().water?button(icon('drop')+' ماء','water','quick-action'):''}${button(icon('calendar')+' ملاحظة اليوم','note-add','quick-action')}</div>`);break;
 case 'note-add':{const day=d.days.find(x=>x.date===date);open('ملاحظة '+dateText(date),form('note-form',note('كيف كان يومك؟ (اختياري)','note',day?.note??'')));break;}

 case 'customize':if(store.get().profile){route='customize';location.hash='customize';render();}else open('خصص ميزاني',featureForm(features()));break;
 case 'weight-only':{const f=target.closest('form')!;for(const input of f.querySelectorAll<HTMLInputElement>('input[type=checkbox]')){input.checked=['weightGraph','forecast','reports'].includes(input.name);input.closest('label')?.classList.toggle('chosen',input.checked);if(input.name==='protein')input.disabled=true;}break;}
 case 'chart-detail':{const details=readingDetails(d,id,moving);if(details&&!privateMode)open('قراءة الوزن',details);break;}
 case 'weight-add':weightDialog();break;case 'weight-edit':weightDialog(id);break;
 case 'log-all':filterLog('');break;
 case 'weight-undo':await revertReading();break;
 case 'weight-approve':case 'weight-delete':{
  const w=d.weights.find(x=>x.id===id);
  if(w&&(a==='weight-approve'||confirm('حذف هذه القراءة؟')))await writeLog(d,{kind:a==='weight-approve'?'star':'delete',reading:w});
  break;
 }
 case 'food-add':foodDialog();break;case 'quick-food':foodDialog(undefined,true);break;case 'food-edit':foodDialog(id);break;
 case 'food-delete':if(confirm('حذف عنصر الطعام؟'))await store.change(d=>{const f=d.foods.find(f=>f.id===id)!;ensureDay(d,f.date).complete=false;d.foods=d.foods.filter(x=>x.id!==id);});break;
 case 'food-repeat':foodDialog(undefined,false,{...d.foods.find(f=>f.id===id)!,date});break;
 case 'show-milestones':{
  const card=app.querySelector<HTMLElement>('#journey-milestones');
  card?.focus({preventScroll:true});
  card?.scrollIntoView({block:'center',behavior:'instant'});
  break;
 }
 case 'summary-edit':{
  open('تخصيص الملخص',summaryEditor());
  connectSummaryEditor(modal,()=>{
   const selected=app.querySelector<HTMLElement>('.trend-date')?.dataset.id;
   render(selected);
   app.querySelector<HTMLElement>('[data-action=summary-edit]')?.focus({preventScroll:true});
   toast('حُفظ ترتيب بطاقات الملخص على هذا الجهاز');
  });
  break;
 }
 case 'chart-view':{
  compare=v==='compare';
  try{localStorage.setItem('mizani.compare',compare?'yes':'no');}catch{}
  render();
  document.querySelector<HTMLElement>('.period-switch [aria-pressed=true]')?.focus({preventScroll:true});
  break;
 }
 case 'range':range=Number(v);render();document.querySelector<HTMLElement>('[data-action=range].selected')?.focus({preventScroll:true});break;case 'report-range':reportSpan=Number(v);render();break;
 case 'theme':await store.change(d=>{d.profile!.theme=(d.profile!.theme==='dark'||(d.profile!.theme==='system'&&matchMedia('(prefers-color-scheme: dark)').matches))?'light':'dark';});break;
 case 'date':date=v!;month=date.slice(0,7);render();break;
 case 'month-prev':case 'month-next':{const dt=new Date(month+'-15T12:00Z');dt.setUTCMonth(dt.getUTCMonth()+(a==='month-prev'?-1:1));month=dt.toISOString().slice(0,7);render();break;}
 case 'water':modal.close();await store.change(d=>{const day=ensureDay(d,date);day.water=Math.min(20000,day.water+preferences(d).waterStep);});break;
 case 'day-edit':dayDialog();break;
 case 'complete':{const current=d.days.find(x=>x.date===date)?.complete;if(!current&&!confirm('هل سجلت كل ما تناولته في هذا اليوم؟ سيُحتسب في متوسط السعرات والعجز.'))return;await store.change(d=>{ensureDay(d,date).complete=!current;});break;}
 case 'favorite-save':await store.change(d=>{const f=d.foods.find(x=>x.id===id)!;if(d.favorites.some(x=>x.name===f.name&&x.kcal===f.kcal))throw Error('موجود في المفضلة بالفعل');const {date:_,meal:__,...rest}=f;d.favorites.push({...rest,id:crypto.randomUUID()});});toast('أضيف إلى المفضلة');break;
 case 'favorite-add':foodDialog(undefined,false,d.favorites.find(x=>x.id===id));break;
 case 'favorite-delete':if(confirm('إزالة الطعام من المفضلة؟'))await store.change(d=>{d.favorites=d.favorites.filter(x=>x.id!==id);});break;
 case 'copy-day':open('نسخ وجبة من يوم سابق',form('copy-form',`${field('اليوم المصدر','source',shift(date,-1),'date',`max="${today(d.profile!.zone)}" required`)}${select('ما الذي تريد نسخه؟','meal',[['all','كل وجبات اليوم'],...['إفطار','غداء','عشاء','سناك'].map(x=>[x,x] as [string,string])],'all')}<p class="hint full">ستُضاف العناصر إلى ${date}. لن نحذف طعامه الموجود.</p>`,'نسخ إلى اليوم المحدد'));break;
 case 'recipe-add':recipeDialog();break;case 'recipe-edit':recipeDialog(id);break;
 case 'recipe-delete':if(confirm('حذف الوصفة؟'))await store.change(d=>{d.recipes=d.recipes.filter(x=>x.id!==id);});break;
 case 'recipe-log':{const r=d.recipes.find(x=>x.id===id)!;foodDialog(undefined,false,{name:r.name,quantity:1,unit:'حصة',kcal:r.ingredients.reduce((s,i)=>s+i.kcal,0)/r.servings,protein:r.ingredients.reduce((s,i)=>s+i.protein,0)/r.servings,carbs:r.ingredients.reduce((s,i)=>s+i.carbs,0)/r.servings,fat:r.ingredients.reduce((s,i)=>s+i.fat,0)/r.servings});break;}
 case 'ingredient-add':{const f=modal.querySelector('form')!,fd=new FormData(f),name=String(fd.get('ingredient')).trim(),kcal=Number(fd.get('ingredientKcal'));if(!name||fd.get('ingredientKcal')===''||!Number.isFinite(kcal)||kcal<0||kcal>15000)throw Error('أدخل اسم المكوّن وسعراته بشكل صحيح');const item={name,kcal,protein:Number(fd.get('ingredientProtein')),carbs:Number(fd.get('ingredientCarbs')),fat:Number(fd.get('ingredientFat'))};if(Object.values(item).some(x=>typeof x==='number'&&(!Number.isFinite(x)||x<0)))throw Error('قيم المكوّن غير صحيحة');recipeIngredients.push(item);renderIngredients();(f.elements.namedItem('ingredient') as HTMLInputElement).value='';(f.elements.namedItem('ingredientKcal') as HTMLInputElement).value='';break;}
 case 'ingredient-delete':recipeIngredients.splice(Number(v),1);renderIngredients();break;
 case 'export':download('Mizani-backup-'+today()+'.json',JSON.stringify(d,null,2));break;
 case 'export-weight':download('Mizani-weights.csv',csv([['id','date','time','kg','approved','note'],...d.weights.map(w=>[w.id,w.date,w.time,w.kg,d.days.find(x=>x.date===w.date)?.approved===w.id,w.note])]),'text/csv;charset=utf-8');break;
 case 'export-food':download('Mizani-food.csv',csv([['id','date','meal','name','kcal','quantity','unit','protein','carbs','fat','note'],...d.foods.map(f=>[f.id,f.date,f.meal,f.name,f.kcal,f.quantity,f.unit,f.protein,f.carbs,f.fat,f.note])]),'text/csv;charset=utf-8');break;
 case 'persist':toast(await navigator.storage?.persist?.()?'تم تفعيل الاحتفاظ بالتخزين. احتفظ بنسخة احتياطية أيضًا.':'المتصفح لم يمنح الاحتفاظ الدائم؛ استخدم النسخ الاحتياطية.');break;
 case 'reset-data':if(prompt('لحذف سجلات الوزن والطعام والعادات والوصفات من هذا المتصفح فقط، اكتب: حذف')==='حذف'){await store.change(d=>{const p=d.profile;Object.assign(d,emptyData(),{profile:p});});lastUndo=undefined;toast('حُذفت السجلات');render();}break;
}}
async function submit(f:HTMLFormElement){const fd=new FormData(f),s=(key:string)=>String(fd.get(key)??'').trim(),num=(key:string)=>Number(fd.get(key)||0);switch(f.getAttribute('id')){
 case 'preferences-form':{captureDraft();const selected=validatePreferences(customDraft);if(!['system','light','dark'].includes(customTheme))throw Error('المظهر غير صالح');const theme=customTheme;await store.change(d=>{d.preferences=selected;d.profile!.theme=theme;});setChartDefaults();customDraft=null;customDirty=false;toast('حُفظت اختياراتك. ميزاني صار على طريقتك');break;}
 case 'note-form':await store.change(d=>{ensureDay(d,date).note=s('note');});modal.close();toast('حُفظت ملاحظة اليوم');break;

 case 'features-form':{const choices=Object.fromEntries(Object.keys(defaultFeatures()).map(key=>[key,fd.has(key)])) as Features;choices.protein=choices.protein&&choices.calories;await store.change(d=>{d.features=choices;});modal.close();toast('حُفظ تخصيصك؛ سجلاتك باقية');break;}
 case 'profile-form':{const old=store.get().profile,f=features();const p:Profile={name:s('name'),sex:f.calories?s('sex') as Profile['sex']:old?.sex??null,dob:f.calories?s('dob'):old?.dob??null,height:f.calories?num('height'):old?.height??null,startWeight:num('startWeight'),goal:num('goal'),activity:f.calories?num('activity'):old?.activity??1.2,rate:f.calories?num('rate'):old?.rate??.5,manualTdee:f.calories?(s('manualTdee')?num('manualTdee'):null):old?.manualTdee??null,manualTarget:f.calories?(s('manualTarget')?num('manualTarget'):null):old?.manualTarget??null,protein:old?.protein??0,water:old?.water??0,steps:old?.steps??0,weeklyDays:old?.weeklyDays??5,zone:s('zone')||old?.zone||'Asia/Riyadh',theme:(s('theme')||old?.theme||'system') as Profile['theme'],dateFormat:(s('dateFormat')||old?.dateFormat||'ar-SA') as Profile['dateFormat'],reminders:f.reminders};validateData({...store.get(),profile:p});if(f.calories&&estimate(p,currentWeight(store.get())??p.startWeight).warning&&!confirm('الهدف قد يكون منخفضًا أو غير مناسب. هل تريد حفظ إعداداتك اليدوية؟'))return;await store.change(d=>{d.profile=p;if(fd.has('updateToday')){const day=ensureDay(d,today(p.zone)),e=estimate(p,currentWeight(d)!);day.target=e.target;day.tdee=e.tdee;}});date=today(p.zone);toast('حُفظ ملفك');break;}
 case 'weight-form':{
  const opened=logForms.get(f);
  if(!opened||writing)return;
  const id=s('id'),reading:Weight={id:id||crypto.randomUUID(),date:s('date'),time:s('time'),kg:num('kg'),note:s('note')};
  const last=currentWeight(opened,reading.date);
  if(last&&Math.abs(last-reading.kg)>5&&!confirm('القراءة تختلف بأكثر من 5 كجم. هل الرقم صحيح؟'))return;
  await writeLog(opened,{kind:id?'edit':'add',reading,star:fd.has('approved'),repeat:fd.has('repeat')});
  break;
 }
 case 'food-form':{const id=s('id')||crypto.randomUUID(),oldFood=store.get().foods.find(x=>x.id===id),food:Food={id,date:s('date'),meal:s('meal'),name:s('name'),kcal:num('kcal'),quantity:num('quantity'),unit:s('unit'),protein:fd.has('protein')?num('protein'):oldFood?.protein??0,carbs:fd.has('carbs')?num('carbs'):oldFood?.carbs??0,fat:fd.has('fat')?num('fat'):oldFood?.fat??0,note:s('note')};await store.change(d=>{const old=d.foods.find(x=>x.id===id);if(old)ensureDay(d,old.date).complete=false;ensureDay(d,food.date).complete=false;d.foods=d.foods.filter(x=>x.id!==id);d.foods.push(food);});modal.close();toast('حُفظ الطعام');break;}
 case 'goals-form':await store.change(d=>{const p=d.profile!;p.goal=num('goal');for(const key of ['protein','water','steps','weeklyDays'] as const)if(fd.has(key))p[key]=num(key);});toast('حُفظت أهدافك');break;
 case 'day-form':await store.change(d=>{const day=ensureDay(d,date);for(const key of ['target','tdee','water','steps'] as const)if(fd.has(key))day[key]=num(key);day.note=s('note');});modal.close();break;
 case 'copy-form':{const foods=store.get().foods.filter(x=>x.date===s('source')&&(s('meal')==='all'||x.meal===s('meal')));if(!foods.length)throw Error('لا يوجد طعام مطابق في اليوم المختار');await store.change(d=>{ensureDay(d,date).complete=false;d.foods.push(...foods.map(f=>({...f,date,id:crypto.randomUUID()})));});modal.close();toast('نُسخت '+foods.length+' عناصر');break;}
 case 'recipe-form':{if(!recipeIngredients.length)throw Error('أضف مكوّنًا واحدًا على الأقل');const r:Recipe={id:editingRecipe??crypto.randomUUID(),name:s('name'),servings:num('servings'),ingredients:recipeIngredients};await store.change(d=>{d.recipes=d.recipes.filter(x=>x.id!==r.id);d.recipes.push(r);});modal.close();break;}
 case 'import-form':{
  const preview=previews.get(f);
  if(!preview||!modal.open)throw Error('اختر ملفًا أولًا');
  const {file:imported,local,report}=preview;
  const replace=s('mode')==='replace';
  if(!replace&&report.conflicts)throw Error('تعذّر الدمج لوجود تعارضات.');
  if(!confirm(replace?'تأكيد استبدال كل البيانات المحلية بالملف؟ ستفقد البيانات غير الموجودة فيه.':'تأكيد دمج النسخة مع بيانات هذا الجهاز؟'))return;
  await store.change(d=>{
   if(JSON.stringify(d)!==JSON.stringify(local))throw Error('تغيّرت بيانات الجهاز منذ المعاينة. ألغِ العملية واختر الملف مجددًا.');
   if(s('mode')==='replace'){if(imported.preferences===undefined)delete d.preferences;if(imported.features===undefined)delete d.features;Object.assign(d,imported);}else{const combined=merge(emptyData(),d,imported);if(combined.conflicts.length)throw Error('توجد سجلات مختلفة تحمل نفس المعرّف أو إعدادات مختلفة. استخدم الاستبدال بعد تصدير نسخة، أو استورد نسخة مطابقة.');Object.assign(d,combined.data);}
  });
  setChartDefaults();modal.close();toast(replace?'استُبدلت البيانات بالنسخة المختارة':'دُمجت النسخة مع بيانات الجهاز');break;
 }
}}
document.addEventListener('click',e=>{const link=(e.target as Element).closest('a[href^="#"]');if(link&&modal.contains(link))modal.close();const target=(e.target as HTMLElement).closest<HTMLElement>('[data-action]');if(target){e.preventDefault();void action(target).catch(error=>toast(error.message));}});
document.addEventListener('submit',e=>{const f=e.target as HTMLFormElement;e.preventDefault();const btn=f.querySelector<HTMLButtonElement>('button[type="submit"]');if(btn?.disabled)return;if(btn)btn.disabled=true;void submit(f).then(()=>{if(f.id==='import-form'&&!modal.open)lastUndo=undefined;if(!modal.open&&f.id!=='weight-form')render();if(f.id==='features-form'&&document.querySelector('.welcome-flow'))window.scrollTo(0,0);}).catch(error=>{const el=f.querySelector('.form-error');if(el)el.textContent=error.message;else toast(error.message);}).finally(()=>{if(btn)btn.disabled=false;});});
document.addEventListener('change',e=>{const el=e.target as HTMLInputElement;if(el.name==='logMonth'){filterLog(el.value);return;}if(el.closest('#preferences-form'))markDraft();if(el.type==='date'){const display=el.parentElement?.querySelector('.date-value');if(display)display.textContent=dateText(el.value)||'DD / MM / YYYY';}if(el.closest('#features-form')){el.closest('label')?.classList.toggle('chosen',el.checked);if(el.name==='calories'){const protein=el.closest('form')!.querySelector<HTMLInputElement>('[name=protein]')!;protein.disabled=!el.checked;if(!el.checked){protein.checked=false;protein.closest('label')?.classList.remove('chosen');}}}if(el.id==='selected-date'){if(!el.value||el.value>today(store.get().profile?.zone)){el.value=date;return;}date=el.value;month=date.slice(0,7);render();}if(el.id==='moving'||el.id==='plot-goal'){
  if(el.id==='moving')moving=el.checked;else showGoal=el.checked;
  render(el.closest('.trend-panel')?.querySelector<HTMLElement>('.trend-date')?.dataset.id);
  document.getElementById(el.id)?.focus({preventScroll:true});
 }
 if(el.id==='import-file'&&el.files?.[0]){
  const file=el.files[0],request=++previewRequest;
  el.value='';
  void(async()=>{
   if(file.size>1500000)throw Error('النسخة أكبر من الحجم المدعوم (1.5 ميجابايت)');
   const text=await file.text();
   if(!el.isConnected||request!==previewRequest||modal.open)return;
   const imported=validateData(JSON.parse(text));
   const local=store.get(),report=inspectBackup(local,imported);
   open('معاينة النسخة الاحتياطية',form('import-form',previewFields(file.name,imported,report),'تأكيد الدمج'));
   const preview=modal.querySelector<HTMLFormElement>('#import-form')!;
   previews.set(preview,{local,file:imported,report});
   const refresh=()=>updatePreview(preview,local,imported,report);
   preview.onchange=refresh;
   refresh();
   modal.addEventListener('close',()=>{
    previews.delete(preview);
    preview.onchange=null;
    preview.remove();
   },{once:true});
  })().catch(e=>toast(e instanceof SyntaxError?'تعذّرت قراءة ملف JSON. اختر نسخة صالحة.':e.message));
 }
});
document.addEventListener('input',e=>{const el=e.target as HTMLInputElement;if(el.closest('#preferences-form'))markDraft();if(el.id==='food-search'){search=el.value;const pos=el.selectionStart;render();const input=document.querySelector<HTMLInputElement>('#food-search')!;input.focus();input.setSelectionRange(pos,pos);}if(el.id==='history-search'){const q=el.value.trim();document.querySelector('#history-results')!.innerHTML=q?store.get().foods.filter(f=>f.name.includes(q)).slice(-30).reverse().map(f=>`<div class="simple-row"><div><strong>${esc(f.name)}</strong><small>${dateLabel(f.date)} · ${n(f.kcal)} سعرة</small></div>${button('كرر','food-repeat','button secondary small',`data-id="${f.id}"`)}</div>`).join(''):'';}});
window.addEventListener('hashchange',()=>{modal.close();route=location.hash.slice(1)||'home';if(route!=='customize'){customDraft=null;customDirty=false;}search='';logMonth='';render();window.scrollTo(0,0);});
window.addEventListener('datachange',()=>{if(writing)return;if(document.activeElement?.closest('form')){const label=document.querySelector('#save-label');if(label)label.textContent=store.status;return;}render();});
void store.init().then(()=>{storageReady=true;date=today(store.get().profile?.zone);month=date.slice(0,7);const pref=preferences(store.get());setChartDefaults();if(!location.hash&&store.get().profile&&store.get().features){route=landingRoute(pref,features());history.replaceState(null,'','#'+route);}render();initUpdates(toast,()=>customDirty,store.flush);}).catch(e=>{app.innerHTML=`<div class="onboarding panel"><h1>تعذر فتح التخزين المحلي</h1><p>${esc(e.message)}</p><p>افتح التطبيق خارج التصفح الخاص وتأكد من السماح بتخزين بيانات المواقع. لن ندّعي حفظ بياناتك قبل نجاح التخزين.</p></div>`;});

matchMedia('(prefers-color-scheme: dark)').addEventListener('change',()=>{if(!storageReady)return;const profile=store.get()?.profile;
 if(profile){
  applyPresentation(preferences(store.get()),profile.theme);
  const toggle=document.querySelector('[data-action=theme]');
  if(toggle&&profile.theme==='system')toggle.innerHTML=icon(matchMedia('(prefers-color-scheme: dark)').matches?'sun':'moon');
 }const preview=document.querySelector<HTMLElement>('#appearance-preview');if(preview&&customDraft)applyPresentation(customDraft,customTheme,preview);});

document.addEventListener('keydown',e=>{const target=e.target as HTMLElement;if((e.key==='Enter'||e.key===' ')&&target.matches('circle[data-action=chart-detail]')){e.preventDefault();void action(target).catch(error=>toast(error.message));}});
