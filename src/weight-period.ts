import {summaryLayout,type Metric} from './summary-layout.ts';
import {pairedReadings,scaleFor,type ReadingPeriod} from './weight-series.ts';
import {dateLabel,dateText,icon,n} from './ui.ts';

function kg(value:number|null){
 return value===null?'لا توجد قراءة':`<bdi dir="ltr">${n(value,2)}</bdi> <small>كجم</small>`;
}
function change(value:number){
 const amount=Number(value.toFixed(2));
 return amount===0?'دون تغيّر':kg(Math.abs(amount))+(amount>0?' أعلى':' أقل');
}
const dates=(a:string,b:string)=>`<span class="period-dates">${dateLabel(a)} <span>إلى</span> ${dateLabel(b)}</span>`;

export function summary(p:ReadingPeriod,goal?:number){
 const {first,last,current,latest}=p;
 const distance=goal!==undefined&&latest?Math.abs(goal-latest.kg):undefined;
 const visible=summaryLayout();
 const cards:Record<Metric,string>={
  latest:`<div class="period-head">${icon('weight')} ${last?'آخر قياس معتمد':'أحدث وزن معتمد'}</div>
   <strong>${latest?kg(latest.kg):'لا توجد قراءة'}</strong>
   <div>${latest?dateLabel(latest.date):'ابدأ بتسجيل وزنك'}${!last&&latest?' · قبل الفترة':''}</div>
   ${distance!==undefined?`<div class="period-distance">${icon('target')} ${distance===0?'عند الهدف':kg(distance)+(latest!.kg>goal!?' فوق الهدف':' تحت الهدف')}</div>`:''}`,
  first:`<span>${icon('calendar')} أول قياس معتمد</span><strong>${first?kg(first.kg):'لا توجد قراءة'}</strong>${first?dateLabel(first.date):''}`,
  change:`<span>${icon('change')} التغيّر حتى آخر قياس</span><strong>${p.change!==null?change(p.change):'يلزم يوم آخر'}</strong>${last&&p.change!==null?dateLabel(last.date):'<small>يبدأ الفرق من يومين معتمدين</small>'}`,
  count:`<span>${icon('chart')} عدد القياسات</span><strong>${p.count}</strong><small>أيام معتمدة ${current.length} من ${p.length}</small>`
 };
 const empty=!visible.length?'كل البطاقات مخفية. اختر «تخصيص الملخص» لإظهارها.':
  !current.length?p.count?'اعتمد قراءة بالنجمة من سجل الوزن لتظهر في الملخص.':
  latest?'لا توجد قياسات في هذه الفترة. وسّع الفترة أو سجّل وزنك.':'ابدأ من «تسجيل وزن» لعرض أول قراءة في ملخصك.':'';
 return `<section class="period-summary" aria-label="ملخص الفترة">
  <div class="period-scope"><h3>ملخص الفترة</h3>${dates(p.start,p.end)}
   <button type="button" data-action="summary-edit" aria-haspopup="dialog">${icon('tune')} تخصيص الملخص</button>
  </div>
  ${empty?`<p class="summary-empty">${empty}</p>`:`<div class="period-values private-value" data-count="${visible.length}">
   ${visible.map(key=>`<div data-metric="${key}" class="${key==='latest'?'period-lead':'period-stat'}">${cards[key]}</div>`).join('')}
  </div>`}
 </section>`;
}

export function comparison(p:ReadingPeriod,goal?:number){
 const pairs=pairedReadings(p);
 const legend=(previous:boolean)=>{
  const items=previous?p.previous:p.current;
  const mean=previous?p.prevMean:p.nowMean;
  return `<div class="pair-key"><span><i></i>${previous?'متوسط السابقة':'متوسط المحددة'}</span>
   <strong>${kg(mean)}</strong><small>أيام القياس ${items.length} من ${p.length}</small>
   ${previous?dates(p.prevStart,p.prevEnd):dates(p.start,p.end)}</div>`;
 };
 const message=p.gap==null?'نحتاج إلى يومين معتمدين على الأقل في كل فترة لعرض فرق المتوسطين.':
   Math.abs(p.gap)<.005?'المتوسطان متساويان':change(p.gap)+' من السابقة';
 const header=`<div class="pair-top" aria-label="متوسطات الوزن">${legend(false)}${legend(true)}
  <div class="pair-delta">${icon('mean')}<div><span>فرق المتوسطين</span><strong>${message}</strong></div></div></div>`;
 if(!pairs.length)return header+'<p class="pair-empty">ما فيه قراءات معتمدة في الفترتين. جرّب فترة أطول.</p>';
 const {ticks,y}=scaleFor([...p.current,...p.previous].map(w=>w.kg).concat(goal===undefined?[]:[goal]));
 const x=(date:string)=>100*(Date.parse(date)-Date.parse(p.start))/86400000/(p.length-1);
 const series=(key:'now'|'previous')=>{
  let path='',dots='',last=0;
  for(const item of pairs){
   const w=item[key];
   if(!w)continue;
   const day=Date.parse(w.date),left=x(item.date),top=y(w.kg);
   path+=(day-last===86400000&&path?'L':'M')+left.toFixed(3)+' '+top.toFixed(3)+' ';
   last=day;
   dots+=`<circle cx="${left}%" cy="${top}%" r="${pairs.length>80?1.85:3.7}"/>`;
  }
  return `<svg class="trend-lines pair-${key}" viewBox="0 0 100 100" preserveAspectRatio="none"><path d="${path}"/></svg>
    <svg class="pair-${key}">${dots}</svg>`;
 };
 const latest=pairs.length-1;
 const probes=pairs.map(item=>`<i data-x="${x(item.date)}" data-date="${item.date}" data-prev="${item.prevDate}" data-now="${item.now?.kg??''}" data-old="${item.previous?.kg??''}"></i>`).join('');
 const labels=[0,.5,1].map((fraction,i)=>{
  const day=new Date(Date.parse(p.start)+Math.round(fraction*(p.length-1))*86400000).toISOString().slice(0,10);
  return `<time style="left:${x(day)}%" dir="ltr">${p.length>=365?dateText(day).slice(5):dateText(day).slice(0,7)}</time>`;
 }).join('');
 return `${header}<div class="chart trend-chart pair-chart" dir="ltr">
   <div class="trend-plot pair-plot" tabindex="0" role="slider" aria-label="مقارنة الأيام المتناظرة" aria-describedby="pair-tip" aria-valuemin="1" aria-valuemax="${pairs.length}" aria-valuenow="${latest+1}">
    <div aria-hidden="true" class="pair-layers">
    <span class="trend-unit">كجم</span>
    ${ticks.map(v=>`<div class="trend-grid" style="top:${y(v)}%"><span>${n(v,2)}</span></div>`).join('')}
    ${goal===undefined?'':`<svg class="trend-lines"><line data-goal-line class="trend-target" x1="0" x2="100%" y1="${y(goal)}%" y2="${y(goal)}%"/></svg>`}
    ${series('previous')}${series('now')}
    <span class="pair-guide"></span>${probes}
    <div class="trend-dates">${labels}</div></div>
   </div></div>
   <div class="trend-navigation pair-nav">
    <button type="button" aria-label="اليوم المسجل السابق" data-scrub="-1">${icon('arrow')}</button>
    <div id="pair-tip" dir="rtl" role="tooltip"></div>
    <button type="button" aria-label="اليوم المسجل التالي" data-scrub="1">${icon('arrow')}</button>
   </div>
   <p class="pair-note">حرّك المؤشر أو المس الرسم لمقارنة اليوم بنظيره.</p>
   <span class="trend-sr" aria-live="polite"></span>`;
}

export function connectComparison(plot:HTMLElement){
 const body=plot.closest<HTMLElement>('.trend-body')!;
 const points=[...plot.querySelectorAll<HTMLElement>('[data-x]')].map(el=>el.dataset);
 const guide=plot.querySelector<HTMLElement>('.pair-guide')!;
 const tip=body.querySelector<HTMLElement>('#pair-tip')!;
 const buttons=body.querySelectorAll<HTMLButtonElement>('[data-scrub]');
 let index=-1;
 function select(i:number,announce=false){
  if(index===i||i<0||i>=points.length)return;
  index=i;
  const {x,date,prev,now,old}=points[i];
  const line=(label:string,value:string|undefined,day:string)=>`<span><b>${label}</b>${dateLabel(day)}<strong>${value?kg(Number(value)):'بلا قياس'}</strong></span>`;
  guide.style.left=x+'%';
  tip.innerHTML=line('المحددة',now,date!)+line('السابقة',old,prev!);
  const text=tip.innerText.replace(/\s+/g,' ');
  plot.setAttribute('aria-valuenow',String(index+1));plot.setAttribute('aria-valuetext',text);
  if(announce)body.querySelector('.trend-sr')!.textContent=text;
  buttons[0].disabled=!i;buttons[1].disabled=i===points.length-1;
 }
 buttons.forEach(b=>b.onclick=()=>select(index+Number(b.dataset.scrub),true));
 plot.onkeydown=e=>{
  const to=({ArrowLeft:index-1,ArrowDown:index-1,ArrowRight:index+1,ArrowUp:index+1,Home:0,End:points.length-1} as Record<string,number>)[e.key];
  if(typeof to==='number'){e.preventDefault();select(to);}
 };
 const scrub=(e:PointerEvent)=>{
  if(!e.isPrimary)return;
  const rect=plot.getBoundingClientRect(),x=(e.clientX-rect.left)*100/rect.width;
  let best=0;
  for(let i=1;i<points.length;i++)if(Math.abs(Number(points[i].x)-x)<Math.abs(Number(points[best].x)-x))best=i;
  select(best);
 };
 plot.onpointerdown=scrub;
 plot.onpointermove=e=>{if(e.pointerType==='mouse'||e.buttons)scrub(e);};
 select(points.length-1);
}
