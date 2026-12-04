import React,{useSyncExternalStore} from 'react';
import {createPortal} from 'react-dom';
import {subscribeMapsActivity,getMapsActivity} from '../utils/mapsActivity555';
export function MapsActivityBubble(){
  const activity=useSyncExternalStore(subscribeMapsActivity,getMapsActivity,getMapsActivity);
  if(!activity||typeof document==='undefined')return null;
  return createPortal(<div role="status" aria-live="polite" aria-atomic="true" style={{top:'max(0.75rem, env(safe-area-inset-top))'}} className="pointer-events-none fixed left-1/2 z-[2000] -translate-x-1/2 max-w-[92vw] rounded-full bg-[#F4F2ED] px-4 py-3 shadow-lg ring-1 ring-black/10 flex items-center gap-3 text-xs text-[#1F3FB0]">
    <span aria-hidden="true" className="h-5 w-5 shrink-0 rounded-full border-2 border-[#1F3FB0]/25 border-t-[#1F3FB0] animate-spin motion-reduce:animate-none"/>
    <span className="min-w-0"><span className="block font-semibold">{activity.kind==='search'?'正在搜尋 Google Maps 地點…':'正在計算 Google Maps 交通…'}</span>{activity.total!==undefined&&activity.total>0&&<span className="block text-[#686259]">已處理 {activity.processed??0} / {activity.total} 段</span>}</span>
  </div>,document.body);
}
