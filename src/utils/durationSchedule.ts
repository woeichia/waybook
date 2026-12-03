// Local preview only. Pure deterministic scheduling; no API calls or storage.
export type Stop={id:string;title:string;time:string;schedule?:{departure?:boolean;durationMinutes?:number;fixedStart?:boolean;travelFromPreviousMinutes?:number;bufferMinutes?:number;originalPlannedTime?:string};foodOptions?:{id:string;routes:Route[]}[];selectedFoodOptionId?:string|null};
export type Route={fromEventId:string;toEventId:string;durationMinutes:number|null};
export type Day={pendingRouteModes?:Record<string,string>;stops:Stop[];travelRoutes?:Route[];optionalGroups?:{eventIds:string[];selectedEventId?:string|null}[]};
export function parseRange(t:string){const m=t.match(/^\s*(\d{1,2}):(\d{2})\s*[-–—~～至]\s*(\d{1,2}):(\d{2})\s*$/);if(!m)return null;const [h,a,k,b]=m.slice(1).map(Number);if(h>23||k>23||a>59||b>59)return null;const start=h*60+a,end=k*60+b;return end>=start?{start,end}:null;}
export function startTime(t:string){const range=parseRange(t);if(range)return range.start;const m=t.match(/^\s*(\d{1,2}):(\d{2})\s*(AM|PM)?\s*$/i);if(!m)return null;let h=Number(m[1]);const min=Number(m[2]);if(min>59||h>23)return null;if(m[3]){if(h<1||h>12)return null;h=h%12+(m[3].toUpperCase()==='PM'?12:0);}return h*60+min;}
export const formatTime=(m:number)=>`${String(Math.floor(m/60)).padStart(2,'0')}:${String(m%60).padStart(2,'0')}`;
export function stay(s:Stop){if(s.schedule?.departure)return 0;const d=s.schedule?.durationMinutes;const r=parseRange(s.time)??parseRange(s.schedule?.originalPlannedTime??'');return Number.isInteger(d)&&d!>=0&&d!<1440?d!:r?r.end-r.start:null;}
export function buffer(s:Stop){const n=s.schedule?.bufferMinutes;return Number.isInteger(n)&&n!>=0&&n!<=720?n!:0;}
export function plannedTime(s:Stop){return s.schedule?.originalPlannedTime??s.time;}
export function scheduleDay<T extends Day>(day:T):{day:T;warnings:string[]}{
 const warnings:string[]=[];const updated=new Map<string,Stop>();let prev:Stop|undefined;let end:number|null=null;let first=true;const seen=new Set<string>();
 const update=(s:Stop,time:string)=>{const duration=stay(s);updated.set(s.id,{...s,time,schedule:{...s.schedule,originalPlannedTime:plannedTime(s),...(duration===null?{}:{durationMinutes:duration})}});};
 for(const raw of day.stops){const g=day.optionalGroups?.find(g=>g.eventIds.includes(raw.id));if(g){if(seen.has(g.eventIds[0]))continue;seen.add(g.eventIds[0]);for(const candidate of day.stops.filter(x=>g.eventIds.includes(x.id)&&x.id!==g.selectedEventId)){if(!candidate.schedule?.fixedStart)update(candidate,'時間待定');}}const s=g?day.stops.find(x=>x.id===g.selectedEventId):raw;
 if(!s){warnings.push('備選活動尚未選擇，後續時間待定');end=null;prev=undefined;first=false;continue;}
 const anchor=startTime(s.time)??startTime(plannedTime(s)),duration=stay(s);const fixed=s.schedule?.fixedStart===true;
 const unresolvedFood=!!s.foodOptions?.length&&!s.foodOptions.some(o=>o.id===s.selectedFoodOptionId);
 let start:number|null=null;let arrival:number|null=null;
 if(first&&!unresolvedFood)start=anchor;else if(prev&&end!==null){const a=prev.foodOptions?.length?prev.foodOptions.find(o=>o.id===prev!.selectedFoodOptionId):undefined;const b=s.foodOptions?.length?s.foodOptions.find(o=>o.id===s.selectedFoodOptionId):undefined;const unresolved=(prev.foodOptions?.length&&!a)||unresolvedFood||(a&&b);const source=a?a.routes:b?b.routes:day.travelRoutes??[];const route=unresolved?undefined:source.find(r=>r.fromEventId===prev!.id&&r.toEventId===s.id);if(route&&route.durationMinutes!=null&&Number.isFinite(route.durationMinutes)&&route.durationMinutes>=0)arrival=end+Math.ceil(route.durationMinutes)+buffer(s);else if(!route&&!unresolved&&!a&&!b&&!day.pendingRouteModes?.[JSON.stringify([prev.id,s.id])]&&!day.optionalGroups?.some(g=>g.eventIds.includes(prev!.id)||g.eventIds.includes(s.id))&&Number.isInteger(s.schedule?.travelFromPreviousMinutes)&&s.schedule!.travelFromPreviousMinutes!>=0)arrival=end+s.schedule!.travelFromPreviousMinutes!+buffer(s);else warnings.push(`${prev.title} → ${s.title}：交通待確認，後續時間待定`);start=arrival;}
 if(fixed){start=anchor;if(!first&&arrival===null)warnings.push(`${s.title}：固定時間保留，抵達時間尚未確認`);if(arrival!==null&&start!==null&&arrival>start)warnings.push(`${s.title}：固定時間衝突，預計遲到 ${arrival-start} 分鐘`);}
 if(duration===null||start===null||start+duration>=1440){if(duration===null)warnings.push(`${s.title}：停留時間待確認`);if(start===null)warnings.push(`${s.title}：開始時間待定`);if(start!==null&&duration!==null&&start+duration>=1440)warnings.push(`${s.title}：跨日，請手動調整`);update(s,fixed&&anchor!==null?(startTime(s.time)!==null?s.time:plannedTime(s)):'時間待定');end=null;}else{update(s,s.schedule?.departure?formatTime(start):`${formatTime(start)} – ${formatTime(start+duration)}`);end=(fixed&&arrival!==null&&arrival>start)||unresolvedFood?null:start+duration;}
 prev=s;first=false;
 }
 return {day:{...day,stops:day.stops.map(s=>updated.get(s.id)??s)} as T,warnings};
}
