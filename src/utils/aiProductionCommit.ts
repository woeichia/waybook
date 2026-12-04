import { matchesLive559, normalizedCalculated559 } from './routeCommit559';
import type {ItineraryDay,TravelRoute,FoodOption} from '../types/itinerary';
import {edges} from './branchRoutes';
import {scheduleDay} from './durationSchedule';
import type {Mode} from './mapsLocalPreview';
const pair=(r:{fromEventId:string;toEventId:string})=>JSON.stringify([r.fromEventId,r.toEventId]);
const equal=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
const routeMode=(r:TravelRoute):Mode|undefined=>{const modes=r.transportModes??[r.transportMode];return modes.some(m=>['mrt','bus','train','hsr','ferry'].includes(m??''))?'mrt':modes.every(m=>m==='walking')?'walking':r.transportMode==='taxi'?'taxi':r.transportMode==='charter'?'charter':r.transportMode==='car'?'car':undefined;};
// Keep user-authored routes, approved search text and Place IDs. Newly fetched
// directions/durations are retained only if matched to authorized fresh API output; place IDs/approved search text are retained.
export function productionCommit(before:ItineraryDay,after:ItineraryDay):{day:ItineraryDay;pending:boolean}{
 if(before.date!==after.date)throw Error('行程日期不符');
 const allowed=new Set(edges(after).map(pair));
 const pendingModes={...after.pendingRouteModes};const removed=new Set<string>();
 const priorStop=(id:string)=>before.stops.find(x=>x.id===id),nextStop=(id:string)=>after.stops.find(x=>x.id===id);
 const samePoint=(a:{localPlaceId?:string;mapQuery?:string}|undefined,b:{localPlaceId?:string;mapQuery?:string}|undefined)=>!!a&&!!b&&(a.localPlaceId||b.localPlaceId?!!a.localPlaceId&&a.localPlaceId===b.localPlaceId:a.mapQuery===b.mapQuery);
 const endpointsUnchanged=(r:TravelRoute,owner?:string)=>[r.fromEventId,r.toEventId].filter(id=>id!==owner).every(id=>samePoint(priorStop(id),nextStop(id))&&priorStop(id)?.selectedFoodOptionId===nextStop(id)?.selectedFoodOptionId);
 const keep=(r:TravelRoute,known:TravelRoute[],owner?:string,option?:FoodOption)=>{const k=pair(r);if(!allowed.has(k))return false;if(endpointsUnchanged(r,owner)&&known.some(x=>equal(x,r)))return true;if(matchesLive559(after,r,owner&&option?{stopId:owner,value:option}:undefined))return true;removed.add(k);const preference=routeMode(r);if(preference&&!pendingModes[k])pendingModes[k]=preference;return false;};
 // Food-scoped parent edges are re-projected only from the selected option below.
 let routes=(after.travelRoutes??[]).filter(r=>!nextStop(r.fromEventId)?.foodOptions?.length&&!nextStop(r.toEventId)?.foodOptions?.length&&keep(r,before.travelRoutes??[])).map(r=>matchesLive559(after,r)?normalizedCalculated559(r):r);
 let stops=after.stops.map(s=>{
  const prior=priorStop(s.id);
  const foodOptions=s.foodOptions?.map(o=>{
   const old=prior?.foodOptions?.find(x=>x.id===o.id&&samePoint(x,o));
   const routes=o.routes.flatMap(r=>{
    if(keep(r,old?.routes??[],s.id,o))return [matchesLive559(after,r,{stopId:s.id,value:o})?normalizedCalculated559(r):r];
    const previous=old?.routes.find(x=>pair(x)===pair(r)&&x.durationMinutes==null);
    return previous&&allowed.has(pair(r))&&endpointsUnchanged(r,s.id)?[previous]:[];
   });return {...o,routes};
  });
  const chosen=foodOptions?.find(o=>o.id===s.selectedFoodOptionId);
  const newPlace=!!s.localPlaceId&&s.localPlaceId!==prior?.localPlaceId;
  return {...s,...(newPlace?{locationName:chosen?.name??s.title,mapQuery:chosen?.mapQuery??s.localQuery??s.title}:{}),...(foodOptions?{foodOptions}:{} )};
 });
 for(const s of stops){const o=s.foodOptions?.find(o=>o.id===s.selectedFoodOptionId);for(const r of o?.routes??[]){if(!allowed.has(pair(r))||routes.some(x=>pair(x)===pair(r)))continue;const other=stops.find(x=>x.id===(r.fromEventId===s.id?r.toEventId:r.fromEventId));if(other?.foodOptions?.length)continue;routes.push(r);}}
 for(const k of Object.keys(pendingModes)){
  if(!allowed.has(k)){delete pendingModes[k];continue;}
  const [a,b]=JSON.parse(k) as [string,string];const x=stops.find(s=>s.id===a),y=stops.find(s=>s.id===b);const meal=x?.foodOptions?.length?x:y?.foodOptions?.length?y:undefined;
  if(meal?!(x?.foodOptions?.length&&y?.foodOptions?.length)&&meal.foodOptions!.every(o=>o.routes.some(r=>pair(r)===k&&r.durationMinutes!=null)):routes.some(r=>pair(r)===k&&r.durationMinutes!=null))delete pendingModes[k];
 }
 const missing=new Set([...removed].filter(k=>!routes.some(r=>pair(r)===k&&r.durationMinutes!=null)));
 // Also clear fallback timing for new unresolved edges; never claim old route is valid.
 for(const k of Object.keys(pendingModes))if(!routes.some(r=>pair(r)===k&&r.durationMinutes!=null))missing.add(k);
 const incoming=new Set<string>(),outgoing=new Set<string>();
 for(const k of missing){const [a,b]=JSON.parse(k) as [string,string];outgoing.add(a);incoming.add(b);}
 stops=stops.map(s=>({...s,...(outgoing.has(s.id)?{transitToNext:''}:{}),...(incoming.has(s.id)?{schedule:{...s.schedule,travelFromPreviousMinutes:undefined}}:{})}));
 let day:ItineraryDay={...after,stops,travelRoutes:routes,pendingRouteModes:pendingModes};
 if(missing.size){day=scheduleDay(day).day;}
 // Retain original fixed appointment time and never silently erase event/media fields.
 day={...day,stops:day.stops.map(s=>{const prior=before.stops.find(x=>x.id===s.id);return prior?.schedule?.fixedStart?{...s,time:prior.time==='時間待定'?(prior.schedule.originalPlannedTime??prior.time):prior.time,schedule:{...s.schedule,fixedStart:true,originalPlannedTime:prior.schedule.originalPlannedTime??prior.time}}:s;})};
 return {day,pending:missing.size>0};
}
