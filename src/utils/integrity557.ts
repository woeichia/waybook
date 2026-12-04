import type { ItineraryData, ItineraryDay, TravelRoute, FoodOption } from '../types/itinerary';
import { validateItineraryData } from './itinerary';
import { edges, modes } from './branchRoutes';
import { saveFoodOptions515 } from './foodOptions';
import { manualRouteEdit } from './manualProduction511';

// JSON order is not meaningful. Normalize using the same validator as imports and cloud reads.
export function stableJson557(value:unknown):string {
 const normalize=(v:any):any=>Array.isArray(v)?v.map(normalize):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().filter(k=>v[k]!==undefined).map(k=>[k,normalize(v[k])])):v;
 return JSON.stringify(normalize(value));
}
export function checkedTrip557(value:unknown):ItineraryData {
 const checked=validateItineraryData(value);if(!checked.ok)throw Error(checked.error);
 const ids=checked.data.days.flatMap(d=>d.stops.map(s=>s.id));if(new Set(ids).size!==ids.length)throw Error('活動 ID 重複');
 const dates=checked.data.days.map(d=>d.date);if(new Set(dates).size!==dates.length)throw Error('行程日期重複');
 return checked.data;
}
export function sameTrip557(a:unknown,b:unknown){try{return stableJson557(checkedTrip557(a))===stableJson557(checkedTrip557(b));}catch{return false;}}
export function writeDraft557(storage:Pick<Storage,'setItem'|'getItem'>,key:string,version:string,trip:ItineraryData){
 checkedTrip557(trip);const data=trip;const text=JSON.stringify({expectedUpdatedAt:version,itinerary:data});storage.setItem(key,text);
 if(storage.getItem(key)!==text)throw Error('本機草稿寫入未確認');return data;
}
export function verifySnapshot557(snapshot:any,version:string,trip:ItineraryData,galleries:unknown,memories:unknown){
 if(!snapshot||snapshot.updatedAt!==version||stableJson557(snapshot.itinerary)!==stableJson557(trip)||stableJson557(snapshot.galleries??{})!==stableJson557(galleries)||stableJson557(snapshot.memoryGalleries??{})!==stableJson557(memories))throw Error('雲端回讀與本次發佈不一致。已保留本機草稿；請勿重複發佈，先核對雲端版本。');
}
const key=(r:{fromEventId:string;toEventId:string})=>JSON.stringify([r.fromEventId,r.toEventId]);
export type SavedRow557={id:string;fromEventId:string;toEventId:string;mealId?:string;optionId?:string;label:string;route?:TravelRoute;preference?:string};
export function savedRows557(day:ItineraryDay):SavedRow557[]{
 const rows:SavedRow557[]=[];
 for(const e of edges(day)){
  const a=day.stops.find(s=>s.id===e.fromEventId)!,b=day.stops.find(s=>s.id===e.toEventId)!;const k=key(e),preference=day.pendingRouteModes?.[k];
  if(a.foodOptions?.length&&b.foodOptions?.length)continue; // existing unsupported adjacency
  const meal=a.foodOptions?.length?a:b.foodOptions?.length?b:undefined;
  if(meal){for(const o of meal.foodOptions??[])rows.push({...e,id:JSON.stringify([meal.id,o.id,e.fromEventId,e.toEventId]),mealId:meal.id,optionId:o.id,label:`${a.id===meal.id?o.name:a.title} → ${b.id===meal.id?o.name:b.title}`,route:o.routes.find(r=>key(r)===k),preference});}
  else {const stored=day.travelRoutes?.find(r=>key(r)===k);const legacy=!preference&&!day.optionalGroups?.some(g=>g.eventIds.includes(a.id)||g.eventIds.includes(b.id))&&Number.isInteger(b.schedule?.travelFromPreviousMinutes)?{...e,durationMinutes:b.schedule!.travelFromPreviousMinutes!,notes:a.transitToNext,transportMode:/^步行[。.!\s]*$/.test(a.transitToNext)?'walking':undefined}:undefined;rows.push({...e,id:k,label:`${a.title} → ${b.title}`,route:stored??legacy,preference});}
 }return rows;
}
export type AuthoredEdit557={id:string;minutes:number|null;transportModes:string[];notes:string};
export function applyAuthored557(day:ItineraryDay,edits:AuthoredEdit557[]):ItineraryDay {
 // Accepts validated planning records. Authorized API route commits use the same owner-aware merge. Does not read the Maps preview cache.
 const available=new Map(savedRows557(day).map(r=>[r.id,r]));const unique=new Set<string>();let next=day;const meals=new Map<string,FoodOption[]>();
 for(const e of edits){const row=available.get(e.id);if(!row||unique.has(e.id))throw Error('交通路段已變更或重複，請重新開啟編輯');unique.add(e.id);
  if(e.minutes!==null&&(!Number.isInteger(e.minutes)||e.minutes<0||e.minutes>1440))throw Error('交通時間須為 0–1440 分鐘');
  if(!e.transportModes.length||e.transportModes.length>20||e.transportModes.some(m=>m==='mixed'||!Object.hasOwn(modes,m)))throw Error('請選擇有效交通方式');
  const route:TravelRoute={fromEventId:row.fromEventId,toEventId:row.toEventId,durationMinutes:e.minutes,transportModes:[...e.transportModes],transportMode:e.transportModes.length>1?'mixed':e.transportModes[0],notes:e.notes.trim().slice(0,500)};
  if(row.mealId){const meal=next.stops.find(s=>s.id===row.mealId)!;const opts=meals.get(meal.id)??structuredClone(meal.foodOptions??[]);const o=opts.find(o=>o.id===row.optionId)!;o.routes=[...o.routes.filter(r=>key(r)!==key(route)),route];meals.set(meal.id,opts);}
  else next=manualRouteEdit(next,row.fromEventId,row.toEventId,route);
 }
 for(const [id,options] of meals){const stop=next.stops.find(s=>s.id===id)!;next=saveFoodOptions515(next,id,options,stop.selectedFoodOptionId??null);}
 return next;
}
