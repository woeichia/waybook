import {saveFoodOptions515} from './foodOptions';
import type {ItineraryDay,ItineraryStop,FoodOption,TravelRoute} from '../types/itinerary';
import {cleanDay,edges,slots} from './branchRoutes';
import {scheduleDay,stay} from './durationSchedule';
import type {Mode,Place} from './mapsLocalPreview';
const pair=(r:{fromEventId:string;toEventId:string})=>JSON.stringify([r.fromEventId,r.toEventId]);
const groupSignature=(day:ItineraryDay)=>JSON.stringify(day.optionalGroups??[]);
export function isGroupMember(day:ItineraryDay,id:string){return !!day.optionalGroups?.some(g=>g.eventIds.includes(id));}
export function safeInsertIndex(day:ItineraryDay,index:number){return Number.isInteger(index)&&index>=0&&index<=day.stops.length&&!day.optionalGroups?.some(g=>day.stops[index-1]?.id===g.eventIds[0]&&day.stops[index]?.id===g.eventIds[1]);}
// Drop only invalidated routes and their old fallback text/time. Never transfer old
// incoming/outgoing travel data to a different pair of locations.
export function invalidateManualEdges(before:ItineraryDay,after:ItineraryDay,changedLocations:string[]=[]):ItineraryDay{
 const prior=new Set(edges(before).map(pair)),next=new Set(edges(after).map(pair));
 const valid=(r:{fromEventId:string;toEventId:string})=>next.has(pair(r))&&!changedLocations.includes(r.fromEventId)&&!changedLocations.includes(r.toEventId);
 const incoming=new Set<string>(),outgoing=new Set<string>();
 for(const e of [...edges(before),...edges(after)])if(!prior.has(pair(e))||!valid(e)){incoming.add(e.toEventId);outgoing.add(e.fromEventId);}
 const pending=Object.fromEntries(Object.entries(after.pendingRouteModes??{}).filter(([k])=>next.has(k)&&prior.has(k)&&!changedLocations.some(id=>{try{return (JSON.parse(k) as string[]).includes(id)}catch{return true}}))) as ItineraryDay['pendingRouteModes'];
 const result=cleanDay({...after,pendingRouteModes:pending,travelRoutes:(after.travelRoutes??[]).filter(valid),stops:after.stops.map(s=>{
  const old=before.stops.find(x=>x.id===s.id);const fresh=!old;
  return {...s,...(outgoing.has(s.id)||fresh?{transitToNext:''}:{}),...(incoming.has(s.id)||fresh?{schedule:{...s.schedule,travelFromPreviousMinutes:undefined}}:{}),...(s.foodOptions?{foodOptions:s.foodOptions.map(o=>({...o,routes:o.routes.filter(valid)}))}:{})};
 })});
 return result;
}
export function reorderManualDay(day:ItineraryDay,id:string,direction:number):ItineraryDay{
 const blocks=slots(day);const i=blocks.findIndex(b=>b.some(s=>s.id===id)),j=i+direction;
 if(i<0||j<0||j>=blocks.length||![-1,1].includes(direction))return day;
 [blocks[i],blocks[j]]=[blocks[j],blocks[i]];
 const after=invalidateManualEdges(day,{...day,stops:blocks.flat()});
 if(groupSignature(after)!==groupSignature(day))throw Error('備選組合必須保留完整');return after;
}
export function transferManualDay(source:ItineraryDay,target:ItineraryDay,id:string,index:number,copyId?:string){
 const stop=source.stops.find(s=>s.id===id);if(!stop||source.date===target.date||!safeInsertIndex(target,index)||isGroupMember(source,id))throw Error('請選擇有效位置；備選組合不可拆開');
 if(!copyId&&stop.schedule?.fixedStart)throw Error('固定預約不可直接移到其他日期，請先核實預約');
 if(copyId&&source.stops.concat(target.stops).some(s=>s.id===copyId))throw Error('活動 ID 重複');
 const duration=stay(stop);const inserted:ItineraryStop={...stop,id:copyId??id,time:'時間待定',transitToNext:'',schedule:{...stop.schedule,originalPlannedTime:undefined,travelFromPreviousMinutes:undefined,fixedStart:false,...(duration===null?{}:{durationMinutes:duration})},...(stop.foodOptions?{foodOptions:stop.foodOptions.map(o=>({...o,routes:[]}))}:{})};
 const targetAfter=invalidateManualEdges(target,{...target,stops:[...target.stops.slice(0,index),inserted,...target.stops.slice(index)]});
 const sourceAfter=copyId?source:invalidateManualEdges(source,{...source,stops:source.stops.filter(s=>s.id!==id)});
 if(groupSignature(sourceAfter)!==groupSignature(source)||groupSignature(targetAfter)!==groupSignature(target))throw Error('備選組合必須保留完整');
 return {source:sourceAfter,target:targetAfter};
}
export function scheduleManualDay(day:ItineraryDay){const result=scheduleDay(day);return {...result,day:{...result.day,stops:result.day.stops.map(s=>{const original=day.stops.find(x=>x.id===s.id);return original?.schedule?.fixedStart&&original.time!=='時間待定'&&original.time!=='TBD'?{...s,time:original.time}:s;})}};}
export function saveManualPlace(day:ItineraryDay,stopId:string,place:Place,query:string,incoming:Mode,outgoing:Mode):ItineraryDay{
 const stop=day.stops.find(s=>s.id===stopId);if(!stop||stop.foodOptions?.length||!query.trim()||!/^[-\w]{1,512}$/.test(place.id))throw Error('請確認地點；餐廳選項請在餐廳設定中編輯');
 const changed=stop.localPlaceId!==place.id;
 const proposed={...day,stops:day.stops.map(s=>s.id===stopId?{...s,title:/^新(?:景點|備選景點)$/.test(s.title)?query.trim():s.title,mapQuery:query.trim(),locationName:s.locationName||query.trim(),localPlaceId:place.id,localQuery:query.trim()}:s)};
 const updated=changed?invalidateManualEdges(day,proposed,[stopId]):proposed;
 const pending={...updated.pendingRouteModes};
 const modeOf=(r:TravelRoute)=>{const m=r.transportModes??[r.transportMode];return m.some(v=>['mrt','bus','train','hsr','ferry'].includes(v??''))?'mrt':m.every(v=>v==='walking')?'walking':r.transportMode==='taxi'?'taxi':r.transportMode==='charter'?'charter':r.transportMode==='car'?'car':undefined;};
 const prefs=new Map<string,Mode>();const affected=edges(updated).filter(e=>e.fromEventId===stopId||e.toEventId===stopId);
 for(const e of affected)prefs.set(pair(e),e.toEventId===stopId?incoming:outgoing);
 const retain=(r:TravelRoute)=>{const desired=prefs.get(pair(r));if(!desired)return true;const known=modeOf(r),old=day.pendingRouteModes?.[pair(r)];return known?known===desired:!old||old===desired;};
 const travelRoutes=(updated.travelRoutes??[]).filter(retain);
 let stops=updated.stops.map(s=>({...s,...(s.foodOptions?{foodOptions:s.foodOptions.map(o=>({...o,routes:o.routes.filter(retain)}))}:{})}));
 for(const e of affected){const k=pair(e),a=stops.find(s=>s.id===e.fromEventId)!,b=stops.find(s=>s.id===e.toEventId)!;const meal=a.foodOptions?.length?a:b.foodOptions?.length?b:undefined;
  const complete=meal?meal.foodOptions!.every(o=>o.routes.some(r=>pair(r)===k&&r.durationMinutes!=null)):travelRoutes.some(r=>pair(r)===k&&r.durationMinutes!=null);
  if(complete)delete pending[k];else pending[k]=prefs.get(k)!;
  const active=meal?meal.foodOptions?.find(o=>o.id===meal.selectedFoodOptionId)?.routes.find(r=>pair(r)===k):travelRoutes.find(r=>pair(r)===k);
  if(!active||active.durationMinutes==null){stops=stops.map(s=>s.id===a.id?{...s,transitToNext:''}:s.id===b.id?{...s,schedule:{...s.schedule,travelFromPreviousMinutes:undefined}}:s);}
 }
 return {...updated,pendingRouteModes:pending,travelRoutes,stops};
}
export function addManualFood(day:ItineraryDay,stopId:string,place:Place,name:string,query:string,incoming:Mode,outgoing:Mode,id:string):ItineraryDay{
 const stop=day.stops.find(s=>s.id===stopId);if(!stop||stop.category!=='Food'||!name.trim()||!query.trim()||!/^[-\w]{1,512}$/.test(place.id))throw Error('請輸入餐廳名稱並確認地點');
 if(stop.schedule?.fixedStart)throw Error('固定預約餐廳不可新增備選，請先核實預約');
 const opts=stop.foodOptions??[];if(opts.length>=12||opts.some(o=>o.id===id||o.localPlaceId===place.id||o.mapQuery===query.trim()))throw Error('餐廳已存在或已達 12 間上限');
 const option:FoodOption={id,name:name.trim().slice(0,150),mapQuery:query.trim().slice(0,300),localPlaceId:place.id,localQuery:query.trim().slice(0,300),routes:edges(day).filter(e=>e.fromEventId===stopId||e.toEventId===stopId).map(e=>{const mode=e.toEventId===stopId?incoming:outgoing;return {...e,durationMinutes:null,transportMode:mode,transportModes:[mode],notes:''};})};
 const pending={...day.pendingRouteModes};
 // Adding an alternative must not replace the active restaurant or existing routes.
 return saveFoodOptions515(day,stopId,[...opts,option],stop.selectedFoodOptionId??null);
}
export function manualRouteEdit(day:ItineraryDay,from:string,to:string,route:TravelRoute|null):ItineraryDay{
 const k=JSON.stringify([from,to]);if(!edges(day).some(e=>pair(e)===k))throw Error('路線已變更');
 const pending={...day.pendingRouteModes};if(route)delete pending[k];
 const a=day.stops.find(s=>s.id===from)!,b=day.stops.find(s=>s.id===to)!;
 // Editing the selected meal's route must update its own option, not just the shared edge.
 const meal=a.foodOptions?.length?a:b.foodOptions?.length?b:undefined;
 if(a.foodOptions?.length&&b.foodOptions?.length)throw Error('相鄰餐廳選項請分別核實');
 if(meal&&!meal.selectedFoodOptionId)throw Error('請先確認餐廳或在餐廳選項內編輯各自路線');
 if(meal&&route){if(!route.transportModes?.length){if(!route.transportMode||route.transportMode==='mixed')throw Error('請先選擇交通方式');route={...route,transportModes:[route.transportMode]};}}
 const routes=(day.travelRoutes??[]).filter(r=>pair(r)!==k);if(route)routes.push(route);
 const otherOut=edges(day).filter(e=>e.fromEventId===from).length>1,otherIn=edges(day).filter(e=>e.toEventId===to).length>1;
 return {...day,pendingRouteModes:pending,travelRoutes:routes,stops:day.stops.map(s=>({...s,...(s.id===from?{transitToNext:otherOut?'':route?.notes??''}:{}),...(s.id===to?{schedule:{...s.schedule,travelFromPreviousMinutes:otherIn?undefined:route?.durationMinutes??undefined}}:{}),...(meal?.id===s.id?{foodOptions:s.foodOptions?.map(o=>o.id===meal.selectedFoodOptionId?{...o,routes:[...o.routes.filter(r=>pair(r)!==k),...(route?[route]:[])]}:o)}:{})}))};
}
