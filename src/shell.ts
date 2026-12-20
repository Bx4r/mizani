import {defaultFeatures,today,type Data,type Features} from './domain.ts';
import {mobileRoutes,preferences} from './preferences.ts';
import {button,dateControl,esc,icon} from './ui.ts';

export const nav=[['home','الرئيسية','home'],['weight','الوزن','weight'],['food','الطعام','food'],['reports','الإحصائيات','chart'],['calendar','السجل','calendar'],['goals','الأهداف','target'],['customize','التخصيص','tune'],['settings','الإعدادات','settings']];
const names:Record<string,string>={home:'ملخّص يومك',weight:'سجل الوزن',food:'الطعام والسعرات',reports:'إحصائياتك',calendar:'سجلك اليومي',goals:'أهدافك',customize:'تخصيص ميزاني',settings:'الإعدادات'};
export function visibleNavigation(f:Features){
 return nav.filter(([id])=>id!=='food'||f.calories).filter(([id])=>id!=='reports'||f.reports).filter(([id])=>id!=='calendar'||f.calendar);
}
export function navigationSheet(f:Features,route:string){
 return `<nav class="all-pages" aria-label="كل صفحات التطبيق">${visibleNavigation(f).map(([id,label,ic])=>
   `<a href="#${id}" ${route===id?'aria-current="page"':''}><span class="option-symbol">${icon(ic)}</span><strong>${label}</strong>${icon('arrow')}</a>`
 ).join('')}</nav>`;
}
export function brand(){
 return '<span class="brand-mark" aria-hidden="true"></span><span>ميزاني<small>MIZANI</small></span>';
}

// Adapted from Next Shadcn Admin Dashboard's header, grouped navigation and user footer.
export function renderShell(d:Data,date:string,route:string,content:string,privateMode:boolean,status:string){
 const p=d.profile!,pref=preferences(d),items=visibleNavigation(d.features??defaultFeatures());
 const now=today(p.zone);
 const humanDate=new Intl.DateTimeFormat(p.dateFormat,{calendar:'gregory',weekday:'long',month:'long',day:'numeric',timeZone:'UTC'}).format(new Date(date+'T12:00Z'));
 const mobile=mobileRoutes(pref,d.features!).map(key=>items.find(x=>x[0]===key)!).filter(Boolean);
 const link=([id,label,ic]:string[])=>`<a href="#${id}" class="nav-item ${route===id?'active':''}" ${route===id?'aria-current="page"':''}>${icon(ic)}<span>${label}</span></a>`;
 const dark=p.theme==='dark'||(p.theme==='system'&&matchMedia('(prefers-color-scheme: dark)').matches);
 const title=route==='home'&&date===now?`أهلًا${p.name?'، '+esc(p.name):' بك'}`:names[route];
 return `<aside class="sidebar">
   <a class="brand" href="#home" aria-label="ميزاني، الرئيسية">${brand()}</a>
   <nav aria-label="القائمة الرئيسية">
    <span class="nav-section-label">المتابعة</span>
    ${items.map(item=>(item[0]==='customize'?'<span class="nav-section-label">مساحتي</span>':'')+link(item)).join('')}
   </nav>
   <div class="rail-bottom">
    ${pref.motivation?`<div class="sidebar-note">${icon('spark')}<p>قراءة واحدة ما تحكي القصة كاملة. تابع اتجاهك على مدى الأسابيع.</p></div>`:''}
    <a class="user-chip" href="#settings"><span class="avatar">${esc(Array.from(p.name||'م')[0])}</span>
     <div><strong>${esc(p.name||'ملفي الشخصي')}</strong><small>الملف والإعدادات</small></div>${icon('arrow')}</a>
   </div>
 </aside>
 <main id="main-content" tabindex="-1">
  <header class="topbar">
   <div class="topbar-identity">
    ${button(icon('menu'),'navigation-menu','icon-button menu-trigger','aria-label="فتح كل الصفحات"')}
    <a class="mobile-brand" href="#home"><span class="brand-mark" aria-hidden="true"></span>ميزاني</a>
   </div>
   <div class="page-heading">
    <h1>${title}</h1>
    <div class="page-date">
     <label class="date-picker">${icon('calendar')}<span class="heading-date-label">${humanDate}</span>${dateControl('selected-date',date,`aria-label="اليوم المحدد" id="selected-date" max="${now}"`)}${icon('down')}</label>
     ${date!==now?button('اليوم','date','text-button',`data-value="${now}"`):''}
    </div>
   </div>
   <div class="top-actions">
    <span class="sync-chip"><i class="save-dot"></i><span id="save-label">${esc(status)}</span></span>
    ${button(icon(privateMode?'eye-off':'eye'),'privacy','icon-button',`aria-label="${privateMode?'إظهار الأرقام':'إخفاء الأرقام مؤقتًا'}" aria-pressed="${privateMode}" title="خصوصية الشاشة"`)}
    ${button(icon(dark?'sun':'moon'),'theme','icon-button','aria-label="تغيير المظهر" title="تغيير المظهر"')}
    ${button(icon('plus')+'<span>تسجيل</span>','add-menu','button header-record','aria-label="إضافة سجل"')}
   </div>
  </header>
  <div class="content"><div class="route-view">${content}</div>
   <footer><span>${icon('shield')} بياناتك محفوظة على جهازك</span><a href="#customize">${icon('tune')} تخصيص الواجهة</a></footer>
  </div>
 </main>
 <nav class="mobile-nav" aria-label="قائمة الجوال">${mobile.map(link).join('')}</nav>`;
}
