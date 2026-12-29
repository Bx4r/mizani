import {approved,shift,type Data} from './domain.ts';

export const chartRanges=[[7,'أسبوع'],[30,'شهر'],[90,'3 أشهر'],[180,'6 أشهر'],[365,'سنة'],[0,'الكل']] as const;

// Keep the existing day-based ranges. Six months starts just after the
// corresponding day six calendar months ago, clamped to that month's end.
export function rangeStart(end:string,span:number){
 if(!span)return '';
 if(span!==180)return shift(end,1-span);
 const d=new Date(end+'T12:00:00Z');
 const day=d.getUTCDate();
 d.setUTCMonth(d.getUTCMonth()-5,0);
 d.setUTCDate(Math.min(day,d.getUTCDate())+1);
 return d.toISOString().slice(0,10);
}

export function weightSeries(d:Data,end:string,span:number){
 const start=rangeStart(end,span);
 // Only the starred reading for a given date counts. The first visible
 // point still has access to the six preceding calendar days.
 const history=approved(d).filter(w=>w.date<=end);
 const points=[];
 let first=0;
 for(const [i,w] of history.entries()){
   if(w.date<start)continue;
   const since=shift(w.date,-6);
   while(history[first].date<since)first++;
   const count=i-first+1;
   let sum=0;
   for(let j=first;j<=i;j++)sum+=history[j].kg;
   points.push({...w,average:sum/count,count});
 }
 return {start:start||points[0]?.date||end,end,points,hasEarlier:history.length>points.length};
}

export function scaleFor(values:number[]){
 let low=Infinity,high=-Infinity;
 for(const value of values){low=Math.min(low,value);high=Math.max(high,value);}
 const raw=Math.max(0.2,(high-low)/4);
 const unit=10**Math.floor(Math.log10(raw));
 const step=[1,1.5,2,2.5,3,4,5,6,8,10].find(v=>v*unit>=raw)!*unit;
 const bottom=Math.floor(low/step)*step-(high===low?step*2:0);
 const top=Math.max(bottom+step*4,Math.ceil(high/step)*step);
 const ticks=Array.from({length:Math.round((top-bottom)/step)+1},(_,i)=>bottom+step*i);
 return {ticks,y:(kg:number)=>94-88*(kg-bottom)/(top-bottom)};
}

export function periodReadings(d:Data,end:string,span:number){
 const from=rangeStart(end,span);
 const history=approved(d).filter(w=>w.date<=end);
 const current=history.filter(w=>w.date>=from);
 const start=from||current[0]?.date||end;
 const length=1+Math.round((Date.parse(end)-Date.parse(start))/86400000);
 const prevStart=shift(start,-length),prevEnd=shift(start,-1);
 const previous=span?history.filter(w=>w.date>=prevStart&&w.date<start):[];
 const first=current[0],last=current.at(-1);
 const count=d.weights.filter(w=>w.date>=from&&w.date<=end).length;
 const change=current.length>1?last!.kg-first.kg:null;
 const average=(items:typeof current)=>items.length?items.reduce((s,w)=>s+w.kg,0)/items.length:null;
 const nowMean=average(current),prevMean=average(previous);
 const gap=current.length>=2&&previous.length>=2?nowMean!-prevMean!:null;
 return {start,end,length,current,previous,prevStart,prevEnd,first,last,count,change,nowMean,prevMean,gap,latest:history.at(-1)};
}

export type ReadingPeriod=ReturnType<typeof periodReadings>;
export function pairedReadings(period:ReadingPeriod){
 const {current,previous,length}=period;
 const now=new Map(current.map(w=>[w.date,w]));
 const before=new Map(previous.map(w=>[shift(w.date,length),w]));
 return [...new Set([...now.keys(),...before.keys()])].sort().map(date=>({
   date,prevDate:shift(date,-length),now:now.get(date),previous:before.get(date)
 }));
}

