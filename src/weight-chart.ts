import {comparison,connectComparison,summary} from './weight-period.ts';
import {chartRanges,scaleFor,weightSeries,periodReadings} from './weight-series.ts';
import {type Data} from './domain.ts';
import {button,dateLabel,dateText,empty,esc,icon,n} from './ui.ts';

type Point=Pick<ReturnType<typeof weightSeries>['points'][number],'kg'|'average'|'count'|'time'>;
const kg=(value:number)=>'<bdi dir="ltr">'+n(value,2)+'</bdi> <small>كجم</small>';
function difference(point:Point){
 const diff=Math.round((point.kg-point.average)*100)/100;
 return diff===0?'تساوي المتوسط':kg(Math.abs(diff))+(diff>0?' فوق المتوسط':' تحت المتوسط');
}
function stats(point:Point,moving:boolean){
 return `<div class="trend-stat"><span><i class="sample-dot"></i>القراءة</span><strong>${kg(point.kg)}</strong></div>
 ${moving?`<div class="trend-stat"><span><i class="sample-line"></i>متوسط 7 أيام</span><strong>${kg(point.average)}</strong></div>`:''}
 <div class="trend-diff"><span>${moving?difference(point):'قراءة معتمدة'}</span><small>${moving?'أيام القياس '+point.count+' من 7':esc(point.time)}</small></div>`;
}
export function readingDetails(d:Data,id:string|undefined,moving:boolean){
 const w=d.weights.find(w=>w.id===id);
 if(!w)return '';
 const point=weightSeries(d,w.date,1).points[0];
 if(!point||point.id!==id)return '';
 return `<div class="chart-reading"><span>${dateLabel(w.date)} · <bdi>${esc(w.time)}</bdi></span>
 <strong>${kg(w.kg)}</strong>
 ${moving?`<div class="reading-summary">متوسط 7 أيام <strong>${kg(point.average)}</strong><br>${difference(point)}<br><small>أيام القياس ${point.count} من 7</small></div>`:''}
 ${w.note?`<p>${esc(w.note)}</p>`:''}${button('تعديل القراءة','weight-edit','button',`data-id="${esc(w.id)}"`)}</div>`;
}

export function chartPanel(d:Data,date:string,span:number,moving:boolean,goal:boolean,page:'home'|'weight'|'reports',compare=false){
 const period=page==='home'?null:periodReadings(d,date,span);
 const target=goal?d.profile?.goal:undefined;
 const comparing=compare&&period&&span!==0;
 const views=period&&span?`<div class="period-switch" role="group" aria-label="طريقة العرض">
  ${button(icon('chart')+' الاتجاه','chart-view','','data-value="trend" aria-pressed="'+!comparing+'"')}
  ${button(icon('change')+' مقارنة','chart-view','','data-value="compare" aria-pressed="'+!!comparing+'"')}
 </div>`:'';
 const title=page==='weight'?'تطور الوزن':'اتجاه الوزن';
 const controls=chartRanges.map(([v,label])=>button(label,'range',span===v?'selected':'',`data-value="${v}" aria-pressed="${span===v}"`)).join('');
 return `<section class="panel trend-panel" aria-label="${title}">
  <div class="trend-header"><h2>${icon('chart')}${title}</h2>
  ${page==='home'?`<a href="#weight" class="text-button">سجل الوزن ${icon('arrow')}</a>`:button(icon('plus')+' تسجيل وزن','weight-add','button summary-add','type="button"')}</div>
  <div class="segments trend-filters" role="group" aria-label="فترة الرسم">${controls}</div>
  ${period?summary(period,target):''}
  ${views}
  <div class="trend-body private-value">${comparing?comparison(period,target):weightChart(d,date,span,moving,goal)}</div>
  <div class="trend-options">
   <label ${comparing?'hidden':''}><input type="checkbox" id="moving" ${moving?'checked':''}>متوسط 7 أيام</label>
   <label><input type="checkbox" id="plot-goal" ${goal?'checked':''}>خط الهدف${goal&&d.profile?`<b class="private-value">${kg(d.profile.goal)}</b>`:''}</label>
  </div>
 </section>`;
}

export function weightChart(d:Data,end:string,span=30,moving=true,showGoal=false){
 const {points,start,hasEarlier}=weightSeries(d,end,span);
 if(!points.length){
   const unapproved=d.weights.some(w=>w.date<=end&&(!span||w.date>=start));
   return empty(unapproved?'اختر قراءة معتمدة':hasEarlier?'ما فيه قياسات في هذه الفترة':'ابدأ بأول قراءة',
     unapproved?'اضغط النجمة بجانب القياس في سجل الوزن ليظهر هنا.':hasEarlier?'وسّع الفترة لعرض قياساتك السابقة.':'سجّل وزنك لتتابع تغيّره مع الوقت.',
     unapproved?'<a href="#weight" class="text-button">سجل الوزن</a>':hasEarlier?button('كل القراءات','range','button secondary','data-value="0"'):button('سجّل وزنك','weight-add','button small'));
 }
 const goal=showGoal?d.profile?.goal:undefined;
 const {ticks,y}=scaleFor([...points.map(p=>p.kg),...(moving?points.map(p=>p.average):[]),...(goal===undefined?[]:[goal])]);
 const first=Date.parse(start),duration=Date.parse(end)-first;
 const x=(date:string)=>duration?100*(Date.parse(date)-first)/duration:50;
 const last=points.at(-1)!;
 const coords=points.map(p=>({...p,x:x(p.date),y:y(p.kg),ay:y(p.average)}));
 const focus=coords.at(-1)!;
 // The faint line only joins adjacent days. Separate average segments when
 // the two seven-day windows no longer share any observations.
 function path(avg:boolean){
   return coords.map((p,i)=>{
     const adjacent=i>0&&Date.parse(p.date)-Date.parse(coords[i-1].date)<=(avg?6:1)*86400000;
     return (adjacent?'L':'M')+p.x.toFixed(3)+' '+(avg?p.ay:p.y).toFixed(3);
   }).join(' ');
 }
 const tickCount=duration===0?1:duration<=86400000*3?2:5;
 const dates=Array.from({length:tickCount},(_,i)=>{
   const fraction=tickCount===1 ? 0.5 : i/(tickCount-1);
   const stamp=new Date(first+Math.round(duration*fraction/86400000)*86400000).toISOString().slice(0,10);
   return `<time datetime="${stamp}" style="left:${x(stamp)}%" dir="ltr">${duration>=364*86400000?dateText(stamp).slice(5):dateText(stamp).slice(0,7)}</time>`;
 }).join('');
 const format=new Intl.NumberFormat('en-US',{maximumFractionDigits:2});
 const dots=coords.map((p,i)=>`<circle data-action="chart-detail" data-id="${esc(p.id)}" data-index="${i}" data-day="${p.date}" data-time="${esc(p.time)}" data-kg="${p.kg}" data-mean="${p.average}" data-count="${p.count}" data-y="${p.ay}"
   cx="${p.x}%" cy="${p.y}%" r="${points.length>100?1.8:3.6}" role="button" tabindex="${p===focus?0:-1}"
   aria-label="${dateText(p.date)}، ${format.format(p.kg)} كجم${moving?'، المتوسط '+format.format(p.average)+' كجم':''}، عرض القراءة"/>`).join('');
 return `<div class="trend-stats">${stats(last,moving)}</div>
 <div class="chart trend-chart" dir="ltr">
  <div class="trend-plot">
   <span class="trend-unit">كجم</span>
   ${ticks.map(v=>`<div class="trend-grid" style="top:${y(v)}%"><span>${n(v,2)}</span></div>`).join('')}
   <svg class="trend-lines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
    ${goal!==undefined?`<g data-goal-line><title>الهدف ${n(goal,2)} كجم</title><path class="trend-target" d="M0 ${y(goal)} H100"/></g>`:''}
    <path class="trend-daily" d="${path(false)}"/>
    ${moving?`<path class="trend-mean" d="${path(true)}"/>`:''}
   </svg>
   <svg class="trend-points" role="group" aria-label="القراءات المعتمدة بالكيلوجرام، استخدم الأسهم للتنقل">
    <line class="trend-guide" x1="${focus.x}%" x2="${focus.x}%" y1="0" y2="100%"/>
    ${moving?coords.map((p,i)=>(i>0&&p.count>1)||coords[i+1]?.count>1?'':`<circle class="mean-single" cx="${p.x}%" cy="${p.ay}%" r="5"/>`).join(''):''}
    ${dots}
    <circle class="trend-ring" cx="${focus.x}%" cy="${focus.y}%" r="7"/>
    ${moving?`<circle class="mean-focus" cx="${focus.x}%" cy="${focus.ay}%" r="5"/>`:''}
   </svg>
   <div class="trend-dates">${dates}</div>
  </div>
 </div>
 <div class="trend-navigation">
   <button type="button" aria-label="القراءة السابقة" data-step="-1" ${points.length===1?'disabled':''}>${icon('arrow')}</button>
   <button type="button" data-action="chart-detail" data-id="${esc(last.id)}" class="trend-date">${dateLabel(last.date)}</button>
   <button type="button" aria-label="القراءة التالية" data-step="1" disabled>${icon('arrow')}</button>
 </div>
 <span class="trend-sr" aria-live="polite"></span>`;
}

export function connectChart(privateMode:boolean,selectedId?:string){
 const body=document.querySelector<HTMLElement>('.trend-body');
 if(!body)return;
 body.toggleAttribute('inert',privateMode);
 const pair=body.querySelector<HTMLElement>('.pair-plot');
 if(pair&&!privateMode)return connectComparison(pair);
 const plot=body.querySelector<SVGSVGElement>('.trend-points');
 if(!plot||privateMode)return;
 const dots=[...plot.querySelectorAll<SVGCircleElement>('circle[data-index]')];
 const xs=dots.map(dot=>parseFloat(dot.getAttribute('cx')!));
 const date=body.querySelector<HTMLButtonElement>('.trend-date')!;
 const prev=body.querySelector<HTMLButtonElement>('[data-step="-1"]')!;
 const next=body.querySelector<HTMLButtonElement>('[data-step="1"]')!;
 const ring=plot.querySelector('.trend-ring')!;
 const mean=plot.querySelector('.mean-focus');
 const guide=plot.querySelector('.trend-guide')!;
 let index=dots.length-1;
 function select(i:number,keyboard=false){
   if(i<0||i>=dots.length||index===i)return;
   dots[index].setAttribute('tabindex','-1');
   index=i;
   const dot=dots[i],data=dot.dataset,x=xs[i]+'%';
   dot.setAttribute('tabindex','0');
   if(keyboard)dot.focus({preventScroll:true});
   guide.setAttribute('x1',x);guide.setAttribute('x2',x);
   ring.setAttribute('cx',x);ring.setAttribute('cy',dot.getAttribute('cy')!);
   mean?.setAttribute('cx',x);mean?.setAttribute('cy',data.y+'%');
   date.innerHTML=dateLabel(data.day!);
   date.dataset.id=data.id;
   prev.disabled=!i;next.disabled=i===dots.length-1;
   const summary=body!.querySelector<HTMLElement>('.trend-stats')!;
   summary.innerHTML=stats({kg:Number(data.kg),average:Number(data.mean),count:Number(data.count),time:data.time!},!!mean);
   body!.querySelector('.trend-sr')!.textContent=dateText(data.day!)+' '+summary.innerText;
 }
 if(selectedId)select(dots.findIndex(dot=>dot.dataset.id===selectedId));
 prev.onclick=()=>select(index-1);
 next.onclick=()=>select(index+1);
 plot.addEventListener('keydown',e=>{
   const to=({ArrowLeft:index-1,ArrowRight:index+1,Home:0,End:dots.length-1} as Record<string,number>)[e.key];
   if(typeof to==='number'){e.preventDefault();select(to,true);}
 });
 function nearest(e:PointerEvent){
   const bounds=plot!.getBoundingClientRect();
   const x=(e.clientX-bounds.left)*100/bounds.width;
   let lo=0,hi=xs.length-1;
   while(lo<hi){const mid=(lo+hi)>>1;if(xs[mid]<x)lo=mid+1;else hi=mid;}
   select(lo&&x-xs[lo-1]<xs[lo]-x?lo-1:lo);
 }
 let down:number|undefined,drag=false;
 plot.addEventListener('pointerdown',e=>{
   if(!e.isPrimary)return;
   down=e.clientX;drag=false;nearest(e);
 });
 plot.addEventListener('pointermove',e=>{
   if(!e.isPrimary)return;
   if(down!==undefined&&Math.abs(e.clientX-down)>5)drag=true;
   if(e.pointerType==='mouse'||drag)nearest(e);
 });
 plot.addEventListener('pointerleave',()=>{down=undefined;});
 plot.addEventListener('pointercancel',()=>{down=undefined;});
 plot.addEventListener('pointerup',()=>{down=undefined;});
 plot.addEventListener('click',e=>{
   if(drag){e.stopPropagation();drag=false;}
   else if(e.target instanceof SVGCircleElement&&e.target.dataset.index!==undefined)select(Number(e.target.dataset.index));
 });
}
