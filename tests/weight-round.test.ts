import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ensureDay,shift,validateData} from '../src/domain.ts';
import {changeLog,undoLog} from '../src/weight-log.ts';
import {periodReadings,pairedReadings} from '../src/weight-series.ts';
import {fixture} from './fixtures.ts';

const date='2024-03-04';
function setup(){
 const d=fixture();
 for(const [offset,kg] of [[0,82],[-6,83],[-7,84],[-11,81]]){
  const w={id:'d'+offset,date:shift(date,offset),time:'08:00',kg,note:''};
  ensureDay(d,w.date).approved=w.id;d.weights.push(w);
 }
 return d;
}

test('Two equal calendar windows, leap day, missing pairs, repeats and incomplete samples',()=>{
 const d=fixture();
 assert.equal(periodReadings(d,date,7).latest,undefined);
 const data=setup();
 data.weights.unshift({...data.weights[0],kg:110,id:'extra',time:'15:30'});
 const before=structuredClone(data),p=periodReadings(data,date,7);
 assert.deepEqual([p.count,p.change,p.first?.kg,p.last?.kg,p.nowMean,p.prevMean,p.gap],[3,-1,83,82,82.5,82.5,0]);
 assert.deepEqual(pairedReadings(p).map(row=>[row.now?.kg,row.previous?.kg]),[[83,undefined],[undefined,81],[82,84]]);
 const months=periodReadings(data,'2024-08-31',180);
 assert.equal(months.start,'2024-03-01');
 assert.equal(shift(months.prevStart,months.length),months.start);
 assert.equal(months.gap,null);assert.equal(months.change,null);
 const later=periodReadings(data,shift(date,10),7);
 assert.equal(later.count,0);assert.equal(later.latest?.kg,82);assert.equal(later.change,null);
 assert.deepEqual(data,before);
});

test('Undo moves, changes of approval and deletions restore the same order and existing day data',()=>{
 const data=setup();
 ensureDay(data,date).water=1200;
 const old=structuredClone(data),w=data.weights[0];
 for(const action of [
  {kind:'edit',star:true,repeat:false,reading:{...w,date:shift(date,-6),note:'ملاحظة'}},
  {kind:'edit',star:false,repeat:false,reading:{...w,date:shift(date,-3)}},
  {kind:'delete',reading:w}
 ] as const){
  const undo=changeLog(data,old,action);
  validateData(data);undoLog(data,undo);assert.deepEqual(data,old);
 }
 const other={...w,id:'new',time:'19:00'};
 data.weights.push(other);
 const both=structuredClone(data);
 const undo=changeLog(data,both,{kind:'star',reading:other});
 assert.equal(data.days[0].approved,'new');
 undoLog(data,undo);assert.deepEqual(data,both);
});

test('Reject stale changes and invalid data, preserve other dates when undoing',()=>{
 const d=setup(),before=structuredClone(d),w=d.weights[0];
 const edit={kind:'edit',reading:{...w,kg:79},star:true,repeat:false} as const;
 for(const reading of [{...w,kg:NaN},{...w,date:'2024-02-30'},{...w,time:'25:00'},{...w,date:'2999-01-01'}]){
  assert.throws(()=>changeLog(d,before,{...edit,reading}));
 }
 const undo=changeLog(d,before,edit);
 assert.throws(()=>changeLog(d,before,edit));
 d.days[0].water=250;
 assert.throws(()=>undoLog(d,undo));
 assert.equal(d.days[0].water,250);
 assert.equal(d.weights[0].kg,79);
 d.days[0].water=0;d.days[1].note='تغيير آخر';
 undoLog(d,undo);
 assert.equal(d.days[1].note,'تغيير آخر');assert.deepEqual(d.weights,before.weights);
});
