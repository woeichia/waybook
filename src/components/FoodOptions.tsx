import React,{useState,useSyncExternalStore} from 'react';
import {Utensils,MapPin,Check,ChevronDown} from 'lucide-react';
import type {ItineraryDay,ItineraryStop,TravelRoute,FoodOption} from '../types/itinerary';
import {buildStopMapsUrl} from '../utils/itinerary';
import {modes} from '../utils/branchRoutes';
import {foodRoutes} from '../utils/foodOptions';
import {routeDisplay,subscribeLiveRoutes,liveRouteRevision} from '../utils/liveRouteDisplay552';
import {RouteLink552,LiveRoute552} from './RouteLink552';
function label(r:TravelRoute){return (r.transportModes?.map(m=>modes[m]).join('＋')||modes[r.transportMode||'']||'交通')+' · '+(r.durationMinutes==null?'交通時間待確認':r.durationMinutes+' 分鐘');}
function FoodLegs({day,stop,option,incoming,allowPending}:{day?:ItineraryDay;stop:ItineraryStop;option:FoodOption;incoming:boolean;allowPending:boolean}){
 const {needed}=day?foodRoutes(day,stop.id,option):{needed:option.routes};
 const legs=needed.filter(r=>incoming?r.toEventId===stop.id:r.fromEventId===stop.id);
 return <div className="min-w-0"><p className="text-[#97856E] mb-1">{incoming?'從上一站':'前往下一站'}</p>
 {legs.length?legs.map(e=>{
  const a=day?.stops.find(s=>s.id===e.fromEventId),b=day?.stops.find(s=>s.id===e.toEventId);
  const info=day&&a&&b?routeDisplay(day,a,b,{stopId:stop.id,value:option}):undefined;
  const r=option.routes.find(r=>r.fromEventId===e.fromEventId&&r.toEventId===e.toEventId);
  const baseText=r?label(r):info?.modeKeys.length?info.modeKeys.map(m=>modes[m]??m).join('＋')+' · 交通時間待確認':allowPending?'待計算':'交通時間待確認';
  const text=info?.live&&r?.durationMinutes==null?baseText.replace(/交通時間待確認|待計算/,'已存時間待確認'):baseText;
  return <div className="mb-1" key={JSON.stringify([e.fromEventId,e.toEventId])}>
   {legs.length>1&&<p className="font-medium">{incoming?a?.title:b?.title}</p>}
   <div className="flex flex-wrap items-center gap-x-1"><span>{text}</span>{info?.link&&<RouteLink552 link={info.link}/>}</div>
   {r?.notes&&(!info?.live||r.durationMinutes!=null)&&<p className="mt-1">{r.notes}</p>}
   {info?.live&&<LiveRoute552 preview={info.live}/>}
  </div>;
 }):<p>{allowPending?'待計算':'—'}</p>}</div>;
}
export function FoodOptions({stop,day,onSelect,allowPending=false}:{stop:ItineraryStop;day?:ItineraryDay;onSelect?:(id:string)=>void;allowPending?:boolean}){
 useSyncExternalStore(subscribeLiveRoutes,liveRouteRevision,liveRouteRevision);
 const [open,setOpen]=useState(true);const opts=stop.foodOptions;if(!opts?.length)return null;
 return <section className="mt-4 pt-3 border-t border-black/10 space-y-2" aria-label="餐廳選擇">
 <button type="button" className="flex w-full items-center gap-2 text-sm font-semibold text-[#514638]" aria-expanded={open} onClick={()=>setOpen(v=>!v)}><Utensils className="w-4 h-4 text-[#887359]"/>餐廳選擇<span className="ml-auto text-xs font-normal text-[#887359]">{stop.selectedFoodOptionId?'已選擇':`${opts.length} 個選項`}</span><ChevronDown className={`w-4 h-4 transition-transform ${open?'rotate-180':''}`}/></button>
 {open&&opts.map(o=>{const selected=o.id===stop.selectedFoodOptionId;const data=day?foodRoutes(day,stop.id,o):{complete:false,routes:o.routes};return <article key={o.id} className={`rounded-2xl border p-3 space-y-2 ${selected?'bg-[#E3E8D9] border-[#9DA98B]':'bg-[#FAF7EF] border-[#D9D1C3]'}`}><div className="flex items-center gap-3">{o.image?<img src={o.image} alt={o.name} className="w-[68px] h-[68px] rounded-xl object-cover shrink-0"/>:<div className="w-[68px] h-[68px] rounded-xl bg-[#EAE4D6] grid place-items-center shrink-0"><Utensils className="w-6 h-6 text-[#887359]"/></div>}<div className="flex-1 min-w-0"><p className="font-semibold text-sm text-[#514638]">{o.name}</p><p className="text-xs text-[#887B69] mt-1">{o.branch}</p><p className="text-xs text-[#887B69]">{o.description}</p></div><a href={buildStopMapsUrl(o.mapQuery,o.localPlaceId)} target="_blank" rel="noopener noreferrer" aria-label={`查看 ${o.name} 地點`} className="min-h-10 min-w-10 rounded-full bg-[#EAE4D6] grid place-items-center text-[#887359]"><MapPin className="w-4 h-4"/></a></div>
 <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#D9D1C3] text-xs text-[#776953]"><FoodLegs day={day} stop={stop} option={o} incoming allowPending={allowPending}/><FoodLegs day={day} stop={stop} option={o} incoming={false} allowPending={allowPending}/></div>
 {onSelect?<button type="button" disabled={selected||(!data.complete&&!allowPending)} onClick={()=>onSelect(o.id)} className={`w-full rounded-full border py-1.5 text-xs ${selected?'bg-[#D6DFCA] text-[#62744E] border-[#99A58A]':'border-[#D4CCBD] text-[#776953]'} disabled:opacity-70`}>{selected?<><Check className="inline w-3 h-3"/> 已選擇此餐廳</>:data.complete?'選擇此餐廳':allowPending?'選擇此餐廳（交通待補）':'交通資料待補'}</button>:selected?<p className="text-center text-xs text-[#62744E]">✓ 已選擇此餐廳</p>:null}</article>})}
 </section>;
}
