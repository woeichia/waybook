import React,{useState,useRef} from 'react';
import type {ItineraryDay,TravelRoute} from '../types/itinerary';
import {refreshPendingRoutes505} from '../utils/branchRouteRefresh';
import {scheduleManualDay} from '../utils/manualProduction511';
export function PendingRouteReview511({day}:{day:ItineraryDay}){
 const [preview,P]=useState<ItineraryDay|null>(null),[warnings,W]=useState<string[]>([]),[busy,B]=useState(false);const lock=useRef(false);
 const run=async()=>{if(lock.current)return;lock.current=true;B(true);P(null);W([]);try{const result=await refreshPendingRoutes505(day);const scheduled=scheduleManualDay(result.day);P(scheduled.day);W([...result.failures,...scheduled.warnings]);}catch(e){W([String(e)]);}finally{lock.current=false;B(false);}};
 const text=(r:TravelRoute)=>`${day.stops.find(s=>s.id===r.fromEventId)?.title??r.fromEventId} → ${day.stops.find(s=>s.id===r.toEventId)?.title??r.toEventId}：${r.durationMinutes==null?'交通時間待確認':r.durationMinutes+' 分鐘'}${r.notes?' · '+r.notes:''}`;
 return <details className="rounded-xl bg-[#F4F2ED] p-3 text-xs space-y-2"><summary className="cursor-pointer font-semibold">重新計算本日待確認交通 · 即時預覽</summary><button type="button" disabled={busy} className="rounded-lg bg-[#1F3FB0] text-white p-2" onClick={()=>void run()}>{busy?'計算中…':'查詢待確認路線'}</button><p>僅查詢已有交通偏好的待確認路段。此預覽不會永久儲存或發佈；如需保存，請自行核實並在交通資訊內填寫自己的安排。</p>{preview&&<div className="space-y-1"><p className="font-semibold">預覽活動時間</p>{preview.stops.map(s=><p key={s.id}>{s.title} · {s.time}</p>)}<p className="font-semibold">路線</p>{preview.travelRoutes?.map(r=><p key={r.fromEventId+r.toEventId}>{text(r)}</p>)}{preview.stops.flatMap(s=>(s.foodOptions??[]).flatMap(o=>o.routes.map(r=><p key={o.id+r.fromEventId+r.toEventId}>{o.name} · {text(r)}</p>)))}</div>}{warnings.map((w,i)=><p key={i} className="text-amber-800">{w}</p>)}</details>;
}
