import {emptyData,validateData,type Data} from './domain.ts';
type State={data:Data;[key:string]:unknown};
let db:IDBDatabase;let state:State;
export let status='محفوظ على هذا الجهاز';
const broadcast=new BroadcastChannel('mizani-updates');
function notify(){window.dispatchEvent(new Event('datachange'));}
function req<T>(r:IDBRequest<T>):Promise<T>{return new Promise((resolve,reject)=>{r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});}
async function persist(){const tx=db.transaction('state','readwrite');tx.objectStore('state').put(structuredClone(state),'current');await new Promise<void>((resolve,reject)=>{tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);});broadcast.postMessage('update');}
async function reload(){const saved=await req(db.transaction('state').objectStore('state').get('current'));if(saved)state=saved;}
const locked=<T>(fn:()=>Promise<T>)=>navigator.locks?navigator.locks.request('mizani-state',fn):fn();
export async function init(){db=await new Promise((resolve,reject)=>{const r=indexedDB.open('mizani',1);r.onupgradeneeded=()=>r.result.createObjectStore('state');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});await reload();if(!state){state={data:emptyData()};await persist();}broadcast.onmessage=()=>{void locked(async()=>{await reload();notify();});};}
export const flush=async()=>await locked(async()=>{await req(db.transaction('state').objectStore('state').getKey('current'));});
export const get=()=>state.data;
export async function change(fn:(d:Data)=>void){await locked(async()=>{await reload();const next=structuredClone(state.data);fn(next);validateData(next);const old=structuredClone(state);state.data=next;try{await persist();}catch(e){state=old;throw Error('تعذر الحفظ على الجهاز؛ تحقق من مساحة التخزين وصدّر نسخة.');}status='محفوظ على هذا الجهاز';notify();});}
export async function clearLocal(){await locked(async()=>{state={data:emptyData()};await persist();notify();});}
