import {approved,dayStats,mean,shift,type Data} from './domain.ts';
export const esc=(s:unknown)=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
export const n=(v:number|null|undefined,d=0)=>v==null?'—':new Intl.NumberFormat('en-US',{maximumFractionDigits:d}).format(v);
export const icons:Record<string,string>={moon:'M21 13a9 9 0 0 1-10-10 9 9 0 1 0 10 10Z',down:'m6 9 6 6 6-6',mean:'M4 18V9m5 9V5m5 13v-7m5 7V3',change:'M3 6l7 7 4-4 7 8m-6 0h6v-6',menu:'M4 6h16M4 12h16M4 18h16',tune:'M4 7h6m4 0h6M4 17h10m4 0h2M10 4v6M14 14v6',spark:'m12 3 2.6 6.4L21 12l-6.4 2.6L12 21l-2.6-6.4L3 12l6.4-2.6L12 3Z',shield:'M12 3 4 6v6c0 5 8 9 8 9s8-4 8-9V6l-8-3Zm-4 9 3 3 5-5',eye:'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7ZM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6','eye-off':'M3 3l18 18M10 5.2C16.8 3.5 22 12 22 12s-1.5 3-4.4 5M6.5 6.5C3.5 9 2 12 2 12s3.5 7 10 7c1.4 0 2.7-.3 3.8-.8M10 10a3 3 0 0 0 4 4',home:'M3 11 12 3l9 8M5 10v11h5v-6h4v6h5V10',weight:'M5 5h14l2 16H3L5 5ZM8 8a5 5 0 0 1 8 0M12 8l2-2',food:'M5 3v7M8 3v7M2 3v7q3 4 6 0M5 13v8M18 3v18M18 3q-7 6 0 9',chart:'M4 3v17h17M7 15l4-5 4 2 5-7',calendar:'M5 5h14v16H5ZM8 3v4M16 3v4M5 10h14',settings:'M9 3h6l1 3 3 1 2 5-2 5-3 1-1 3H9l-1-3-3-1-2-5 2-5 3-1 1-3ZM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8',plus:'M12 5v14M5 12h14',arrow:'M18 12H6M11 7l-5 5 5 5',check:'m5 12 4 4L19 6',cloud:'M6 18a4 4 0 1 1-1-8 7 7 0 0 1 14-1 5 5 0 0 1-1 9M9 13l3-3 3 3M12 10v11',sun:'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8M12 2v2M12 20v2M2 12h2M20 12h2',target:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10M12 11v2',drop:'M12 3C8 9 5 12 5 15a7 7 0 0 0 14 0c0-3-3-6-7-12Z'};
export const icon=(name:string)=>`<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${icons[name]??icons.target}"/></svg>`;
export const button=(label:string,action:string,cls='button',extra='')=>`<button class="${cls}" data-action="${action}" ${extra}>${label}</button>`;
export const empty=(title:string,text:string,action='')=>`<div class="empty">${icon('target')}<h3>${title}</h3><p>${text}</p>${action}</div>`;
export function dateText(value:string){if(!/^\d{4}-\d{2}-\d{2}$/.test(value))return '';return value.slice(8)+' / '+value.slice(5,7)+' / '+value.slice(0,4);}
export const dateLabel=(value:string)=>`<bdi dir="ltr" class="date-text">${esc(dateText(value))}</bdi>`;
export function dateControl(name:string,value:unknown='',attrs=''){return `<span class="date-control"><span class="date-value" dir="ltr">${dateText(String(value??''))||'DD / MM / YYYY'}</span><input name="${name}" type="date" lang="en-GB" dir="ltr" value="${esc(value)}" ${attrs}></span>`;}
export function field(label:string,name:string,value:unknown='',type='text',attrs=''){return `<label class="field"><span>${label}</span>${type==='date'?dateControl(name,value,attrs):`<input name="${name}" type="${type}" value="${esc(value)}" ${attrs}>`}</label>`;}
export function select(label:string,name:string,values:[string,string][],value:unknown){return `<label class="field"><span>${label}</span><select name="${name}">${values.map(([v,l])=>`<option value="${esc(v)}" ${String(value)===v?'selected':''}>${l}</option>`).join('')}</select></label>`;}
export const note=(label:string,name:string,value='')=>`<label class="field full"><span>${label}</span><textarea name="${name}" maxlength="500" rows="2">${esc(value)}</textarea></label>`;
function metricIcon(label:string){
 if(/أسبوع|شهري|تغير|التغير/.test(label))return 'change';
 if(/قراءة|أيام/.test(label))return 'calendar';
 if(/متوسط/.test(label))return 'mean';
 if(/وزن/.test(label))return 'weight';
 if(/سعر|وجبة|بروتين/.test(label))return 'food';
 return 'chart';
}
// Next Shadcn MetricCards: icon, label, tabular value and context.
export const card=(label:string,value:string,sub:string,cls='')=>`<article class="stat ${cls}"><span><i aria-hidden="true">${icon(cls==="mean"?"mean":cls==="change"?"change":cls==="count"?"calendar":metricIcon(label))}</i>${label}</span><strong>${value}</strong><small>${sub}</small></article>`;
export function weightChart(d:Data,end:string,span=30,moving=true,showGoal=false){
 const history=approved(d).filter(w=>w.date<=end);
 const start=span===0?'':shift(end,1-span);
 const points=history.filter(w=>w.date>=start);
 if(!points.length)return empty('كل قراءة توضح الصورة','أضف أول قراءة ليظهر تطور وزنك هنا.',button('سجّل وزنك','weight-add','button small'));
 const minDate=Date.parse(points[0].date),maxDate=Date.parse(points.at(-1)!.date);
 // Keep the average of the previous six days in range even at the first visible point.
 const byDate=new Map(history.map(entry=>[entry.date,entry.kg]));
 const averages=moving?points.map(point=>{
   const values:number[]=[];
   for(let offset=0;offset<7;offset++){
     const kg=byDate.get(shift(point.date,-offset));
     if(kg!==undefined)values.push(kg);
   }
   return mean(values)!;
 }):[];
 const bounds=[...points.map(p=>p.kg),...averages,...(showGoal&&d.profile?[d.profile.goal]:[])];
 const min=Math.min(...bounds)-1,max=Math.max(...bounds)+1;const x=(date:string)=>maxDate===minDate?370:45+(Date.parse(date)-minDate)/(maxDate-minDate)*650,y=(v:number)=>190-(v-min)/(max-min)*160;const line=points.map(p=>`${x(p.date)},${y(p.kg)}`).join(' ');
 const avg=averages.map((value,i)=>`${x(points[i].date)},${y(value)}`).join(' ');
 return `<div class="chart" dir="rtl"><svg direction="ltr" viewBox="0 0 740 235" role="group" aria-label="تطور الوزن بالكيلوجرام"><defs><linearGradient id="area" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="var(--accent)" stop-opacity=".27"/><stop offset="1" stop-color="var(--accent)" stop-opacity="0"/></linearGradient></defs>${[0,1,2,3].map(i=>{const v=min+(max-min)*i/3;return `<line x1="40" y1="${y(v)}" x2="700" y2="${y(v)}" stroke="var(--line)" stroke-dasharray="4 5"/><text x="4" y="${y(v)+4}" fill="var(--muted)" font-size="11">${n(v,1)}</text>`;}).join('')}${showGoal&&d.profile?`<g data-goal-line><line x1="45" x2="695" y1="${y(d.profile.goal)}" y2="${y(d.profile.goal)}" stroke="var(--accent)" stroke-dasharray="3 5" opacity=".65"/><text x="690" y="${y(d.profile.goal)-7}" text-anchor="end" fill="var(--accent)" font-size="11">الهدف ${n(d.profile.goal,1)}</text></g>`:''}<polygon points="${x(points[0].date)},200 ${line} ${x(points.at(-1)!.date)},200" fill="url(#area)"/><polyline class="reading-line" points="${line}" fill="none" stroke-linejoin="round" stroke-linecap="round" stroke="var(--accent)" stroke-width="3"/>${moving?`<polyline points="${avg}" fill="none" stroke="var(--gold)" stroke-width="2" stroke-dasharray="6 4"/>`:''}${points.map(p=>`<circle cx="${x(p.date)}" cy="${y(p.kg)}" r="${p===points.at(-1)?6:4}" fill="var(--surface)" stroke="var(--accent)" stroke-width="2" tabindex="0" role="button" data-action="chart-detail" data-id="${esc(p.id)}" aria-label="${esc(dateText(p.date))}، ${p.kg} كيلوجرام؛ عرض القراءة"><title>${esc(dateText(p.date))} · ${p.kg} كجم</title></circle>`).join('')}${points.length===1?`<text x="370" text-anchor="middle" y="225" fill="var(--muted)" font-size="13">${dateText(points[0].date)}</text>`:`<text x="45" y="225" fill="var(--muted)" font-size="13">${dateText(points[0].date)}</text><text x="695" text-anchor="end" y="225" fill="var(--muted)" font-size="13">${dateText(points.at(-1)!.date)}</text>`}</svg></div><p class="chart-touch-hint">اسحب الرسم أفقيًا للتفاصيل، واضغط على أي نقطة لعرض قراءتها.</p><div class="legend"><span>● الوزن المعتمد</span>${moving?'<span class="gold">┄ متوسط 7 أيام</span>':''}${showGoal?'<span>┄ الوزن المستهدف</span>':''}<small>اضغط على نقطة لعرض القراءة</small></div>`;}
export function calorieChart(d:Data,end:string,span=7){const buckets=span>90?12:span>14?Math.ceil(span/7):span;const bucketSize=span>90?30:span>14?7:1;return `<div class="bar-chart">${Array.from({length:buckets},(_,i)=>{const last=shift(end,-(buckets-i-1)*bucketSize);const days=d.days.filter(day=>day.complete&&day.date<=last&&day.date>=shift(last,1-bucketSize));const kcal=mean(days.map(day=>dayStats(d,day.date).kcal)),target=mean(days.map(day=>day.target))??1;return `<div class="bar-column" title="${last}: ${kcal===null?'غير مكتمل':n(kcal)+' سعرة؛ الهدف '+n(target)}"><span class="bar-value">${kcal===null?'—':n(kcal)}</span><div class="bar-track"><i style="height:${kcal===null?0:Math.min(100,kcal/Math.max(target*1.3,kcal)*100)}%"></i><b style="bottom:${Math.min(100,target/Math.max(target*1.3,kcal??0)*100)}%"></b></div><small>${last.slice(5)}</small></div>`;}).join('')}</div><p class="hint">الأعمدة: ${bucketSize===1?'سعرات اليوم':'متوسط الأيام المكتملة في الفترة'} · الخط: هدف الأكل · الأيام الناقصة مستبعدة.</p>`;}
