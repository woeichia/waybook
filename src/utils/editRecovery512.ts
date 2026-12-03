import type {ItineraryData,ItineraryDay,ItineraryStop} from '../types/itinerary';
import {edges} from './branchRoutes';
const key=(e:{fromEventId:string;toEventId:string})=>JSON.stringify([e.fromEventId,e.toEventId]);
const sig=(s:ItineraryStop)=>JSON.stringify([s.mapQuery,s.locationName,s.localPlaceId,s.localQuery,s.selectedFoodOptionId,s.foodOptions?.map(o=>[o.id,o.mapQuery,o.localPlaceId,o.localQuery])]);
const same=(a:ItineraryStop,b:ItineraryStop)=>sig(a)===sig(b);
// Only recover existing saved/user-authored records, never temporary Maps previews.
export function recoverConnections(before:ItineraryData,after:ItineraryData,sources:ItineraryData[],repair=false):ItineraryData{
 return {...after,days:after.days.map(day=>{
  const prior=before.days.find(d=>d.date===day.date);if(!prior)return day;
  const oldEdges=new Set(edges(prior).map(key)), currentEdges=edges(day);
  let next:ItineraryDay=day;
  for(const e of currentEdges){const k=key(e);if(!repair&&oldEdges.has(k))continue;
   const a=next.stops.find(s=>s.id===e.fromEventId)!,b=next.stops.find(s=>s.id===e.toEventId)!;
   if(next.travelRoutes?.some(r=>key(r)===k)||next.pendingRouteModes?.[k])continue;
   // Branch/food routes require option-level identity and timing; do not infer them.
   if(a.foodOptions?.length||b.foodOptions?.length||next.optionalGroups?.some(g=>g.eventIds.includes(a.id)||g.eventIds.includes(b.id)))continue;
   if(a.transitToNext||b.schedule?.travelFromPreviousMinutes!=null)continue;
   for(const source of sources){const d=source.days.find(x=>x.date===day.date);if(!d||!edges(d).some(x=>key(x)===k))continue;
    const x=d.stops.find(s=>s.id===a.id)!,y=d.stops.find(s=>s.id===b.id)!;
    if(!same(a,x)||!same(b,y)||x.foodOptions?.length||y.foodOptions?.length||d.optionalGroups?.some(g=>g.eventIds.includes(x.id)||g.eventIds.includes(y.id)))continue;
    if(d.pendingRouteModes?.[k])break;
    const route=d.travelRoutes?.find(r=>key(r)===k);
    if(!route&&!x.transitToNext&&y.schedule?.travelFromPreviousMinutes==null)break;
    next={...next,travelRoutes:[...(next.travelRoutes??[]),...(route?[{...route}]:[])],stops:next.stops.map(s=>s.id===a.id?{...s,transitToNext:x.transitToNext}:s.id===b.id?{...s,schedule:{...s.schedule,travelFromPreviousMinutes:y.schedule?.travelFromPreviousMinutes}}:s)};break;
   }
  }return next;
 })};
}
