import type { ItineraryDay,TravelRoute,FoodOption } from '../types/itinerary';
import { savedRows557, applyAuthored557, stableJson557 } from './integrity557';
import { modes } from './branchRoutes';
import { routeDisplay } from './liveRouteDisplay552';

/** This build is ONLY for a routing account whose agreement expressly permits
 * retaining, exporting and sharing returned routes. The installer refuses to
 * activate it without an explicit confirmation of those rights. */
export const routeRetention559 = true;
export type CalculatedRoute559={id:string;route:TravelRoute};
const key=(r:{fromEventId:string;toEventId:string})=>JSON.stringify([r.fromEventId,r.toEventId]);
export const rowId559=(from:string,to:string,mealId?:string,optionId?:string)=>mealId&&optionId?JSON.stringify([mealId,optionId,from,to]):JSON.stringify([from,to]);
export function normalizedCalculated559(route:TravelRoute):TravelRoute {
 const list=route.transportModes??(route.transportMode&&route.transportMode!=='mixed'?[route.transportMode]:[]);
 if(route.durationMinutes==null||!Number.isFinite(route.durationMinutes)||route.durationMinutes<0||route.durationMinutes>1440||!list.length||list.length>20||list.some(m=>m==='mixed'||!Object.hasOwn(modes,m)))throw Error('計算交通格式不正確；未儲存');
 // Retain estimated-departure warning and attribution in existing notes field.
 const attribution='（Google Maps 路線估算；實際班次及時間可能不同）';
 const raw=(route.notes??'').trim();const note=raw.endsWith(attribution)?raw:raw.slice(0,500-attribution.length)+attribution;
 return {fromEventId:route.fromEventId,toEventId:route.toEventId,durationMinutes:Math.round(route.durationMinutes),transportMode:list.length>1?'mixed':list[0],transportModes:[...list],notes:note.slice(0,500)};
}
export function sameCalculated559(saved:TravelRoute|undefined,live:TravelRoute|undefined){
 if(!saved||!live)return false;try{return stableJson557(saved)===stableJson557(normalizedCalculated559(live));}catch{return false;}
}
/** Exact row ownership is required; this function never assigns an option route
 * to another restaurant merely because its parent event IDs match. */
export function commitCalculated559(day:ItineraryDay,results:CalculatedRoute559[],authorized=routeRetention559){
 if(!authorized)throw Error('路線資料保存權限未確認；未儲存');
 const available=new Map(savedRows557(day).map(r=>[r.id,r]));const seen=new Set<string>();
 const edits=results.map(({id,route})=>{const row=available.get(id);if(!row||seen.has(id)||row.fromEventId!==route.fromEventId||row.toEventId!==route.toEventId)throw Error('路線端點或餐廳選項已變更；未儲存');seen.add(id);const r=normalizedCalculated559(route);return {id,minutes:r.durationMinutes,transportModes:r.transportModes!,notes:r.notes??''};});
 if(!edits.length)return {day,count:0};
 let next=applyAuthored557(day,edits);
 // Preserve pending preference until every option for the edge has a saved time.
 const pending={...next.pendingRouteModes};const rows=savedRows557(next);const touched=new Set(results.map(x=>key(x.route)));
 for(const k of touched){const matching=rows.filter(r=>key(r)===k);if(matching.length&&matching.every(r=>r.route?.durationMinutes!=null))delete pending[k];}
 next={...next,pendingRouteModes:pending};
 // Verify actual canonical owner-level values, not merely a successful return.
 const actual=new Map(savedRows557(next).map(r=>[r.id,r.route]));for(const x of results)if(!sameCalculated559(actual.get(x.id),x.route))throw Error('交通資料合併核對失敗；未儲存');
 return {day:next,count:results.length};
}
export function newlyCalculated559(before:ItineraryDay,after:ItineraryDay):CalculatedRoute559[]{
 const old=new Map(savedRows557(before).map(r=>[r.id,r.route]));
 return savedRows557(after).filter(r=>old.has(r.id)&&r.route?.durationMinutes!=null&&stableJson557(old.get(r.id))!==stableJson557(r.route)).map(r=>({id:r.id,route:r.route!}));
}
/** Only retain exact fresh API output for AI proposals; reject invented output,
 * stale endpoint/mode matches and unrelated restaurant results. */
export function matchesLive559(day:ItineraryDay,r:TravelRoute,option?:{stopId:string;value:FoodOption}):boolean {
 if(!routeRetention559)return false;
 const a=day.stops.find(s=>s.id===r.fromEventId),b=day.stops.find(s=>s.id===r.toEventId);if(!a||!b)return false;
 const live=routeDisplay(day,a,b,option).live;
 return !!live&&stableJson557(live.route)===stableJson557(r);
}
