import { rememberLiveRoute, liveRouteGeneration } from './liveRouteDisplay552';
import type {TravelRoute,ItineraryStop,ItineraryDay,FoodOption} from '../types/itinerary';
import {edges,modes} from './branchRoutes';
import {plannedTime, startTime, stay, formatTime} from './durationSchedule';
export type Place={id:string;displayName:{text:string};formattedAddress:string;location:{latitude:number;longitude:number}};
export type Mode='walking'|'mrt'|'car'|'taxi'|'charter';
import {mapsRequest as request} from './mapsCloudTest';
export async function searchPlaces(query:string):Promise<Place[]>{const r=await request('search',{query});return r.places??[];}
function point(s:ItineraryStop,place?:Place){return place?{placeId:place.id}:s.localPlaceId?{placeId:s.localPlaceId}:{address:s.mapQuery||s.locationName||s.title};}
export async function calculateLeg(a:ItineraryStop,b:ItineraryStop,mode:Mode,date:string,place?:Place,targetId?:string,mrtOnly=false):Promise<TravelRoute>{
 const requestGeneration=liveRouteGeneration();
 const travelMode=mode==='walking'?'WALK':mode==='mrt'?'TRANSIT':'DRIVE';
 const getEnd=(t:string)=>t.match(/(?:[-–—~～至]\s*)(\d{1,2}:\d{2})\s*$/)?.[1];
 const departureStart=startTime(a.time);const confirmedEnd=getEnd(a.time)??(a.schedule?.departure&&departureStart!==null?formatTime(departureStart):undefined);
 const planned=plannedTime(a),plannedEnd=getEnd(planned),begin=departureStart??startTime(planned),durationHint=stay(a);
 const inferredEnd=begin!==null&&durationHint!==null&&begin+durationHint<1440?formatTime(begin+durationHint):undefined;
 const end=confirmedEnd??plannedEnd??inferredEnd??(travelMode==='TRANSIT'?'12:00':undefined);
 const estimateKind=travelMode==='TRANSIT'&&!confirmedEnd?(plannedEnd||inferredEnd?'planned':'representative'):undefined;
 const departureTime=end?new Date(`${date}T${end.padStart(5,'0')}:00+08:00`).toISOString():undefined;
 // A representative departure is a planning estimate, not a confirmed schedule anchor.
 const res=await request('route',{origin:point(a,a.id===targetId?place:undefined),destination:point(b,b.id===targetId?place:undefined),mode:travelMode,departureTime,...(mrtOnly?{mrtOnly:true}:{})});
 const route=res.routes?.[0];const duration=Number.parseFloat(route?.duration);if(!Number.isFinite(duration)||duration<0)throw Error('Google Maps 未提供有效路線');
 const list:string[]=[];const notes:string[]=[];
 for(const leg of route.legs??[])for(const step of leg.steps??[]){let m:string=mode;if(travelMode==='TRANSIT'){
 if(step.travelMode==='WALK'){m='walking';const n=step.navigationInstruction?.instructions;notes.push(['步行',n].filter(Boolean).join(' · '));}else if(step.travelMode==='TRANSIT'){const t=step.transitDetails;const type=t?.transitLine?.vehicle?.type; m=['SUBWAY','METRO_RAIL','LIGHT_RAIL'].includes(type)?'mrt':['BUS','INTERCITY_BUS','TROLLEYBUS'].includes(type)?'bus':type==='HIGH_SPEED_TRAIN'?'hsr':type==='FERRY'?'ferry':['RAIL','HEAVY_RAIL','COMMUTER_TRAIN','LONG_DISTANCE_TRAIN'].includes(type)?'train':''; if(!m)throw Error('交通工具類型未確認');const raw=t?.transitLine?.nameShort||t?.transitLine?.name;const line=({'Tamsui-Xinyi Line':'淡水信義線','Bannan Line':'板南線','Songshan-Xindian Line':'松山新店線','Zhonghe-Xinlu Line':'中和新蘆線','Wenhu Line':'文湖線','Circular Line':'環狀線'} as Record<string,string>)[raw]||raw;const n=[line,t?.stopDetails?.departureStop?.name,t?.stopDetails?.arrivalStop?.name].filter(Boolean);if(n.length)notes.push(n.join(' → ')+[t?.headsign?'往 '+t.headsign:'',Number.isInteger(t?.stopCount)?t.stopCount+' 站':''].filter(Boolean).map(v=>' · '+v).join(''));}else continue;
 }if(list.at(-1)!==m)list.push(m);}
 if(mrtOnly&&!list.includes('mrt'))throw Error('Google Maps 未提供含捷運的路線；原有交通不變，請改選其他方式');
 if(!list.length){if(travelMode==='TRANSIT')throw Error('Google Maps 未提供交通方式明細');list.push(mode);}
 const result:TravelRoute={fromEventId:a.id,toEventId:b.id,durationMinutes:Math.ceil(duration/60),transportModes:list,transportMode:list.length>1?'mixed':list[0],notes:(notes.join('；')||list.map(m=>modes[m]).join(' ＋ '))+(estimateKind==='representative'?'（以本日12:00代表時段估算，實際班次待確認）':estimateKind==='planned'?'（依原定出發時間估算，待確認）':'')};
 rememberLiveRoute(date,a,b,mode,result,departureTime,place?.id,targetId,requestGeneration);
 return result;
}
export async function affectedRoutes(day:ItineraryDay,stop:ItineraryStop,place:Place,inMode:Mode,outMode:Mode){const result:TravelRoute[]=[];for(const e of edges(day).filter(e=>e.fromEventId===stop.id||e.toEventId===stop.id)){const a=day.stops.find(s=>s.id===e.fromEventId)!,b=day.stops.find(s=>s.id===e.toEventId)!;if((a.id!==stop.id&&a.foodOptions?.length)||(b.id!==stop.id&&b.foodOptions?.length))throw Error('相鄰餐廳選項需先確定地點');result.push(await calculateLeg(a,b,b.id===stop.id?inMode:outMode,day.date,place,stop.id));}return result;}
export function applyLocation(day:ItineraryDay,stop:ItineraryStop,place:Place,routes:TravelRoute[]):ItineraryDay{const ids=new Set(routes.map(r=>JSON.stringify([r.fromEventId,r.toEventId])));return {...day,stops:day.stops.map(s=>{let n=s.id===stop.id?{...s,locationName:place.displayName.text,mapQuery:place.formattedAddress,localPlaceId:place.id,localQuery:stop.localQuery||stop.mapQuery||stop.title}:s;const out=routes.filter(r=>r.fromEventId===s.id),inc=routes.filter(r=>r.toEventId===s.id);if(out.length)n={...n,transitToNext:out.length===1?out[0].notes??'':''};if(inc.length)n={...n,schedule:{...n.schedule,travelFromPreviousMinutes:inc.length===1?inc[0].durationMinutes??undefined:undefined}};return n;}),travelRoutes:[...(day.travelRoutes??[]).filter(r=>!ids.has(JSON.stringify([r.fromEventId,r.toEventId]))),...routes]};}
export function makeOption(place:Place,routes:TravelRoute[]):FoodOption{return {id:crypto.randomUUID(),name:place.displayName.text,branch:place.formattedAddress,mapQuery:place.formattedAddress,localPlaceId:place.id,routes};}
