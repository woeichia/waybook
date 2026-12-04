import type { FoodOption, ItineraryDay, ItineraryStop, TravelRoute } from '../types/itinerary';
import { edges, withoutTravelDuration } from './branchRoutes';

// Presentation state for a just-completed, user-initiated Maps request only.
// Transient until explicitly committed through the authorized JSON route integration.
export interface LiveRoutePreview { route: TravelRoute; mode: string; departureTime?: string; receivedAt: number; }
export interface DirectionLink { href: string; label: string; shortLabel?: string }
type Point = { id: string; title: string; query: string; placeId?: string };
const PREVIEW_LIFETIME = 10 * 60_000;
const entries = new Map<string, LiveRoutePreview>();
const listeners = new Set<() => void>();
let revision = 0, generation = 0;
let expiryTimer: ReturnType<typeof setTimeout> | undefined;
const emit = () => { revision++; listeners.forEach(fn => fn()); };
export function subscribeLiveRoutes(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn); }; }
export const liveRouteRevision = () => revision;
export const liveRouteGeneration = () => generation;
function prune() {
 const now = Date.now(); let changed = false;
 for (const [k,v] of entries) if (now - v.receivedAt >= PREVIEW_LIFETIME) { entries.delete(k); changed = true; }
 if (changed) emit();
}
function armExpiry() {
 if (expiryTimer !== undefined) clearTimeout(expiryTimer);
 expiryTimer = undefined;
 if (typeof window === 'undefined' || !entries.size) return;
 const oldest = Math.min(...Array.from(entries.values(), v=>v.receivedAt));
 expiryTimer = setTimeout(() => { prune(); armExpiry(); }, Math.max(1, oldest + PREVIEW_LIFETIME - Date.now()));
}
export function clearLiveRoutes() { generation++; entries.clear(); armExpiry(); emit(); }
const validId = (id?: string) => id && /^[\w-]{1,512}$/.test(id) ? id : undefined;
const usableQuery = (s: string) => !!s.trim() && !/^(?:新景點|新備選景點|新餐廳|餐廳選擇|時間待定|TBD|台灣|臺灣|Taiwan)$/i.test(s.trim());
function stopPoint(s: ItineraryStop, override?: string): Point | undefined {
 const placeId=validId(override ?? s.localPlaceId);
 const query=([s.mapQuery,s.locationName].find(q=>q&&usableQuery(q)) || (placeId?s.title:'')).trim();
 if (!usableQuery(query) && !placeId) return undefined;
 return {id:s.id,title:s.title,query:usableQuery(query)?query:s.title || placeId!,placeId};
}
function foodPoint(s: ItineraryStop, o: FoodOption): Point | undefined {
 return stopPoint({...s,title:o.name,locationName:o.name,mapQuery:o.mapQuery,localPlaceId:o.localPlaceId,localQuery:o.localQuery});
}
function resolve(s: ItineraryStop, option?: FoodOption): Point | undefined {
 if (option) return foodPoint(s,option);
 if (!s.foodOptions?.length) return stopPoint(s);
 const o=s.foodOptions.find(x=>x.id===s.selectedFoodOptionId);
 return o?foodPoint(s,o):undefined;
}
const pointKey=(p:Point)=>[p.id,p.placeId?'id:'+p.placeId:'q:'+p.query.trim()];
const pairKey=(date:string,a:Point,b:Point)=>JSON.stringify([date,pointKey(a),pointKey(b)]);
function groupMode(list:string[]): string|undefined {
 if(list.some(m=>['mrt','bus','train','hsr','ferry'].includes(m)))return 'transit';
 if(list.some(m=>['car','taxi','charter'].includes(m)))return 'driving';
 if(list.length&&list.every(m=>m==='walking'))return 'walking';
 return undefined;
}
export function rememberLiveRoute(date:string,a:ItineraryStop,b:ItineraryStop,mode:string,r:TravelRoute,departureTime?:string,overrideId?:string,targetId?:string,requestGeneration=generation) {
 if(requestGeneration!==generation||r.durationMinutes==null||!Number.isFinite(r.durationMinutes)||r.durationMinutes<0||r.fromEventId!==a.id||r.toEventId!==b.id)return;
 // calculateLeg receives resolved restaurant endpoints; never resolve them again here.
 const from=stopPoint(a,a.id===targetId?overrideId:undefined),to=stopPoint(b,b.id===targetId?overrideId:undefined);
 if(!from||!to)return;
 const k=pairKey(date,from,to);entries.delete(k);entries.set(k,{route:{...r,transportModes:r.transportModes?[...r.transportModes]:undefined},mode,departureTime,receivedAt:Date.now()});
 // Bound transient presentation memory and expire even when no components rerender.
 while(entries.size>100)entries.delete(entries.keys().next().value!);
 armExpiry();emit();
}
function currentPreview(date:string,a:Point,b:Point,modeKeys:string[]):LiveRoutePreview|undefined {
 const v=entries.get(pairKey(date,a,b));
 if(!v||Date.now()-v.receivedAt>=PREVIEW_LIFETIME)return undefined;
 const desired=groupMode(modeKeys),actual=groupMode([v.mode]);
 if((desired&&desired!==actual)||modeKeys.includes('flight'))return undefined;
 return v;
}
export function directionUrl(a:Point,b:Point,modeKeys:string[]):string|undefined {
 if(!a.query||!b.query)return undefined;
 const p=new URLSearchParams({api:'1',origin:a.query,destination:b.query});
 if(a.placeId)p.set('origin_place_id',a.placeId);
 if(b.placeId)p.set('destination_place_id',b.placeId);
 const mode=groupMode(modeKeys);if(mode)p.set('travelmode',mode);
 return 'https://www.google.com/maps/dir/?'+p.toString();
}
export function routeDisplay(day:ItineraryDay,a:ItineraryStop,b:ItineraryStop,option?:{stopId:string;value:FoodOption}) {
 // An alternative must be explicit. Never route to an unselected parent restaurant.
 const foodScoped=!!(a.foodOptions?.length||b.foodOptions?.length||option);
 if(!edges(day).some(e=>e.fromEventId===a.id&&e.toEventId===b.id))return {link:undefined,live:undefined,modeKeys:[] as string[],saved:undefined,foodScoped};
 const oa=option?.stopId===a.id?option.value:a.foodOptions?.find(o=>o.id===a.selectedFoodOptionId);
 const ob=option?.stopId===b.id?option.value:b.foodOptions?.find(o=>o.id===b.selectedFoodOptionId);
 const from=resolve(a,oa),to=resolve(b,ob);
 // Each restaurant option owns its own routes. Adjacent food-option groups remain unsupported.
 const saved=a.foodOptions?.length&&b.foodOptions?.length?undefined:oa?oa.routes.find(r=>r.fromEventId===a.id&&r.toEventId===b.id):ob?ob.routes.find(r=>r.fromEventId===a.id&&r.toEventId===b.id):a.foodOptions?.length||b.foodOptions?.length?undefined:day.travelRoutes?.find(r=>r.fromEventId===a.id&&r.toEventId===b.id);
 const pending=day.pendingRouteModes?.[JSON.stringify([a.id,b.id])];
 const planned=saved?.transportModes?.length?saved.transportModes:saved?.transportMode?[saved.transportMode]:pending?[pending]:!foodScoped&&/^(?:步行|walking)(?:[。！.!\s]*)$/i.test(a.transitToNext?.trim()??'')?['walking']:[];
 const candidate=from&&to?currentPreview(day.date,from,to,planned):undefined;
 const suffix='（Google Maps 路線估算；實際班次及時間可能不同）';
 const normalizedNote=(r:TravelRoute)=>{const n=(r.notes??'').trim();return n.endsWith(suffix)?n:n.slice(0,500-suffix.length)+suffix;};
 const alreadyCommitted=!!candidate&&!!saved&&saved.durationMinutes===Math.round(candidate.route.durationMinutes!)&&JSON.stringify(saved.transportModes??[saved.transportMode])===JSON.stringify(candidate.route.transportModes??[candidate.route.transportMode])&&saved.notes===normalizedNote(candidate.route);
 const live=alreadyCommitted?undefined:candidate;
 const modeKeys=saved?.durationMinutes!=null&&planned.length?planned:live?.route.transportModes?.length?live.route.transportModes:planned.length?planned:(live?[live.mode]:[]);
 const href=from&&to?directionUrl(from,to,modeKeys):undefined;
 const link=href&&from&&to?{href,label:`${from.title} → ${to.title}`} : undefined;
 return {link,live,modeKeys,saved,foodScoped};
}
export function liveRouteText(preview:LiveRoutePreview,showDuration:boolean) {
 const r=preview.route;
 // Timeline hides explicit journey durations; the Day Route and restaurant detail do not.
 const text=briefLiveRoute(r.notes??'');
 return {label:'Google Maps 即時預覽'+(showDuration&&r.durationMinutes!=null?` · 約 ${r.durationMinutes} 分鐘`:''),text};
}

/** Keep transit facts and explicit entrance/exit references, never synthesize directions. */
export function briefLiveRoute(notes:string):string {
 const parts=withoutTravelDuration(notes.replace(/（依原定出發時間估算，待確認）|（以本日12:00代表時段估算，實際班次待確認）/g,'')).split(/[；;\n]/).map(s=>s.trim()).filter(Boolean);
 const useful=parts.filter(s=>!/^步行(?:\s*[·・:]|$)/.test(s)||/(?:入口|出口|進站|出站)/.test(s)).map(s=>s.replace(/^步行\s*[·・:]\s*/,''));
 const unique=[...new Set(useful)];
 const transit=unique.filter(s=>/→|(?:搭乘|轉乘)|入口|出口/.test(s));
 const result=(transit.length?transit:unique.filter(s=>!/^(?:向|往|沿|在|靠|繼續|直行|左轉|右轉)/.test(s)).slice(0,2)).join('；');
 return result.length>240?result.slice(0,237)+'…':result;
}
