import type {ItineraryData,ItineraryDay,ItineraryStop,TravelRoute,FoodOption} from '../types/itinerary';
import {validateItineraryData} from './itinerary';
import {edges} from './branchRoutes';
import {plannedTime,stay,scheduleDay} from './durationSchedule';
import type {Mode} from './mapsLocalPreview';
const KEY='waybook-local-draft-v505';
const modes:Mode[]=['walking','mrt','car','taxi','charter'];
const eq=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
const pair=(r:{fromEventId:string;toEventId:string})=>JSON.stringify([r.fromEventId,r.toEventId]);
const placeId=(x:unknown):string|undefined=>typeof x==='string'&&x.length<=512&&/^[\w-]+$/.test(x)?x:undefined;
const routeMode=(r:TravelRoute):Mode|undefined=>{const list=r.transportModes??[r.transportMode];return list.some(x=>['mrt','bus','train','hsr','ferry'].includes(x??''))?'mrt':modes.includes(r.transportMode as Mode)?r.transportMode as Mode:list.every(x=>x==='walking')?'walking':undefined;};
export type LocalDraft505={data:ItineraryData;baseline:ItineraryData;activeDate:string;autoByDate:Record<string,boolean>};
// Imported original itinerary is user-supplied. Keep its unchanged routes, but do not
// persist newly fetched Google route data, place names or addresses. Place IDs and
// approved search queries are sufficient to ask for a fresh route after reload.
export function cleanLocalDraft505(data:ItineraryData,baseline:ItineraryData,autoByDate:Record<string,boolean>):ItineraryData{
 return {...data,days:data.days.map(day=>{
  const original=baseline.days.find(d=>d.date===day.date);if(original&&eq(day,original))return original;
  const valid=new Set(edges(day).map(pair));const pending:Record<string,Mode>={};
  for(const [k,v] of Object.entries(day.pendingRouteModes??{}))if(valid.has(k)&&modes.includes(v))pending[k]=v;
  const keepRoutes=(current:TravelRoute[],old:TravelRoute[])=>current.filter(r=>{const k=pair(r);if(!valid.has(k))return false;if(old.some(x=>eq(x,r)))return true;const m=routeMode(r);if(m)pending[k]=pending[k]??m;return false;});
  const main=keepRoutes(day.travelRoutes??[],original?.travelRoutes??[]);
  const stops=day.stops.map(s=>{
   const old=original?.stops.find(x=>x.id===s.id);const id=placeId(s.localPlaceId);
   const approvedQuery=id?(s.localQuery||old?.mapQuery||s.title):undefined;
   const foodOptions=s.foodOptions?.map(o=>{
    const prior=old?.foodOptions?.find(x=>x.id===o.id);const pid=placeId(o.localPlaceId);const routes=keepRoutes(o.routes,prior?.routes??[]);
    if(prior)return {...prior,routes,...(pid?{localPlaceId:pid,localQuery:o.localQuery||prior.mapQuery}:{} )};
    // New Places results are represented by an ID until freshly queried. Do not cache returned business names/addresses.
    if(pid)return {id:o.id,name:o.localQuery||'已選餐廳（重新查詢）',mapQuery:o.localQuery||'已選餐廳',localPlaceId:pid,localQuery:o.localQuery,routes} as FoodOption;
    return {...o,routes};
   });
   const chosen=foodOptions?.find(o=>o.id===s.selectedFoodOptionId);
   const approvedTitle=chosen?.name??(old?.foodOptions?.length?old.title:s.title);
   const locationName=chosen?chosen.name:approvedQuery?s.title:(s.locationName===old?.locationName||!old?s.locationName:old.locationName);
   const mapQuery=chosen?chosen.mapQuery:approvedQuery??(s.mapQuery===old?.mapQuery||!old?s.mapQuery:old.mapQuery);
   const originalTime=old?.schedule?.originalPlannedTime??old?.time??s.schedule?.originalPlannedTime??'';
   const changed=!!autoByDate[day.date];const duration=stay(s);
   const safeSchedule={durationMinutes:duration??undefined,fixedStart:!!s.schedule?.fixedStart,bufferMinutes:s.schedule?.bufferMinutes,originalPlannedTime:originalTime||undefined,travelFromPreviousMinutes:s.schedule?.travelFromPreviousMinutes===old?.schedule?.travelFromPreviousMinutes?old?.schedule?.travelFromPreviousMinutes:undefined};
   return {...s,title:approvedTitle,locationName,mapQuery,localPlaceId:chosen?.localPlaceId??id,localQuery:chosen?.localQuery??approvedQuery,foodOptions,transitToNext:s.transitToNext===old?.transitToNext?old.transitToNext:'',time:changed&&!s.schedule?.fixedStart&&old?originalTime:changed&&!s.schedule?.fixedStart&&!old?'時間待定':s.time,schedule:safeSchedule};
  });
  // Clear stored manual-duration fallback at edges whose new results were dropped.
  const outgoing=new Set<string>(),incoming=new Set<string>();for(const k of Object.keys(pending)){const [a,b]=JSON.parse(k);if(!main.some(r=>pair(r)===k)){outgoing.add(a);incoming.add(b);}}
  const safeDay:ItineraryDay={...day,travelRoutes:main,pendingRouteModes:pending,stops:stops.map(s=>({...s,...(outgoing.has(s.id)?{transitToNext:''}:{}),...(incoming.has(s.id)?{schedule:{...s.schedule,travelFromPreviousMinutes:undefined}}:{})}))};
  return autoByDate[day.date]?scheduleDay(safeDay).day:safeDay;
 })};
}
export function saveDraft505(value:LocalDraft505){
 const data=cleanLocalDraft505(value.data,value.baseline,value.autoByDate);const text=JSON.stringify({...value,data});
 if(text.length>3_000_000)throw Error('本機草稿太大，未覆蓋上一份草稿');localStorage.setItem(KEY,text);
}
function validated(raw:any):ItineraryData|null{
 const result=validateItineraryData(raw);if(!result.ok)return null;
 // Restore local-only place IDs, chosen route modes and scheduling anchors, which are
 // intentionally omitted by the regular production/import validator.
 for(const d of result.data.days){const src=raw.days.find((x:any)=>x.date===d.date);const valid=new Set(edges(d).map(pair));const pending=Object.fromEntries(Object.entries(src?.pendingRouteModes??{}).filter(([k,v])=>valid.has(k)&&modes.includes(v as Mode))) as Record<string,Mode>;if(src?.pendingRouteModes||Object.keys(pending).length)d.pendingRouteModes=pending;
  for(const s of d.stops){const x=src?.stops?.find((y:any)=>y.id===s.id);s.localPlaceId=placeId(x?.localPlaceId);s.localQuery=s.localPlaceId&&typeof x?.localQuery==='string'?x.localQuery.slice(0,300):undefined;
   if(s.schedule){if(typeof x?.schedule?.originalPlannedTime==='string')s.schedule.originalPlannedTime=x.schedule.originalPlannedTime.slice(0,80);if(Number.isInteger(x?.schedule?.bufferMinutes)&&x.schedule.bufferMinutes>=0&&x.schedule.bufferMinutes<=720)s.schedule.bufferMinutes=x.schedule.bufferMinutes;}
   for(const o of s.foodOptions??[]){const y=x?.foodOptions?.find((z:any)=>z.id===o.id);o.localPlaceId=placeId(y?.localPlaceId);o.localQuery=o.localPlaceId&&typeof y?.localQuery==='string'?y.localQuery.slice(0,300):undefined;}
  }
 }
 return result.data;
}
export function restoreDraft505():LocalDraft505|null{
 try{const raw=JSON.parse(localStorage.getItem(KEY)||'null');if(!raw)return null;const baseline=validated(raw.baseline),data=validated(raw.data);if(!baseline||!data||baseline.trip.startDate!==data.trip.startDate)return null;const activeDate=data.days.some(d=>d.date===raw.activeDate)?raw.activeDate:data.days[0].date;const autoByDate=Object.fromEntries(data.days.map(d=>[d.date,raw.autoByDate?.[d.date]===true]));return {data,baseline,activeDate,autoByDate};}catch{return null;}
}
export function clearDraft505(){localStorage.removeItem(KEY);}
