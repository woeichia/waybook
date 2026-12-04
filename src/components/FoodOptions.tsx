import React,{useState,useSyncExternalStore} from 'react';
import {Utensils,MapPin,Check,ChevronDown,TrainFront,Bus,Car,Footprints,Plane,Ship,Route} from 'lucide-react';
import type {ItineraryDay,ItineraryStop,FoodOption} from '../types/itinerary';
import {buildStopMapsUrl} from '../utils/itinerary';
import {modes,inactive} from '../utils/branchRoutes';
import {foodRoutes} from '../utils/foodOptions';
import {routeDisplay,subscribeLiveRoutes,liveRouteRevision} from '../utils/liveRouteDisplay552';
import {RouteLink552} from './RouteLink552';
const icons:Record<string,typeof Route>={mrt:TrainFront,train:TrainFront,hsr:TrainFront,bus:Bus,charter:Bus,car:Car,taxi:Car,walking:Footprints,flight:Plane,ferry:Ship,mixed:Route};
function FoodLegs({day,stop,option,incoming,allowPending}:{day?:ItineraryDay;stop:ItineraryStop;option:FoodOption;incoming:boolean;allowPending:boolean}){
 const {needed}=day?foodRoutes(day,stop.id,option):{needed:option.routes};
 const legs=needed.filter(r=>(incoming?r.toEventId===stop.id:r.fromEventId===stop.id)&&(!day||!inactive(day,incoming?r.fromEventId:r.toEventId))); 
 return <div className="min-w-0"><p className="text-[#97856E] mb-1">{incoming?'從上一站':'前往下一站'}</p>
 {legs.length?legs.map(e=>{
  const a=day?.stops.find(s=>s.id===e.fromEventId),b=day?.stops.find(s=>s.id===e.toEventId);
  const info=day&&a&&b?routeDisplay(day,a,b,{stopId:stop.id,value:option}):undefined;
  const r=option.routes.find(r=>r.fromEventId===e.fromEventId&&r.toEventId===e.toEventId);
  const live=r?.durationMinutes==null?info?.live:undefined;const minutes=r?.durationMinutes??live?.route.durationMinutes;
  const modeKeys=live?.route.transportModes?.length?live.route.transportModes:info?.modeKeys.length?info.modeKeys:r?.transportModes??(r?.transportMode?[r.transportMode]:[]);
  return <div className={legs.length>1?"mb-2 rounded-lg border border-[#D9D1C3] p-2":"mb-1"} key={JSON.stringify([e.fromEventId,e.toEventId])}>
   {legs.length>1&&<p className="font-medium">{incoming?a?.title:b?.title}</p>}
   <div className="flex items-center flex-wrap gap-x-1">{modeKeys.map((m,i)=>{const Icon=icons[m]??Route;return <Icon key={i} aria-label={modes[m]??m} className="w-3.5 h-3.5 shrink-0"/>;})}{info?.link&&<RouteLink552 link={info.link}/>}</div>
   <p className={minutes==null?'text-xs':'text-sm font-semibold text-[#1F3FB0]'}>{minutes==null?'交通時間待確認':`約 ${minutes} 分鐘`}</p>
   {live&&<p className="text-[10px] text-[#776953]">即時估算 · 未儲存{live.route.notes?.includes('代表時段估算')?' · 12:00 代表時段':live.route.notes?.includes('依原定出發時間估算')?' · 出發時間待確認':''}</p>}
  </div>;
 }):<p>{allowPending?'待計算':'—'}</p>}</div>;
}
export function FoodOptions({stop,day,onSelect,allowPending=false,previewId,onPreview}:{stop:ItineraryStop;day?:ItineraryDay;onSelect?:(id:string)=>void;allowPending?:boolean;previewId?:string|null;onPreview?:(id:string|null)=>void}){
 useSyncExternalStore(subscribeLiveRoutes,liveRouteRevision,liveRouteRevision);
 const [open,setOpen]=useState(true);const opts=stop.foodOptions;if(!opts?.length)return null;const activePreview=opts.some(o=>o.id===previewId)?previewId:null;
 return <section className="mt-4 pt-3 border-t border-black/10 space-y-2" aria-label="餐廳選擇">
 <button type="button" className="flex w-full items-center gap-2 text-sm font-semibold text-[#514638]" aria-expanded={open} onClick={()=>setOpen(v=>!v)}><Utensils className="w-4 h-4 text-[#887359]"/>餐廳選擇<span className="ml-auto text-xs font-normal text-[#887359]">{activePreview?'預覽中':stop.selectedFoodOptionId?'已選擇':`${opts.length} 個選項`}</span><ChevronDown className={`w-4 h-4 transition-transform ${open?'rotate-180':''}`}/></button>
 {open&&opts.filter(o=>!activePreview||o.id===activePreview).map(o=>{const selected=o.id===stop.selectedFoodOptionId;const data=day?foodRoutes(day,stop.id,o):{complete:false,routes:o.routes};return <article key={o.id} className={`rounded-2xl border p-3 space-y-2 ${selected?'bg-[#E3E8D9] border-[#9DA98B]':'bg-[#FAF7EF] border-[#D9D1C3]'}`}><div className="flex items-center gap-3">{o.image?<img src={o.image} alt={o.name} className="w-[68px] h-[68px] rounded-xl object-cover shrink-0"/>:<div className="w-[68px] h-[68px] rounded-xl bg-[#EAE4D6] grid place-items-center shrink-0"><Utensils className="w-6 h-6 text-[#887359]"/></div>}<div className="flex-1 min-w-0"><p className="font-semibold text-sm text-[#514638]">{o.name}</p><p className="text-xs text-[#887B69] mt-1">{o.branch}</p><p className="text-xs text-[#887B69]">{o.description}</p></div><a href={buildStopMapsUrl(o.mapQuery,o.localPlaceId)} target="_blank" rel="noopener noreferrer" aria-label={`查看 ${o.name} 地點`} className="min-h-10 min-w-10 rounded-full bg-[#EAE4D6] grid place-items-center text-[#887359]"><MapPin className="w-4 h-4"/></a></div>
 <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#D9D1C3] text-xs text-[#776953]"><FoodLegs day={day} stop={stop} option={o} incoming allowPending={allowPending}/><FoodLegs day={day} stop={stop} option={o} incoming={false} allowPending={allowPending}/></div>
 <div className="flex items-stretch gap-2">{onPreview&&<button type="button" aria-pressed={activePreview===o.id} className="flex-1 min-h-9 rounded-full border border-[#D4CCBD] text-xs text-[#1F3FB0]" onClick={()=>onPreview(activePreview===o.id?null:o.id)}>{activePreview===o.id?'取消預覽':'預覽'}</button>}{onSelect?<button type="button" disabled={selected||(!data.complete&&!allowPending)} onClick={()=>onSelect(o.id)} className={`flex-1 min-h-9 rounded-full border py-1.5 text-xs ${selected?'bg-[#D6DFCA] text-[#62744E] border-[#99A58A]':'border-[#D4CCBD] text-[#776953]'} disabled:opacity-70`}>{selected?<><Check className="inline w-3 h-3"/> 已選擇此餐廳</>:data.complete?'選擇此餐廳':allowPending?'選擇此餐廳（交通待補）':'交通資料待補'}</button>:selected?<p className="text-center text-xs text-[#62744E]">✓ 已選擇此餐廳</p>:null}</div></article>})}
 </section>;
}
