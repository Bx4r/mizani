import {test} from 'node:test';
import assert from 'node:assert/strict';
import {age,approved,csv,dayStats,ensureDay,estimate,merge,period,shift,today,trend,validateData,weightMean} from '../src/domain.ts';
import {rangeStart,scaleFor,weightSeries} from '../src/weight-series.ts';
import {fixture,profile} from './fixtures.ts';
test('Mifflin male/female, age and manual overrides',()=>{assert.equal(age('1990-10-12','2026-10-11'),35);const e=estimate(profile,100,'2026-01-01');assert.equal(e.bmr,1950);assert.equal(e.tdee,2340);assert.equal(estimate({...profile,sex:'female'},100,'2026-01-01').bmr,1784);assert.equal(estimate({...profile,manualTdee:2700,manualTarget:2100},100).deficit,600);});
test('Automatic targets clamp low calories and aggressive deficits',()=>{const e=estimate({...profile,startWeight:45,height:150,rate:1},45);assert.ok(e.target>=1500);assert.ok(e.deficit<=750);assert.ok(estimate({...profile,manualTarget:600},100).warning);});
test('Riyadh date rolls over independently of host timezone',()=>{assert.equal(today('Asia/Riyadh',new Date('2026-10-11T21:30:00Z')),'2026-10-12');assert.equal(shift('2024-03-01',-1),'2024-02-29');assert.equal(shift('2026-01-01',-1),'2025-12-31');});
test('Only one approved daily weight contributes; missing dates excluded',()=>{const d=fixture();d.weights=[{id:'a',date:'2026-10-01',time:'08:00',kg:100,note:''},{id:'b',date:'2026-10-01',time:'10:00',kg:103,note:''},{id:'c',date:'2026-10-03',time:'08:00',kg:98,note:''}];ensureDay(d,'2026-10-01').approved='a';ensureDay(d,'2026-10-03').approved='c';assert.equal(weightMean(d,'2026-10-07'),99);assert.equal(approved(d).length,2);assert.equal(weightMean(d,'2026-09-30'),null);});
test('Deficit differs from food-target remainder; incomplete days excluded',()=>{const d=fixture(),day=ensureDay(d,'2026-10-01');day.tdee=2500;day.target=2000;d.foods=[{id:'f',date:day.date,meal:'غداء',name:'وجبة',kcal:1900,quantity:1,unit:'حصة',protein:20,carbs:10,fat:5,note:''}];assert.equal(dayStats(d,day.date).deficit,600);assert.equal(dayStats(d,day.date).remaining,100);assert.equal(period(d,day.date).average,null);day.complete=true;assert.equal(period(d,day.date).average,600);assert.equal(period(d,day.date).count,1);});
test('Historical targets remain frozen when the profile changes',()=>{const d=fixture(),day=ensureDay(d,'2026-10-01'),old=day.target;d.profile!.manualTarget=2800;assert.equal(ensureDay(d,'2026-10-01').target,old);assert.equal(ensureDay(d,'2026-10-02').target,2800);});
test('Merge combines independent devices and flags conflicting writes',()=>{const base=fixture(),a=structuredClone(base),b=structuredClone(base);ensureDay(a,'2026-10-01');ensureDay(b,'2026-10-02');assert.equal(merge(base,a,b).data.days.length,2);a.profile!.name='A';b.profile!.name='B';const m=merge(base,a,b);assert.equal(m.conflicts.length,1);assert.equal(merge(base,a,b,{'profile:profile':'remote'}).data.profile!.name,'B');});
test('Concurrent delete versus edit preserved as a conflict',()=>{const base=fixture();ensureDay(base,'2026-10-01');const a=structuredClone(base),b=structuredClone(base);a.days=[];b.days[0].note='تعديل';const m=merge(base,a,b);assert.equal(m.conflicts.length,1);assert.equal(merge(base,a,b,{'days:2026-10-01':'remote'}).data.days[0].note,'تعديل');});
test('Round-trip backup valid, malformed dates, duplicate ids and dangling references rejected',()=>{const d=fixture();assert.deepEqual(validateData(JSON.parse(JSON.stringify(d))),d);const bad=structuredClone(d);bad.weights=[{id:'x',date:'2026-02-30',time:'08:00',kg:100,note:''}];assert.throws(()=>validateData(bad));const day=ensureDay(d,'2026-10-01');day.approved='missing';assert.throws(()=>validateData(d));});
test('Invalid zone, non-finite values and underage profiles rejected',()=>{assert.throws(()=>validateData({...fixture(),profile:{...profile,zone:'invalid'}}));assert.throws(()=>validateData({...fixture(),profile:{...profile,height:NaN}}));assert.throws(()=>validateData({...fixture(),profile:{...profile,dob:'2020-01-01'}}));});
test('CSV prevents spreadsheet formulas and preserves quotes',()=>{assert.match(csv([['=1+1','a"b','مرحبا']]),/'=1\+1/);assert.match(csv([['a"b']]),/a""b/);});
test('Trend requires distributed observations and detects multiweek plateau',()=>{const d=fixture();assert.equal(trend(d,'2026-10-11'),null);for(let i=0;i<24;i++){const date=shift('2026-10-11',-i);d.weights.push({id:'w'+i,date,time:'08:00',kg:100,note:''});ensureDay(d,date).approved='w'+i;}assert.equal(trend(d,'2026-10-11')!.plateau,true);});

test('Weight chart counts one starred value per calendar day, even before the visible range',()=>{
 const d=fixture(),end='2024-03-06';
 const add=(id:string,offset:number,kg:number,star=true)=>{
  const date=shift(end,offset);
  d.weights.push({id,date,time:'08:00',kg,note:''});
  if(star)ensureDay(d,date).approved=id;
 };
 add('today',0,79);add('old',-7,105);add('leap',-6,81);add('later',1,110);
 add('other',-6,125,false);add('unstarred',-2,120,false);add('prior',-12,85);
 const before=structuredClone(d),series=weightSeries(d,end,7);
 assert.deepEqual(series.points.map(p=>[p.id,p.count,p.average]),[['leap',3,(85+105+81)/3],['today',2,80]]);
 assert.equal(series.hasEarlier,true);
 assert.deepEqual(weightSeries(d,end,0).points.slice(-2),series.points);
 assert.deepEqual(d,before);
});
test('Chart windows include the end date, clamp six months and do not invent days',()=>{
 const d=fixture(),end='2024-08-31';
 assert.deepEqual([7,30,90,180,365,0].map(span=>rangeStart(end,span)),['2024-08-25','2024-08-02','2024-06-03','2024-03-01','2023-09-02','']);
 assert.equal(rangeStart('2025-02-28',180),'2024-08-29');
 assert.equal(rangeStart('2025-08-31',180),'2025-03-01');
 assert.equal(weightSeries(d,end,0).points.length,0);
 d.weights=[{id:'one',date:'2024-02-29',time:'08:00',kg:75.4,note:''}];
 assert.equal(weightSeries(d,end,0).points.length,0);
 ensureDay(d,'2024-02-29').approved='one';
 assert.deepEqual(weightSeries(d,end,180),{start:'2024-03-01',end,points:[],hasEarlier:true});
 assert.equal(weightSeries(d,end,365).points[0].average,75.4);
 const flat=scaleFor([75.4,75.4]),goal=scaleFor([75.4,60]);
 assert.ok(flat.y(75.4)>0&&flat.y(75.4)<100);
 assert.ok(goal.y(75.4)>=0&&goal.y(75.4)<goal.y(60)&&goal.y(60)<=100);
});
