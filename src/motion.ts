import {trailPoint} from './landscape.ts';
/** One motion layer for the existing synchronous DOM renderer. No data or routing delays. */
const EASE_OUT='cubic-bezier(0.23, 1, 0.32, 1)';
const EASE_MOVE='cubic-bezier(0.77, 0, 0.175, 1)';
const media=matchMedia('(prefers-reduced-motion: reduce)');
type Context={route:string;tab:string};
type Track={key:string;node:HTMLElement;active:HTMLElement;kind:string;selected:string};
type Marker={node:HTMLElement;rect:DOMRect;selected:string};
export type MotionSnapshot={context:Context|null;markers:Map<string,Marker>;rows:Map<string,DOMRect>;period:string;progress:number|null};
let lastContext:Context|null=null;
const animations=new Set<Animation>();
const markers=new Map<string,HTMLElement>();
let resizeFrame=0;

function enabled(){return typeof HTMLElement.prototype.animate==='function'&&typeof HTMLElement.prototype.getAnimations==='function'&&!media.matches&&document.documentElement.dataset.motion!=='reduced'&&document.documentElement.dataset.input!=='keyboard';}
function play(el:Element,frames:Keyframe[],duration:number,easing=EASE_OUT,delay=0){
 if(!enabled())return;
 const animation=el.animate(frames,{duration,easing,delay,fill:'backwards'});
 animations.add(animation);
 void animation.finished.then(()=>animations.delete(animation),()=>animations.delete(animation));
 return animation;
}
export function stepFeedback(input:HTMLInputElement,delta:number){
 if(!enabled())return;
 for(const animation of input.getAnimations())animation.cancel();
 play(input,[{transform:'translateY('+(delta>0?5:-5)+'px)',opacity:.65},{transform:'translateY(0)',opacity:1}],150);
}
function stop(){for(const animation of animations)animation.cancel();animations.clear();}
function visible(el:HTMLElement){return el.getBoundingClientRect().width>0&&el.getBoundingClientRect().height>0;}
function tracks():Track[]{
 const found:Track[]=[];
 function add(key:string,selector:string|HTMLElement|null,activeSelector:string|HTMLElement|null,kind=key){
  const node=typeof selector==='string'?document.querySelector<HTMLElement>(selector):selector;
  const active=typeof activeSelector==='string'?node?.querySelector<HTMLElement>(activeSelector):activeSelector;
  if(node&&active&&visible(node)&&visible(active))found.push({key,node,active,kind,selected:active.dataset.value??active.getAttribute('href')??''});
 }
 add('rail','.sidebar nav','a[aria-current=page]');
 add('dock','.mobile-nav','a[aria-current=page]');
 add('studio','.customize-tabs','button[aria-pressed=true]');
 const groups=[...document.querySelectorAll<HTMLElement>('.segments')];
 add('period',groups.find(el=>el.querySelector('[data-action=range]'))??null,'button.selected');
 add('report-period',groups.find(el=>el.querySelector('[data-action=report-range]'))??null,'button.selected','period');
 add('calendar','.calendar-grid','button.selected');
 const paletteNode=document.querySelector<HTMLElement>('.palette-options');
 add('palette',paletteNode,paletteNode?.querySelector('input:checked')?.closest('.palette-option')?.querySelector<HTMLElement>('.palette-circle')??null);
 const palette=found.find(x=>x.key==='palette');if(palette)palette.selected=palette.active.parentElement!.querySelector<HTMLInputElement>('input')!.value;
 return found;
}
function rowKey(el:HTMLElement){return el.dataset.card??el.dataset.orderKey??'';}
function progressValue(){
 const value=document.querySelector('.trail-marker')?.getAttribute('data-progress');
 return value==null?null:Number(value);
}
function period(){return document.querySelector<HTMLElement>('.segments button.selected')?.dataset.value??'';}

export function captureMotion():MotionSnapshot{
 const snapshot:MotionSnapshot={context:lastContext,markers:new Map(),rows:new Map(),period:period(),progress:progressValue()};
 for(const track of tracks()){
  const node=markers.get(track.key);
  if(node?.isConnected)snapshot.markers.set(track.key,{node,rect:node.getBoundingClientRect(),selected:node.dataset.selected??''});
 }
 for(const el of document.querySelectorAll<HTMLElement>('.reorder-row[data-card],.inline-order-row[data-order-key]'))snapshot.rows.set(rowKey(el),el.getBoundingClientRect());
 return snapshot;
}
function place(track:Track,previous:Marker|undefined,animate:boolean){
 const {node:container,active,key,kind,selected}=track;
 if(getComputedStyle(container).position==='static')container.style.position='relative';
 container.classList.add('has-motion-track');container.dataset.motionTrack=key;
 let marker=markers.get(key);
 if(!marker){marker=document.createElement('span');marker.className='motion-indicator';marker.setAttribute('aria-hidden','true');markers.set(key,marker);}
 marker.dataset.kind=kind;marker.dataset.selected=selected;container.removeAttribute('data-motion-moving');
 // The same marker survives innerHTML replacement; measurements come from its current animated pose.
 container.prepend(marker);
 const bounds=container.getBoundingClientRect(),target=active.getBoundingClientRect();
 const originX=bounds.left+container.clientLeft-container.scrollLeft,originY=bounds.top+container.clientTop-container.scrollTop;
 const x=target.left-originX,y=target.top-originY;
 marker.style.width=target.width+'px';marker.style.height=target.height+'px';
 marker.style.transform=`translate(${x}px, ${y}px)`;
 if(animate&&previous){
  const r=previous.rect,dx=r.left-originX,dy=r.top-originY;
  if(Math.abs(dx-x)>.5||Math.abs(dy-y)>.5||Math.abs(r.width-target.width)>.5||Math.abs(r.height-target.height)>.5){
   const animation=play(marker,[{transform:`translate(${dx}px, ${dy}px) scale(${r.width/target.width}, ${r.height/target.height})`},{transform:`translate(${x}px, ${y}px) scale(1, 1)`}],240,EASE_MOVE);
   if(animation){container.dataset.motionMoving='true';const clear=()=>{if(!marker!.getAnimations().some(a=>a.playState==='running'))container.removeAttribute('data-motion-moving');};void animation.finished.then(clear,clear);}
  }
 }
}
function align(snapshot:MotionSnapshot,animate:boolean){
 const current=tracks(),keys=new Set(current.map(x=>x.key));
 for(const [key,node] of markers)if(!keys.has(key)){node.remove();markers.delete(key);}
 for(const track of current)place(track,snapshot.markers.get(track.key),animate);
}
export function restoreMotion(snapshot:MotionSnapshot,context:Context){
 stop();
 align(snapshot,enabled());
 const routeChanged=snapshot.context?.route!==context.route;
 const tabChanged=context.route==='customize'&&snapshot.context?.tab!==context.tab;
 lastContext=context;
 if(!enabled())return;
 const progress=progressValue();
 if(progress!==null&&(routeChanged||progress!==snapshot.progress)){
  const fill=document.querySelector('.journey-track>i');
  if(fill&&progress>0)play(fill,[{transform:'scaleX('+((snapshot.progress??0)/progress)+')'},{transform:'scaleX(1)'}],260);
  const pointer=document.querySelector('.trail-marker');
  const from=snapshot.progress??0;
  if(pointer&&from!==progress){
   const path=Array.from({length:24},(_,i)=>{
    const [x,y]=trailPoint(from+(progress-from)*i/23);
    return {transform:'translate('+x+'px,'+y+'px)'};
   });
   play(pointer,path,280);
  }
  const marker=document.querySelector('.trail-marker circle');
  if(marker)play(marker,[{transform:'scale(.92)',opacity:0},{transform:'scale(1.35)',opacity:.7},{transform:'scale(1)',opacity:.28}],260);
 }
 if(routeChanged||period()!==snapshot.period){
  for(const line of document.querySelectorAll<SVGPolylineElement>('.reading-line')){
   const length=line.getTotalLength();
   if(length>0)play(line,[{strokeDasharray:String(length),strokeDashoffset:String(length)},{strokeDasharray:String(length),strokeDashoffset:'0'}],260);
  }
 }
 if(routeChanged){
  for(const sun of document.querySelectorAll('.sun-rise'))play(sun,[{transform:'translateY(18px)',opacity:.3},{transform:'translateY(0)',opacity:1}],280);
  for(const birds of document.querySelectorAll('.birds'))play(birds,[{transform:'translate(-15px,7px)',opacity:0},{transform:'translate(0,0)',opacity:1}],280);
  const view=document.querySelector<HTMLElement>('.route-view,.customize-onboarding,.onboarding');
  if(view)play(view,[{opacity:0,transform:'translateY(10px)'},{opacity:1,transform:'translateY(0)'}],200);
  // A short fade follows the content hierarchy, without hiding controls until a timer completes.
  [...document.querySelectorAll<HTMLElement>('.home-card,.route-view>.panel,.route-view>.stats-grid>.stat,.welcome-flow .feature-option')].slice(0,9).forEach((el,i)=>play(el,[{opacity:.25,transform:'translateY(12px)'},{opacity:1,transform:'translateY(0)'}],220,EASE_OUT,i*22));
 }else if(tabChanged){
  const panel=document.querySelector<HTMLElement>('.customize-panel');if(panel)play(panel,[{opacity:.25,transform:'translateY(6px)'},{opacity:1,transform:'translateY(0)'}],160);
 }else{
  for(const el of document.querySelectorAll<HTMLElement>('.reorder-row[data-card],.inline-order-row[data-order-key]')){
   const before=snapshot.rows.get(rowKey(el));if(!before)continue;const after=el.getBoundingClientRect(),x=before.left-after.left,y=before.top-after.top;
   if(Math.abs(x)>.5||Math.abs(y)>.5)play(el,[{transform:`translate(${x}px, ${y}px)`},{transform:'translate(0, 0)'}],180);
  }
  if(snapshot.period!==period()){const chart=document.querySelector('.chart,.bar-chart');if(chart)play(chart,[{opacity:.5},{opacity:1}],160);}
 }
}
/** Update selection without rerendering a draft form (palette, live preview). */
export function refreshMotion(animate=true){const snapshot=captureMotion();stop();align(snapshot,animate&&enabled());}
export function dialogMotion(dialog:HTMLDialogElement,wasOpen:boolean){
 if(!enabled())return;
 if(wasOpen){const content=dialog.querySelector('form,.add-menu-grid,.all-pages,.chart-reading');if(content)play(content,[{opacity:.4},{opacity:1}],140);}
 else if(!CSS.supports('transition-behavior','allow-discrete')){
  const sheet=matchMedia('(max-width:740px)').matches;
  play(dialog,[{opacity:0,transform:sheet?'translateY(100%)':'translateY(8px) scale(.97)'},{opacity:1,transform:'translateY(0) scale(1)'}],sheet?260:220);
 }
}
document.addEventListener('pointerdown',()=>{document.documentElement.dataset.input='pointer';},true);
document.addEventListener('keydown',()=>{if(document.documentElement.dataset.input!=='keyboard'){document.documentElement.dataset.input='keyboard';refreshMotion(false);}},true);
window.addEventListener('resize',()=>{cancelAnimationFrame(resizeFrame);resizeFrame=requestAnimationFrame(()=>refreshMotion(false));});
media.addEventListener('change',()=>refreshMotion(false));

document.addEventListener('toggle',event=>{const details=event.target;if(details instanceof HTMLDetailsElement&&details.open){for(const child of details.children)if(child.tagName!=='SUMMARY')play(child,[{opacity:.4,transform:'translateY(4px)'},{opacity:1,transform:'translateY(0)'}],160);}},true);
