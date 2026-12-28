import {type Data,type Features} from './domain.ts';

export const cardOptions=[['goal','الوزن والهدف','weight'],['stats','أرقامك المختصرة','chart'],['graph','الرسم البياني','chart'],['forecast','موعد الوصول المتوقع','target'],['weekly','ملخص الأسبوع','calendar'],['milestones','محطات رحلتك','target'],['calories','السعرات الحرارية','food'],['habits','الماء والخطوات والبروتين','drop'],['food','آخر وجباتك','food']] as const;
export type HomeCard=typeof cardOptions[number][0];
export const actionOptions=[['weight','تسجيل وزن','weight'],['food','إضافة طعام','food'],['water','إضافة ماء','drop'],['note','ملاحظة اليوم','calendar'],['backup','نسخة احتياطية','settings']] as const;
export type QuickAction=typeof actionOptions[number][0];
export const routeOptions=[['home','الرئيسية'],['weight','الوزن'],['food','الطعام'],['reports','الإحصائيات'],['calendar','السجل'],['goals','الأهداف'],['customize','التخصيص'],['settings','الإعدادات']] as const;
export type Route=typeof routeOptions[number][0];
export const palettes=[['gold','ذهبي','#936318','#e5bd75'],['navy','كحلي','#243f70','#a8c4f0'],['blue','أزرق','#2555a1','#a9c8ff'],['plum','بنفسجي','#6c4085','#d9b5ed'],['rose','وردي','#963e63','#f3b6cf'],['sand','رملي','#805b2b','#e4c394']] as const;
export type Preferences={
 scenery?:'auto'|'sunset'|'coast'|'dusk'|'plain';
 accent:typeof palettes[number][0];density:'comfortable'|'compact';font:'plex'|'system'|'tahoma'|'arial';fontSize:'normal'|'large';corners:'soft'|'square';
 reducedMotion:boolean;motivation:boolean;homeOrder:HomeCard[];hiddenCards:HomeCard[];quickActions:QuickAction[];mobileNav:Route[];startPage:Route;
 chartRange:7|30|90|365|0;chartSixMonths?:true;chartAverage:boolean;chartGoal:boolean;waterStep:250|500;
};
export function defaultPreferences():Preferences{return {
 scenery:'auto',accent:'gold',density:'comfortable',font:'plex',fontSize:'normal',corners:'soft',reducedMotion:false,motivation:true,
 homeOrder:['goal','forecast','stats','graph','weekly','milestones','calories','habits','food'],hiddenCards:['weekly','milestones'],quickActions:['weight'],mobileNav:['home','weight','reports','customize','settings'],startPage:'home',
 chartRange:30,chartAverage:true,chartGoal:false,waterStep:250
};}
const includes=(values:readonly unknown[],value:unknown)=>values.includes(value);
function validList(value:unknown,allowed:readonly string[],min=0,max=allowed.length):value is string[]{return Array.isArray(value)&&value.length>=min&&value.length<=max&&new Set(value).size===value.length&&value.every(x=>allowed.includes(x));}
export function validatePreferences(input:unknown):Preferences{
 if(!input||typeof input!=='object')throw Error('خيارات العرض غير صالحة');const p=input as Preferences;
 const cards=cardOptions.map(x=>x[0]),routes=routeOptions.map(x=>x[0]);
 if(Array.isArray(p.mobileNav)&&p.mobileNav.length>5)throw Error('اختر خمس وجهات كحد أقصى لقائمة الجوال');
 if(p.scenery!==undefined&&!includes(['auto','sunset','coast','dusk','plain'],p.scenery))throw Error('منظر البطاقة غير صالح');
 if(!includes(palettes.map(x=>x[0]),p.accent)||!includes(['comfortable','compact'],p.density)||!includes(['plex','system','tahoma','arial'],p.font)||!includes(['normal','large'],p.fontSize)||!includes(['soft','square'],p.corners)||
 ![p.reducedMotion,p.motivation,p.chartAverage,p.chartGoal].every(x=>typeof x==='boolean')||!includes([7,30,90,365,0],p.chartRange)||(p.chartSixMonths!==undefined&&p.chartSixMonths!==true)||!includes([250,500],p.waterStep)||!includes(routes,p.startPage)||
 !validList(p.homeOrder,cards,cards.length)||!validList(p.hiddenCards,cards)||!validList(p.quickActions,actionOptions.map(x=>x[0]))||!validList(p.mobileNav,routes,2,5)||!p.mobileNav.includes('home')||!p.mobileNav.includes('settings'))throw Error('خيارات العرض غير صالحة');
 return structuredClone(p);
}
// v3.1 rejects unfamiliar chartRange values on import. Keep its annual
// fallback in the backup and make the six-month view an optional preference.
export const chartPeriod=(p:Preferences)=>p.chartRange===365&&p.chartSixMonths?180:p.chartRange;
export function setChartPeriod(p:Preferences,period:number){
 if(period===180){p.chartRange=365;p.chartSixMonths=true;}
 else {p.chartRange=period as Preferences['chartRange'];delete p.chartSixMonths;}
}
export const preferences=(d:Data):Preferences=>d.preferences?structuredClone(d.preferences):defaultPreferences();
export function moveItem<T>(items:readonly T[],key:T,direction:-1|1):T[]{const out=[...items],from=out.indexOf(key),to=from+direction;if(from>=0&&to>=0&&to<out.length)[out[from],out[to]]=[out[to],out[from]];return out;}
export function routeEnabled(route:Route,f:Features){return (route!=='food'||f.calories)&&(route!=='reports'||f.reports)&&(route!=='calendar'||f.calendar);}
export function cardEnabled(card:HomeCard,f:Features){switch(card){case 'graph':return f.weightGraph;case 'forecast':return f.forecast;case 'calories':case 'food':return f.calories;case 'habits':return f.water||f.steps||f.protein;default:return true;}}
export const visibleCards=(p:Preferences,f:Features)=>p.homeOrder.filter(x=>!p.hiddenCards.includes(x)&&cardEnabled(x,f));
export const visibleActions=(p:Preferences,f:Features)=>p.quickActions.filter(x=>x!=='food'||f.calories).filter(x=>x!=='water'||f.water);
export const mobileRoutes=(p:Preferences,f:Features)=>p.mobileNav.filter(x=>routeEnabled(x,f));
export const landingRoute=(p:Preferences,f:Features)=>routeEnabled(p.startPage,f)?p.startPage:'home';

export function preset(name:string):Preferences{
 const p=defaultPreferences();
 if(name==='calm'){p.hiddenCards=cardOptions.map(x=>x[0]).filter(x=>!['goal','graph','forecast'].includes(x));p.motivation=false;p.quickActions=['weight'];}
 if(name==='insights'){p.hiddenCards=[];p.homeOrder=moveItem(p.homeOrder,'weekly',-1);p.quickActions=['weight','note','backup'];p.chartGoal=true;}
 return p;
}
