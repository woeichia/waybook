export type MapsActivityKind='search'|'route';
export type MapsActivityState={kind:MapsActivityKind;total?:number;processed?:number};
const active=new Map<number,MapsActivityState>();
const listeners=new Set<()=>void>();
let nextId=0;let snapshot:MapsActivityState|null=null;
function notify(){const all=Array.from(active.values());snapshot=all.find(a=>a.kind==='route'&&a.total!==undefined)??all.find(a=>a.kind==='route')??all[0]??null;listeners.forEach(fn=>fn());}
export const subscribeMapsActivity=(fn:()=>void)=>{listeners.add(fn);return ()=>{listeners.delete(fn);};};
export const getMapsActivity=()=>snapshot;
export function startMapsActivity(kind:MapsActivityKind,total?:number){
  const id=++nextId;active.set(id,{kind,...(total!==undefined?{total,processed:0}:{})});notify();
  return {progress(processed:number){const a=active.get(id);if(a){active.set(id,{...a,processed});notify();}},finish(){if(active.delete(id))notify();}};
}
export async function withMapsActivity<T>(kind:MapsActivityKind,work:()=>Promise<T>):Promise<T>{const job=startMapsActivity(kind);try{return await work();}finally{job.finish();}}
export function clearMapsActivities(){active.clear();notify();}
