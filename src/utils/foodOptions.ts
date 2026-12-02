import type {FoodOption,ItineraryDay,ItineraryStop,TravelRoute} from '../types/itinerary';
import {edges,modes,travelBuffer} from './branchRoutes';
const string=(v:unknown,max=500)=>typeof v==='string'?v.trim().slice(0,max):'';
export function parseFoodOptions(raw:unknown):FoodOption[]{
 if(!Array.isArray(raw)||raw.length>12)throw Error('餐廳選項格式不正確（最多 12 間）');
 const seen=new Set<string>();
 return raw.map(x=>{
  if(!x||typeof x!=='object')throw Error('餐廳資料不正確');
  const id=string(x.id,100),name=string(x.name,150),mapQuery=string(x.mapQuery);
  if(!id||seen.has(id)||!name||!mapQuery||!Array.isArray(x.routes)||x.routes.length>8)throw Error('餐廳名稱、地點、ID 或交通資料不正確');seen.add(id);
  const used=new Set<string>();
  const routes:TravelRoute[]=x.routes.map((r:any)=>{
   const fromEventId=string(r?.fromEventId,150),toEventId=string(r?.toEventId,150),k=JSON.stringify([fromEventId,toEventId]);
   if(!fromEventId||!toEventId||used.has(k)||!Number.isFinite(r?.durationMinutes)||r.durationMinutes<0||r.durationMinutes>1440)throw Error('餐廳交通時間或路線不正確');used.add(k);
   const list=r.transportModes??(r.transportMode?[r.transportMode]:[]);
   if(!Array.isArray(list)||!list.length||list.length>20||list.some((m:unknown)=>typeof m!=='string'||m==='mixed'||!Object.hasOwn(modes,m)))throw Error('餐廳交通方式不正確');
   return {fromEventId,toEventId,durationMinutes:Math.round(r.durationMinutes),transportMode:list.length>1?'mixed':list[0],transportModes:[...list],notes:string(r.notes)};
  });
  const image=string(x.image,2000);if(image&&!/^(https?:\/\/|\/images\/)/.test(image))throw Error('餐廳圖片網址不正確');
  return {id,name,branch:string(x.branch,150),description:string(x.description),mapQuery,image,routes,...(typeof x.localPlaceId==='string'&&/^[\w-]{1,512}$/.test(x.localPlaceId)?{localPlaceId:x.localPlaceId,...(typeof x.localQuery==='string'?{localQuery:x.localQuery.slice(0,300)}:{})}:{})};
 });
}
export function foodRoutes(day:ItineraryDay,stopId:string,opt:FoodOption){
 const needed=edges(day).filter(e=>e.fromEventId===stopId||e.toEventId===stopId);
 const result=needed.map(e=>opt.routes.find(r=>r.fromEventId===e.fromEventId&&r.toEventId===e.toEventId));
 return {complete:result.every(Boolean),routes:result.filter((r):r is TravelRoute=>!!r),needed};
}
export function selectFoodOption(day:ItineraryDay,stopId:string,optionId:string):ItineraryDay{
 const stop=day.stops.find(s=>s.id===stopId),opt=stop?.foodOptions?.find(o=>o.id===optionId);if(!stop||!opt)throw Error('找不到餐廳選項');
 // Adjacent food choices can invalidate previously measured endpoints; refuse rather than guess.
 const {complete,routes,needed}=foodRoutes(day,stopId,opt);
 if(!complete)throw Error('前後站交通資料不完整，請先更新餐廳選項。');
 if(needed.some(e=>day.stops.find(s=>s.id===(e.fromEventId===stopId?e.toEventId:e.fromEventId))?.foodOptions?.length))throw Error('相鄰餐廳選項需重新計算交通，暫不支援自動選擇。');
 const label=(r:TravelRoute)=>r.notes||r.transportModes?.map(m=>modes[m]).join(' ＋ ')||modes[r.transportMode||'']||'';
 const updated=day.stops.map(s=>{
  const out=routes.filter(r=>r.fromEventId===s.id),inc=routes.filter(r=>r.toEventId===s.id);
  let next:ItineraryStop=s;
  if(s.id===stopId)next={...s,title:opt.name,locationName:[opt.name,opt.branch].filter(Boolean).join(' · '),mapQuery:opt.mapQuery,selectedFoodOptionId:opt.id};
  if(out.length)next={...next,transitToNext:out.length===1?label(out[0]):''};
  if(inc.length)next={...next,schedule:{...next.schedule,travelFromPreviousMinutes:inc.length===1?inc[0].durationMinutes:undefined}};
  return next;
 });
 return {...day,stops:updated,travelRoutes:[...(day.travelRoutes||[]).filter(r=>r.fromEventId!==stopId&&r.toEventId!==stopId),...routes]};
}
export function foodWarnings(day:ItineraryDay,stopId:string){return edges(day).filter(e=>e.fromEventId===stopId||e.toEventId===stopId).flatMap(e=>{const a=day.stops.find(s=>s.id===e.fromEventId)!,b=day.stops.find(s=>s.id===e.toEventId)!;const n=travelBuffer(day,a,b);return n!==null&&n<0?[`${a.title} → ${b.title}：時間不足 ${-n} 分鐘`]:[];});}
