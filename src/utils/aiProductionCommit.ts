import type {ItineraryDay,TravelRoute} from '../types/itinerary';
import {edges} from './branchRoutes';
import {scheduleDay} from './durationSchedule';
import type {Mode} from './mapsLocalPreview';
const pair=(r:{fromEventId:string;toEventId:string})=>JSON.stringify([r.fromEventId,r.toEventId]);
const equal=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
const routeMode=(r:TravelRoute):Mode=>{const modes=r.transportModes??[r.transportMode];return modes.some(m=>['mrt','bus','train','hsr','ferry'].includes(m??''))?'mrt':modes.every(m=>m==='walking')?'walking':r.transportMode==='taxi'?'taxi':r.transportMode==='charter'?'charter':'car';};
// Keep user-authored routes, approved search text and Place IDs. Newly fetched
// directions/durations and returned business names/addresses remain preview-only.
export function productionCommit(before:ItineraryDay,after:ItineraryDay):{day:ItineraryDay;pending:boolean}{
 if(before.date!==after.date)throw Error('行程日期不符');
 const allowed=new Set(edges(after).map(pair));
 const known=[...(before.travelRoutes??[]),...before.stops.flatMap(s=>(s.foodOptions??[]).flatMap(o=>o.routes))];
 const pendingModes={...after.pendingRouteModes};const removed=new Set<string>();
 const keep=(r:TravelRoute)=>{const k=pair(r);if(!allowed.has(k))return false;if(known.some(x=>equal(x,r)))return true;removed.add(k);pendingModes[k]=pendingModes[k]??routeMode(r);return false;};
 const routes=(after.travelRoutes??[]).filter(keep);
 let stops=after.stops.map(s=>{
  const prior=before.stops.find(x=>x.id===s.id);
  const foodOptions=s.foodOptions?.map(o=>({...o,routes:o.routes.filter(keep)}));
  const chosen=foodOptions?.find(o=>o.id===s.selectedFoodOptionId);
  const newPlace=!!s.localPlaceId&&s.localPlaceId!==prior?.localPlaceId;
  return {...s,...(newPlace?{locationName:chosen?.name??s.title,mapQuery:chosen?.mapQuery??s.localQuery??s.title}:{}),...(foodOptions?{foodOptions}:{} )};
 });
 for(const k of Object.keys(pendingModes))if(!allowed.has(k))delete pendingModes[k];
 const missing=new Set([...removed].filter(k=>!routes.some(r=>pair(r)===k)));
 // Also clear fallback timing for new unresolved edges; never claim old route is valid.
 for(const k of Object.keys(pendingModes))if(!routes.some(r=>pair(r)===k))missing.add(k);
 const incoming=new Set<string>(),outgoing=new Set<string>();
 for(const k of missing){const [a,b]=JSON.parse(k) as [string,string];outgoing.add(a);incoming.add(b);}
 stops=stops.map(s=>({...s,...(outgoing.has(s.id)?{transitToNext:''}:{}),...(incoming.has(s.id)?{schedule:{...s.schedule,travelFromPreviousMinutes:undefined}}:{})}));
 let day:ItineraryDay={...after,stops,travelRoutes:routes,pendingRouteModes:pendingModes};
 if(missing.size){day=scheduleDay(day).day;}
 // Retain original fixed appointment time and never silently erase event/media fields.
 day={...day,stops:day.stops.map(s=>{const prior=before.stops.find(x=>x.id===s.id);return prior?.schedule?.fixedStart?{...s,time:prior.time,schedule:{...s.schedule,fixedStart:true,originalPlannedTime:prior.schedule.originalPlannedTime??prior.time}}:s;})};
 return {day,pending:missing.size>0};
}
