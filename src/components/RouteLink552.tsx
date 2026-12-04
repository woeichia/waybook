import React from 'react';
import { Navigation } from 'lucide-react';
import { modes } from '../utils/branchRoutes';
import { liveRouteText, type DirectionLink, type LiveRoutePreview } from '../utils/liveRouteDisplay552';
export function RouteLink552({link}:{link:DirectionLink}) {
 return <a href={link.href} target="_blank" rel="noopener noreferrer" aria-label={`Google Maps 路線：${link.label}`} title={link.label} onClick={e=>e.stopPropagation()} className="inline-flex min-w-10 min-h-10 shrink-0 items-center justify-center gap-0.5 rounded-full text-[#1F3FB0] hover:bg-black/5 focus-visible:outline-2 focus-visible:outline-[#1F3FB0]"><Navigation className="w-3.5 h-3.5 shrink-0"/>{link.shortLabel&&<span className="text-[10px]">{link.shortLabel}</span>}</a>;
}
export function LiveRoute552({preview,showDuration=true,compact=false}:{preview:LiveRoutePreview;showDuration?:boolean;compact?:boolean}) {
 const {label,text}=liveRouteText(preview,showDuration);
 if(compact)return <div className="mt-1 text-[11px] text-[#5E5A52] leading-relaxed break-words">{text&&<p>{text}</p>}<p className="text-[10px] text-[#776953]">即時估算 · 未儲存{preview.route.notes?.includes('代表時段估算')?' · 以本日12:00估算，班次待確認':preview.route.notes?.includes('依原定出發時間估算')?' · 出發時間待確認':''}</p></div>;
 const fullText=showDuration?preview.route.notes??'':text;
 const departure=preview.departureTime?new Date(preview.departureTime):null;
 const clock=(date:Date)=>date.toLocaleTimeString('zh-TW',{timeZone:'Asia/Taipei',hour:'2-digit',minute:'2-digit',hour12:false});
 const at=departure&&!Number.isNaN(departure.getTime())?clock(departure):'';
 const actualModes=preview.route.transportModes?.map(m=>modes[m]??m).join(' ＋ ');
 const queried=clock(new Date(preview.receivedAt));
 // Timeline displays a concise transit summary, not turn-by-turn instructions or timestamps.
 if(!showDuration){const transit=text.split(/[；;\n]/).filter(s=>/→|(?:搭乘|轉乘).*(?:線|站)/.test(s)).slice(0,3).join('；');return <div className="mt-1 text-[11px] text-[#1F3FB0]">{transit&&<p>{transit.slice(0,150)}</p>}<p className="text-[#776953]">即時路線預覽</p></div>;}
 return <div className="mt-1 border-t border-black/10 pt-1 text-[11px] text-[#1F3FB0] leading-relaxed break-words"><p><span translate="no" className="whitespace-nowrap text-xs font-normal text-[#5E5E5E]">Google Maps</span><span className="font-medium">{label.slice("Google Maps".length)}</span></p>{actualModes&&<p>{actualModes}</p>}{fullText&&<p>{fullText}</p>}<p className="text-[#776953]">{at?`查詢出發 ${at} · `:''}查詢於 {queried} · 僅本機暫時顯示，未儲存</p></div>;
}
