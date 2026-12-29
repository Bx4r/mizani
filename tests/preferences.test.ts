import {test} from 'node:test';
import assert from 'node:assert/strict';
import {defaultPreferences,validatePreferences,preferences,moveItem,visibleCards,visibleActions,mobileRoutes,landingRoute} from '../src/preferences.ts';
import {weightProgress as milestones,defaultFeatures,ensureDay,merge,validateData} from '../src/domain.ts';
import {fixture} from './fixtures.ts';
import {weightChart} from '../src/ui.ts';
import {palettes,preset} from '../src/preferences.ts';

test('Older data gets independent gold defaults without mutating its backup',()=>{
 const d=fixture(),a=preferences(d);assert.equal(a.accent,'gold');a.hiddenCards.push('graph');
 assert(!preferences(d).hiddenCards.includes('graph'));assert.equal(d.preferences,undefined);assert.doesNotThrow(()=>validateData(d));
});
test('Settings survive validation, backup and three-way merge without changing records',()=>{
 const base=fixture(),local=structuredClone(base),remote=structuredClone(base);local.preferences={...defaultPreferences(),accent:'plum',waterStep:500};
 ensureDay(remote,'2026-10-01').note='محفوظ';const result=merge(base,local,remote);
 assert.equal(result.conflicts.length,0);assert.equal(result.data.preferences?.accent,'plum');assert.equal(result.data.days[0].note,'محفوظ');
 const backup=JSON.parse(JSON.stringify(result.data));assert.deepEqual(validateData(backup),backup);
 remote.preferences={...defaultPreferences(),accent:'rose'};assert.equal(merge(base,local,remote).conflicts.length,1);
});
test('Untrusted settings reject arbitrary colors, routes, duplicates and malformed values',()=>{
 for(const patch of [{accent:'url(evil)'},{chartRange:12},{hiddenCards:['oops']},{homeOrder:['goal','goal']},{quickActions:['weight','weight']},{mobileNav:['home','food']},{waterStep:0},{reducedMotion:'yes'},{startPage:'javascript:alert(1)'}]){
  assert.throws(()=>validatePreferences({...defaultPreferences(),...patch}));
 }
 const d=fixture();d.preferences={...defaultPreferences(),accent:'invalid'} as never;assert.throws(()=>validateData(d));
});
test('Keyboard reordering is immutable and stays within boundaries',()=>{
 const a=['a','b','c'];assert.deepEqual(moveItem(a,'b',-1),['b','a','c']);assert.deepEqual(a,['a','b','c']);
 assert.deepEqual(moveItem(a,'a',-1),a);assert.deepEqual(moveItem(a,'c',1),a);assert.deepEqual(moveItem(a,'missing',1),a);
});
test('Disabled features cannot leak through cards, shortcuts, mobile links or startup',()=>{
 const p=defaultPreferences(),f=defaultFeatures();p.quickActions=['weight','food','water','note'];p.mobileNav=['home','food','calendar','settings'];p.startPage='food';
 assert.deepEqual(visibleActions(p,f),['weight','note']);assert.deepEqual(mobileRoutes(p,f),['home','settings']);assert.equal(landingRoute(p,f),'home');
 f.forecast=false;assert(!visibleCards(p,f).includes('forecast'));p.hiddenCards=['goal'];assert(!visibleCards(p,f).includes('goal'));
 f.calories=true;assert(visibleActions(p,f).includes('food'));assert.equal(landingRoute(p,f),'food');
});
test('Milestones follow only approved readings and respond to changed goals',()=>{
 const d=fixture(),end='2026-10-12',progress=()=>milestones(d,end);
 assert.equal(progress().status,'empty');
 const record=(date:string,kg:number,id:string)=>{
  d.weights.push({id,date,time:'08:00',kg,note:''});
  ensureDay(d,date).approved=id;
 };
 record('2026-10-01',90,'first');
 assert.equal(progress().current,0);
 record('2026-10-08',85,'last');
 d.weights.unshift({id:'unapproved',date:'2026-10-08',time:'10:00',kg:70,note:''});
 const original=structuredClone(d.weights);
 assert.equal(progress().current,50);
 assert.deepEqual(progress().marks.map(m=>m.kg),[87.5,85,82.5,80]);
 assert.equal(milestones(d,'2026-09-01').current,null);
 d.profile!.goal=90;assert.equal(progress().status,'same');
 d.profile!.goal=0;assert.equal(progress().status,'invalid');
 d.profile!.goal=95;assert.equal(progress().current,0);
 assert.deepEqual(d.weights,original);
 record('2026-10-09',92.5,'gain');
 assert.equal(progress().current,50);
 record(end,96,'beyond');assert.equal(progress().current,100);
 assert.equal(progress().remaining,0);
});
test('Goal line is optional, includes the actual target and leaves observations unchanged',()=>{
 const d=fixture();d.weights=[{id:'w',date:'2026-10-01',time:'08:00',kg:99,note:''}];ensureDay(d,'2026-10-01').approved='w';const before=structuredClone(d);
 assert(!weightChart(d,'2026-10-12').includes('data-goal-line'));assert(weightChart(d,'2026-10-12',30,true,true).includes('الهدف 80'));assert.deepEqual(d,before);
});
test('All presentation presets are valid, independent settings',()=>{
 for(const name of ['default','calm','insights'])assert.doesNotThrow(()=>validatePreferences(preset(name)));
 assert.deepEqual(visibleCards(preset('calm'),defaultFeatures()),['goal','forecast','graph']);assert(!preset('insights').hiddenCards.length);
});
test('Every palette has readable accent text and button contrast in light and dark mode',()=>{
 const luminance=(hex:string)=>{const rgb=hex.match(/[a-f\d]{2}/gi)!.map(x=>parseInt(x,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);return rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722;};
 const contrast=(a:string,b:string)=>{const x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);};
 for(const [name,,light,dark] of palettes){assert(contrast(light,'#ffffff')>=4.5,name+' light');assert(contrast(dark,'#17243a')>=4.5,name+' dark');}
 assert(contrast('#606f86','#ffffff')>=4.5);assert(contrast('#b2bdd0','#17243a')>=4.5);
});

test('New Arabic font is optional and existing explicit device-font preferences remain unchanged',()=>{
 const d=fixture();d.preferences={...defaultPreferences(),font:'system'};assert.equal(preferences(validateData(d)).font,'system');
 assert.equal(defaultPreferences().font,'plex');for(const font of ['plex','system','tahoma','arial'] as const)assert.doesNotThrow(()=>validatePreferences({...defaultPreferences(),font}));
});
