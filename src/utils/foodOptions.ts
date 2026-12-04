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
  const routes:TravelRoute[]=x.routes.map((r:any,index:number)=>{
   const context=`餐廳 ${name} (${id}) · 路段 ${index+1}`;
   const fromEventId=string(r?.fromEventId,150),toEventId=string(r?.toEventId,150),k=JSON.stringify([fromEventId,toEventId]);
   if(!fromEventId||!toEventId||used.has(k)||(r?.durationMinutes!=null&&(typeof r.durationMinutes!=='number'||!Number.isFinite(r.durationMinutes)||r.durationMinutes<0||r.durationMinutes>1440)))throw Error(`${context}：路段 ID 不正確、重複或 durationMinutes 不是 null／0–1440 分鐘`) ;used.add(k);
   const list=r.transportModes??(r.transportMode?[r.transportMode]:[]);
   if(!Array.isArray(list)||!list.length||list.length>20||list.some((m:unknown)=>typeof m!=='string'||m==='mixed'||!Object.hasOwn(modes,m)))throw Error(`${context}：交通方式不正確`);
   return {fromEventId,toEventId,durationMinutes:r.durationMinutes==null?null:Math.round(r.durationMinutes),transportMode:list.length>1?'mixed':list[0],transportModes:[...list],notes:string(r.notes)};
  });
  const image=string(x.image,2000);if(image&&!/^(https?:\/\/|\/images\/)/.test(image))throw Error('餐廳圖片網址不正確');
  return {id,name,branch:string(x.branch,150),description:string(x.description),mapQuery,image,routes,...(typeof x.localPlaceId==='string'&&/^[\w-]{1,512}$/.test(x.localPlaceId)?{localPlaceId:x.localPlaceId,...(typeof x.localQuery==='string'?{localQuery:x.localQuery.slice(0,300)}:{})}:{})};
 });
}
export function foodRoutes(day:ItineraryDay,stopId:string,opt:FoodOption){
 const needed=edges(day).filter(e=>e.fromEventId===stopId||e.toEventId===stopId);
 const result=needed.map(e=>opt.routes.find(r=>r.fromEventId===e.fromEventId&&r.toEventId===e.toEventId));
 return {complete:result.every(r=>r!=null&&r.durationMinutes!=null),routes:result.filter((r):r is TravelRoute=>!!r),needed};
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
  if(s.id===stopId)next={...s,title:opt.name,locationName:[opt.name,opt.branch].filter(Boolean).join(' · '),mapQuery:opt.mapQuery,localPlaceId:opt.localPlaceId,localQuery:opt.localQuery,selectedFoodOptionId:opt.id};
  if(out.length)next={...next,transitToNext:out.length===1?label(out[0]):''};
  if(inc.length)next={...next,schedule:{...next.schedule,travelFromPreviousMinutes:inc.length===1?inc[0].durationMinutes??undefined:undefined}};
  return next;
 });
 const pendingRouteModes={...day.pendingRouteModes};for(const r of routes)delete pendingRouteModes[JSON.stringify([r.fromEventId,r.toEventId])];
 return {...day,pendingRouteModes,stops:updated,travelRoutes:[...(day.travelRoutes||[]).filter(r=>r.fromEventId!==stopId&&r.toEventId!==stopId),...routes]};
}
export function foodWarnings(day:ItineraryDay,stopId:string){return edges(day).filter(e=>e.fromEventId===stopId||e.toEventId===stopId).flatMap(e=>{const a=day.stops.find(s=>s.id===e.fromEventId)!,b=day.stops.find(s=>s.id===e.toEventId)!;const n=travelBuffer(day,a,b);return n!==null&&n<0?[`${a.title} → ${b.title}：時間不足 ${-n} 分鐘`]:[];});}

/** Save user-entered restaurant records as a single itinerary edit. Do not persist Maps previews. */
export function saveFoodOptions515(day:ItineraryDay,stopId:string,raw:FoodOption[],selectedId:string|null):ItineraryDay{
 const stop=day.stops.find(s=>s.id===stopId);if(!stop)throw Error('找不到用餐活動');
 const options=parseFoodOptions(raw);
 if(selectedId&&!options.some(o=>o.id===selectedId))throw Error('已選餐廳不存在');
 const needed=edges(day).filter(e=>e.fromEventId===stopId||e.toEventId===stopId);
 const key=(r:{fromEventId:string;toEventId:string})=>JSON.stringify([r.fromEventId,r.toEventId]);
 const allowed=new Set(needed.map(key));
 for(const o of options)for(const r of o.routes)if(!allowed.has(key(r)))throw Error(`${o.name}：交通路段與目前行程不相符`);
 const before=parseFoodOptions(stop.foodOptions??[]).find(o=>o.id===stop.selectedFoodOptionId), chosen=options.find(o=>o.id===selectedId);
 const completedPending={...day.pendingRouteModes};
 for(const e of needed){const other=day.stops.find(s=>s.id===(e.fromEventId===stopId?e.toEventId:e.fromEventId));if(options.length&&!other?.foodOptions?.length&&options.every(o=>o.routes.some(r=>key(r)===key(e)&&r.durationMinutes!=null)))delete completedPending[key(e)];}
 if(stop.schedule?.fixedStart){const sameSelection=(stop.selectedFoodOptionId??null)===selectedId;const sameLocation=!before&&!chosen||!!before&&!!chosen&&(before.localPlaceId?before.localPlaceId===chosen.localPlaceId:before.mapQuery===chosen.mapQuery);if(!sameSelection||!sameLocation)throw Error('固定預約餐廳不可變更選擇或地點，請先核實預約');}
 // A change to an unselected alternative must not touch the active meal's routes.
 if((!!stop.foodOptions?.length===!!options.length)&&(stop.selectedFoodOptionId??null)===selectedId&&JSON.stringify(before)===JSON.stringify(chosen))return {...day,pendingRouteModes:completedPending,stops:day.stops.map(s=>s.id===stopId?{...s,foodOptions:options,selectedFoodOptionId:selectedId}:s)};
 const activeRoutes=(chosen?.routes??[]).filter(r=>!needed.some(e=>key(e)===key(r)&&day.stops.find(s=>s.id===(e.fromEventId===stopId?e.toEventId:e.fromEventId))?.foodOptions?.length));
 const pending={...completedPending};
 for(const e of needed){const k=key(e);const r=activeRoutes.find(x=>key(x)===k);if(r?.durationMinutes!=null){if(options.every(o=>o.routes.some(x=>key(x)===k&&x.durationMinutes!=null)))delete pending[k];continue;}if(r?.durationMinutes==null){const modes=r?.transportModes??[];const m=modes.some(m=>['mrt','train','hsr','bus','ferry'].includes(m))?'mrt':r?.transportMode;if(m&&['walking','mrt','car','taxi','charter'].includes(m))pending[k]=m as NonNullable<ItineraryDay['pendingRouteModes']>[string];}}
 const updated=day.stops.map(s=>{
  let next=s;
  if(s.id===stopId){next={...s,foodOptions:options,selectedFoodOptionId:selectedId};if(chosen)next={...next,title:chosen.name,locationName:[chosen.name,chosen.branch].filter(Boolean).join(' · '),mapQuery:chosen.mapQuery,localPlaceId:chosen.localPlaceId,localQuery:chosen.localQuery};else if(before)next={...next,title:'餐廳選擇',locationName:'',mapQuery:'',localPlaceId:undefined,localQuery:undefined};}
  const out=needed.filter(e=>e.fromEventId===s.id),inc=needed.filter(e=>e.toEventId===s.id);
  if(out.length){const r=activeRoutes.find(r=>out.length===1&&key(r)===key(out[0]));next={...next,transitToNext:r?.notes??''};}
  if(inc.length){const r=activeRoutes.find(r=>inc.length===1&&key(r)===key(inc[0]));next={...next,schedule:{...next.schedule,travelFromPreviousMinutes:r?.durationMinutes??undefined}};}
  return next;
 });
 return {...day,stops:updated,pendingRouteModes:pending,travelRoutes:[...(day.travelRoutes??[]).filter(r=>!allowed.has(key(r))),...activeRoutes]};
}

/** Apply user-approved display text and a verified location; preserve only same-location routes. */
export function verifyFoodPlace5151(option:FoodOption,placeId:string,name:string,query:string,confirmSameUnidentified=false):FoodOption{
 const approved=name.trim().slice(0,150),q=query.trim().slice(0,300);
 if(!approved||!q||!/^[-\w]{1,512}$/.test(placeId))throw Error('餐廳名稱或地點不正確');
 const keep=option.localPlaceId===placeId||(!option.localPlaceId&&confirmSameUnidentified);
 return {...option,name:approved,mapQuery:q,localPlaceId:placeId,localQuery:q,...(keep?{}:{routes:option.routes.map(r=>({...r,durationMinutes:null,notes:''}))})};
}
