import { normalizedCalculated559, type CalculatedRoute559 } from './routeCommit559';
import type {ItineraryDay,ItineraryStop,TravelRoute,FoodOption} from '../types/itinerary';
import {edges} from './branchRoutes';
import {routeDisplay} from './liveRouteDisplay552';
import {startMapsActivity} from './mapsActivity555';
import {parseRange,stay,buffer,formatTime,scheduleDay} from './durationSchedule';
import {calculateLeg,applyLocation,type Place,type Mode} from './mapsLocalPreview';
const key=(a:string,b:string)=>JSON.stringify([a,b]);
const touching=(r:TravelRoute,id:string)=>r.fromEventId===id||r.toEventId===id;
const loc=(s:ItineraryStop,o:FoodOption):ItineraryStop=>({...s,title:o.name,mapQuery:o.mapQuery,locationName:o.name,localPlaceId:o.localPlaceId,localQuery:o.localQuery});
export function optionRouteMode(r:TravelRoute|undefined,fallback?:Mode):Mode|undefined {
 const list=r?.transportModes??(r?.transportMode?[r.transportMode]:[]);
 if(list.some(m=>['mrt','bus','train','hsr','ferry'].includes(m)))return 'mrt';
 if(list.length&&list.every(m=>m==='walking'))return 'walking';
 if(r?.transportMode==='taxi'||r?.transportMode==='charter'||r?.transportMode==='car')return r.transportMode;
 return fallback;
}
const active=(s:ItineraryStop)=>!s.foodOptions?.length||!!s.selectedFoodOptionId;
const resolved=(s:ItineraryStop)=>{const o=s.foodOptions?.find(x=>x.id===s.selectedFoodOptionId);return o?loc(s,o):s;};
function adjacent(day:ItineraryDay,id:string){return edges(day).filter(e=>e.fromEventId===id||e.toEventId===id).map(e=>({a:day.stops.find(s=>s.id===e.fromEventId)!,b:day.stops.find(s=>s.id===e.toEventId)!}));}
function visible(day:ItineraryDay,s:ItineraryStop){return !(day.optionalGroups??[]).some(g=>g.eventIds.includes(s.id)&&g.selectedEventId!==s.id);}
// For a duration-only insertion, a known incoming leg can determine its outgoing departure.
// Do not guess an arrival when an optional predecessor or its route is unresolved.
function departureStop(day:ItineraryDay,stop:ItineraryStop,routes:TravelRoute[]):ItineraryStop{
 if(parseRange(stop.time)||stop.schedule?.fixedStart)return stop;
 const inbound=adjacent(day,stop.id).filter(({a,b})=>b.id===stop.id&&active(a)&&visible(day,a));
 if(inbound.length!==1)return stop;
 const a=inbound[0].a, prior=parseRange(a.time),duration=stay(stop),r=routes.find(r=>r.fromEventId===a.id&&r.toEventId===stop.id);
 if(!prior||duration===null||!r||r.durationMinutes==null||!Number.isFinite(r.durationMinutes)||r.durationMinutes<0)return stop;
 const start=prior.end+Math.ceil(r.durationMinutes)+buffer(stop),end=start+duration;
 return end<1440?{...stop,time:`${formatTime(start)} – ${formatTime(end)}`} :stop;
}
function incomingFirst(day:ItineraryDay,id:string){return adjacent(day,id).sort((a,b)=>Number(b.b.id===id)-Number(a.b.id===id));}
export async function previewConfirmed(day:ItineraryDay,stop:ItineraryStop,place:Place,inMode:Mode,outMode:Mode){const routes:TravelRoute[]=[];const failures:string[]=[];for(const {a,b} of incomingFirst(day,stop.id)){const other=a.id===stop.id?b:a;if(!active(other)||!visible(day,other))continue;try{routes.push(await calculateLeg(a.id===stop.id?departureStop(day,a,routes):resolved(a),b.id===stop.id?b:resolved(b),b.id===stop.id?inMode:outMode,day.date,place,stop.id));}catch(e){failures.push(`${a.title} → ${b.title}：${String(e)}`);}}return {routes,failures};}
// Only incident edges are refreshed; retain every unrelated option route and event ID.
export async function refreshInserted(day:ItineraryDay,stop:ItineraryStop,place:Place,preview:TravelRoute[],inMode:Mode,outMode:Mode){
 const valid=new Set(edges(day).map(e=>key(e.fromEventId,e.toEventId)));
 const pairs=incomingFirst(day,stop.id);const failures:string[]=[];const pendingRouteModes={...day.pendingRouteModes};const main:TravelRoute[]=[];const optionRoutes=new Map<string,TravelRoute[]>();
 for(const {a,b} of pairs){const other=a.id===stop.id?b:a;const mode=b.id===stop.id?inMode:outMode;
  if(other.foodOptions?.length){for(const o of other.foodOptions){const aa=a.id===other.id?loc(a,o):departureStop(day,a,main),bb=b.id===other.id?loc(b,o):b;try{const cached=other.selectedFoodOptionId===o.id?preview.find(r=>r.fromEventId===a.id&&r.toEventId===b.id):undefined;const r=cached??await calculateLeg(aa,bb,mode,day.date,place,stop.id);const k=key(other.id,o.id);optionRoutes.set(k,[...(optionRoutes.get(k)??[]),r]);if(other.selectedFoodOptionId===o.id)main.push(r);}catch(e){failures.push(`${aa.title} → ${bb.title}：${String(e)}`);}}}
  else{try{main.push(preview.find(r=>r.fromEventId===a.id&&r.toEventId===b.id)??await calculateLeg(a.id===stop.id?departureStop(day,a,main):a,b,mode,day.date,place,stop.id));}catch(e){failures.push(`${a.title} → ${b.title}：${String(e)}`);}}
 }
 for(const {a,b} of pairs){pendingRouteModes[key(a.id,b.id)]=b.id===stop.id?inMode:outMode;}
 const clean=(r:TravelRoute)=>valid.has(key(r.fromEventId,r.toEventId))&&!touching(r,stop.id);
 const base={...day,pendingRouteModes,travelRoutes:(day.travelRoutes??[]).filter(clean),stops:day.stops.map(s=>{const incoming=pairs.some(p=>p.b.id===s.id),outgoing=pairs.some(p=>p.a.id===s.id);return {...s,...(outgoing?{transitToNext:''}:{}),...(incoming?{schedule:{...s.schedule,travelFromPreviousMinutes:undefined}}:{}),...(s.foodOptions?{foodOptions:s.foodOptions.map(o=>({...o,routes:[...o.routes.filter(clean),...(optionRoutes.get(key(s.id,o.id))??[])]}))}:{})};})};
 return {day:applyLocation(base,stop,place,main),failures};
}
// Preview only: a failed/missing leg must not stop restaurant selection.
export function selectPreviewFood(day:ItineraryDay,id:string,optionId:string):ItineraryDay{
 const stop=day.stops.find(s=>s.id===id),o=stop?.foodOptions?.find(x=>x.id===optionId);if(!stop||!o)throw Error('找不到餐廳選項');
 const pairs=adjacent(day,id),valid=new Set(pairs.map(p=>key(p.a.id,p.b.id)));
 // Food-to-food edges need distinct IDs on BOTH ends, not supported by the original FoodOption schema.
 const routes=o.routes.filter(r=>valid.has(key(r.fromEventId,r.toEventId))&&!pairs.some(p=>key(p.a.id,p.b.id)===key(r.fromEventId,r.toEventId)&&(p.a.id===id?p.b:p.a).foodOptions?.length));
 return {...day,travelRoutes:[...(day.travelRoutes??[]).filter(r=>!touching(r,id)),...routes],stops:day.stops.map(s=>{let n=s.id===id?{...loc(s,o),selectedFoodOptionId:o.id}:s;const out=pairs.some(p=>p.a.id===s.id),inc=pairs.some(p=>p.b.id===s.id);const rr=routes.filter(r=>r.fromEventId===s.id),ii=routes.filter(r=>r.toEventId===s.id);if(out)n={...n,transitToNext:rr.length===1?rr[0].notes??'':''};if(inc)n={...n,schedule:{...n.schedule,travelFromPreviousMinutes:ii.length===1?ii[0].durationMinutes??undefined:undefined}};return n;})};
}

// Retry only missing routes with a known, previously selected transport mode.
// An unknown mode remains pending rather than silently changing the transport plan.
export async function retrySelectedFood(day:ItineraryDay,id:string,optionId:string){
 const selected=selectPreviewFood(day,id,optionId);const stop=selected.stops.find(s=>s.id===id)!;const option=stop.foodOptions!.find(o=>o.id===optionId)!;const routes=[...option.routes];const failures:string[]=[];
 for(const {a,b} of adjacent(selected,id)){const other=a.id===id?b:a;if(other.foodOptions?.length||!visible(selected,other)||routes.some(r=>r.fromEventId===a.id&&r.toEventId===b.id&&r.durationMinutes!=null))continue;const mode=optionRouteMode(routes.find(r=>r.fromEventId===a.id&&r.toEventId===b.id),selected.pendingRouteModes?.[key(a.id,b.id)]);if(!mode)continue;try{const fresh=await calculateLeg(a,b,mode,selected.date);const i=routes.findIndex(r=>r.fromEventId===a.id&&r.toEventId===b.id);if(i>=0)routes.splice(i,1,fresh);else routes.push(fresh);}catch(e){failures.push(`${a.title} → ${b.title}：${String(e)}`);}}
 const next={...selected,stops:selected.stops.map(s=>s.id===id?{...s,foodOptions:s.foodOptions?.map(o=>o.id===optionId?{...o,routes}:o)}:s)};return {day:selectPreviewFood(next,id,optionId),failures};
}

// Re-fetch only known missing legs after restoring a local draft. Reuse the existing
// route engine, branch topology and selected-food rules; never guess a duration.
export async function refreshPendingRoutes505(day:ItineraryDay, currentOnly=false){
 let next=structuredClone(day);const failures:string[]=[];const calculated:CalculatedRoute559[]=[];let attempts=0;
 const validModes:Mode[]=['walking','mrt','car','taxi','charter'];
 const pairs=edges(day).filter(e=>!currentOnly||[e.fromEventId,e.toEventId].every(id=>{const g=day.optionalGroups?.find(g=>g.eventIds.includes(id));return !g||g.selectedEventId===id;}));
 for(const edge of pairs){
  const mode=next.pendingRouteModes?.[key(edge.fromEventId,edge.toEventId)];
  // Refresh time anchors for routes that follow earlier successful calculations.
  const timed=scheduleDay(next).day;
  const a=timed.stops.find(s=>s.id===edge.fromEventId),b=timed.stops.find(s=>s.id===edge.toEventId);if(!a||!b)continue;
  if(a.foodOptions?.length&&b.foodOptions?.length){failures.push(`${a.title} → ${b.title}：相鄰餐廳選項需手動處理`);continue;}
  const meal=a.foodOptions?.length?a:b.foodOptions?.length?b:undefined;
  if(meal){
   for(const option of (meal.foodOptions??[]).filter(o=>!currentOnly||o.id===meal.selectedFoodOptionId)){
    const current=next.stops.find(s=>s.id===meal.id)?.foodOptions?.find(o=>o.id===option.id);if(current?.routes.some(r=>r.fromEventId===a.id&&r.toEventId===b.id&&r.durationMinutes!=null))continue;const optionMode=optionRouteMode(current?.routes.find(r=>r.fromEventId===a.id&&r.toEventId===b.id),mode);if(!optionMode||!validModes.includes(optionMode))continue;
    if(attempts++>=24){failures.push('本次最多計算 24 段，請再按一次');return {day:next,failures,calculated};}
    try{const aa=a.id===meal.id?loc(a,option):a,bb=b.id===meal.id?loc(b,option):b;const r=await calculateLeg(aa,bb,optionMode,day.date);normalizedCalculated559(r);calculated.push({id:JSON.stringify([meal.id,option.id,a.id,b.id]),route:r});next={...next,stops:next.stops.map(s=>s.id===meal.id?{...s,foodOptions:s.foodOptions?.map(o=>o.id===option.id?{...o,routes:[...o.routes.filter(x=>x.fromEventId!==r.fromEventId||x.toEventId!==r.toEventId),r]}:o)}:s)};if(meal.selectedFoodOptionId===option.id){next={...next,travelRoutes:[...(next.travelRoutes??[]).filter(x=>x.fromEventId!==r.fromEventId||x.toEventId!==r.toEventId),r]};}}
    catch(e){failures.push(`${option.name} · ${a.title} → ${b.title}：${String(e)}`);}
   }
  }else if(!next.travelRoutes?.some(r=>r.fromEventId===a.id&&r.toEventId===b.id&&r.durationMinutes!=null)){const ordinaryMode=optionRouteMode(next.travelRoutes?.find(r=>r.fromEventId===a.id&&r.toEventId===b.id),mode??(/^(?:步行|walking)(?:[。！.!\s]*)$/i.test(a.transitToNext?.trim()??'')?'walking':undefined));if(!ordinaryMode||!validModes.includes(ordinaryMode))continue;
   if(attempts++>=24){failures.push('本次最多計算 24 段，請再按一次');return {day:next,failures,calculated};}
   try{const r=await calculateLeg(a,b,ordinaryMode,day.date);normalizedCalculated559(r);calculated.push({id:key(a.id,b.id),route:r});next={...next,travelRoutes:[...(next.travelRoutes??[]).filter(x=>x.fromEventId!==r.fromEventId||x.toEventId!==r.toEventId),r]};}catch(e){failures.push(`${a.title} → ${b.title}：${String(e)}`);}
  }
 }
 // Re-activate a selected restaurant's own legs. Unresolved choices stay pending.
 for(const s of next.stops){if(s.selectedFoodOptionId&&s.foodOptions?.some(o=>o.id===s.selectedFoodOptionId))next=selectPreviewFood(next,s.id,s.selectedFoodOptionId);}
 next={...next,stops:next.stops.map(s=>{const ins=(next.travelRoutes??[]).filter(r=>r.toEventId===s.id),outs=(next.travelRoutes??[]).filter(r=>r.fromEventId===s.id);const pendingOut=Object.keys(next.pendingRouteModes??{}).some(k=>{try{return JSON.parse(k)[0]===s.id}catch{return false}});const pendingIn=Object.keys(next.pendingRouteModes??{}).some(k=>{try{return JSON.parse(k)[1]===s.id}catch{return false}});return {...s,...(pendingOut?{transitToNext:outs.length===1?outs[0].notes??'':''}:{}),...(pendingIn?{schedule:{...s.schedule,travelFromPreviousMinutes:ins.length===1?ins[0].durationMinutes??undefined:undefined}}:{})};})};
 return {day:next,failures,calculated};
}

// Explain a blocked transit departure using actual upstream itinerary data.
export class RoutePrerequisite5053 extends Error {
 constructor(message:string,public stopId:string,public date:string){super(message);this.name='RoutePrerequisite5053';}
}
export function departurePrerequisite5053(day:ItineraryDay,fromId:string):RoutePrerequisite5053 {
 const end=day.stops.findIndex(s=>s.id===fromId), source=day.stops[end];
 const prefix=day.stops.slice(0,end+1);
 // A fixed start is an independent schedule anchor; do not blame earlier choices.
 let anchor=0;prefix.forEach((s,i)=>{if(s.schedule?.fixedStart&&parseRange(s.time))anchor=i;});
 const relevant=prefix.slice(anchor);
 const groupSeen=new Set<string>();
 for(const s of relevant){
  const g=day.optionalGroups?.find(g=>g.eventIds.includes(s.id));
  if(g&&!g.selectedEventId&&!groupSeen.has(g.eventIds[0])){groupSeen.add(g.eventIds[0]);const names=g.eventIds.map(id=>day.stops.find(x=>x.id===id)?.title??id).join('／');return new RoutePrerequisite5053(`「${source?.title??'出發活動'}」的出發時間尚未確定。請先確認備選活動「${names}」，再重新計算待確認交通及排程，然後回 AI 重新提出捷運修改。原交通尚未更改。`,s.id,day.date);}
  if(g&&g.selectedEventId!==s.id)continue;
  if(s.foodOptions?.length&&!s.foodOptions.some(o=>o.id===s.selectedFoodOptionId))return new RoutePrerequisite5053(`「${source?.title??'出發活動'}」的出發時間尚未確定。請先在「${s.title}」選定餐廳（${s.foodOptions.map(o=>o.name).join('／')}），再重新計算待確認交通及排程，然後回 AI 重新提出捷運修改。原交通尚未更改。`,s.id,day.date);
  if(stay(s)===null)return new RoutePrerequisite5053(`請先確認「${s.title}」的停留時間，再重新計算排程，然後回 AI 重新提出捷運修改。原交通尚未更改。`,s.id,day.date);
 }
 const activeStops=relevant.filter(s=>visible(day,s));
 for(let i=1;i<activeStops.length;i++){
  const a=activeStops[i-1],b=activeStops[i];const routes=[...(day.travelRoutes??[]),...(a.foodOptions?.find(o=>o.id===a.selectedFoodOptionId)?.routes??[]),...(b.foodOptions?.find(o=>o.id===b.selectedFoodOptionId)?.routes??[])];
  if(!routes.some(r=>r.fromEventId===a.id&&r.toEventId===b.id&&r.durationMinutes!=null&&Number.isFinite(r.durationMinutes)&&r.durationMinutes>=0)&&!Number.isFinite(b.schedule?.travelFromPreviousMinutes))return new RoutePrerequisite5053(`請先確認「${a.title} → ${b.title}」的交通時間（可於行程重新計算待確認交通或手動補充），再回 AI 重新提出捷運修改。原交通尚未更改。`,b.id,day.date);
 }
 return new RoutePrerequisite5053(`請先確認「${source?.title??'出發活動'}」的開始及結束時間（在行程編輯內檢查排程），再回 AI 重新提出捷運修改。原交通尚未更改。`,fromId,day.date);
}
// Modify one existing confirmed edge, never insert or replace an activity.
export async function changeTransport5052(day:ItineraryDay,fromId:string,toId:string,mode:Mode,mrtOnly=false){
 const a=day.stops.find(s=>s.id===fromId),b=day.stops.find(s=>s.id===toId);
 if(!a||!b||!edges(day).some(e=>e.fromEventId===fromId&&e.toEventId===toId))throw Error('找不到相鄰交通路段');
 if(a.foodOptions?.length||b.foodOptions?.length||day.optionalGroups?.some(g=>g.eventIds.some(id=>id===fromId||id===toId)))throw Error('餐廳或備選活動的交通請先使用原有路線編輯功能');
 let route:TravelRoute;try{route=await calculateLeg(a,b,mode,day.date,undefined,undefined,mrtOnly);}catch(e){if(String(e).includes("大眾交通出發時間待確認"))throw departurePrerequisite5053(day,fromId);throw e;}
 const same=(r:TravelRoute)=>r.fromEventId===fromId&&r.toEventId===toId;
 return {...day,pendingRouteModes:{...day.pendingRouteModes,[key(fromId,toId)]:mode},travelRoutes:[...(day.travelRoutes??[]).filter(r=>!same(r)),route],stops:day.stops.map(s=>s.id===fromId?{...s,transitToNext:route.notes??''}:s.id===toId?{...s,schedule:{...s.schedule,travelFromPreviousMinutes:route.durationMinutes??undefined}}:s)};
}

/** After the location has been committed, calculate only its incident branch legs.
 * Results remain in the existing transient Maps display store; never commit API content.
 */
export async function previewSavedLocation556(day:ItineraryDay,id:string,inMode:Mode,outMode:Mode,isCurrent:()=>boolean=()=>true,onlyOptionId?:string){
 const tasks:{a:ItineraryStop;b:ItineraryStop;option?:{stopId:string;value:FoodOption};mode:Mode}[]=[];
 for(const {a,b} of incomingFirst(day,id)){
  const mode=b.id===id?inMode:outMode;
  const other=a.id===id?b:a;
  const focus=a.id===id?a:b;
  if(focus.foodOptions?.length&&other.foodOptions?.length)continue; // unsupported adjacency
  if(focus.foodOptions?.length){for(const o of focus.foodOptions.filter(x=>!onlyOptionId||x.id===onlyOptionId))tasks.push({a,b,option:{stopId:focus.id,value:o},mode});}
  else if(other.foodOptions?.length){for(const o of other.foodOptions)tasks.push({a,b,option:{stopId:other.id,value:o},mode});}
  else tasks.push({a,b,mode});
 }
 const calculated:{id:string;route:TravelRoute}[]=[];
 const job=startMapsActivity('route',tasks.length);const failures:string[]=[];let completed=0,attempted=0,cancelled=false;
 try{for(const t of tasks){
  if(!isCurrent()){cancelled=true;break;}
  const {a,b,option,mode}=t;
  const aa=option?.stopId===a.id?loc(a,option.value):a,bb=option?.stopId===b.id?loc(b,option.value):b;
  try{
   // A just-displayed successful preview needs no duplicate request after Save.
   const info=routeDisplay(day,a,b,option);
   const id=option?JSON.stringify([option.stopId,option.value.id,a.id,b.id]):key(a.id,b.id);
   if(info.live&&info.live.mode===mode){normalizedCalculated559(info.live.route);calculated.push({id,route:info.live.route});completed++;continue;}
   if(attempted>=24){failures.push(`${aa.title} → ${bb.title}：本次查詢上限，請使用待確認交通重試`);continue;}
   attempted++;const route=await calculateLeg(aa,bb,mode,day.date);normalizedCalculated559(route);calculated.push({id,route});completed++;
  }catch(e){failures.push(`${aa.title} → ${bb.title}：${String(e)}`);}
  finally{job.progress(completed+failures.length);}
 }}finally{job.finish();}
 return {total:tasks.length,completed,failures,cancelled,calculated};
}
