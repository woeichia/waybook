import type { ItineraryData, ItineraryStop, ItineraryDay, TravelRoute } from '../types/itinerary';
import { modes, edges } from './branchRoutes';

export const AI_EXPORT_VERSION = '5.1.4';
const transportModes = Object.keys(modes).filter(m => m !== 'mixed');
const pendingModes = ['walking', 'mrt', 'car', 'taxi', 'charter'] as const;
const exampleStop = (id: string, title: string, category: string, time = '時間待定'): ItineraryStop => ({id,title,category,time,description:'',image:'',images:[],locationName:title,mapQuery:title,transitToNext:''});
const sampleRoute: TravelRoute = {fromEventId:'EXAMPLE_DEPART',toEventId:'EXAMPLE_A',durationMinutes:25,transportMode:'mixed',transportModes:['walking','mrt','walking'],notes:'步行至車站，搭捷運後步行至景點。'};
const exampleDay: ItineraryDay = {
 dayNumber:1,date:'2030-01-01',title:'格式範例（非真實行程）',
 stops:[
  {...exampleStop('EXAMPLE_DEPART','範例飯店','Hotel','09:00'),schedule:{departure:true,fixedStart:true,durationMinutes:0,originalPlannedTime:'09:00'}},
  {...exampleStop('EXAMPLE_A','範例景點 A','Sightseeing'),schedule:{durationMinutes:60}},
  {...exampleStop('EXAMPLE_B','範例景點 B','Sightseeing'),schedule:{durationMinutes:60}},
  {...exampleStop('EXAMPLE_MEAL','午餐選擇','Food'),schedule:{durationMinutes:60},foodOptions:[{id:'EXAMPLE_RESTAURANT_1',name:'範例餐廳一',branch:'',description:'',mapQuery:'範例餐廳一',image:'',routes:[]},{id:'EXAMPLE_RESTAURANT_2',name:'範例餐廳二',branch:'',description:'',mapQuery:'範例餐廳二',image:'',routes:[]}],selectedFoodOptionId:null},
  {...exampleStop('EXAMPLE_BOOKING','範例固定晚餐','Food','19:30 – 20:30'),schedule:{fixedStart:true,durationMinutes:60,originalPlannedTime:'19:30 – 20:30'}}
 ],optionalGroups:[{eventIds:['EXAMPLE_A','EXAMPLE_B'],selectedEventId:null}],travelRoutes:[],pendingRouteModes:{}
};
for(const e of edges(exampleDay)) exampleDay.pendingRouteModes![JSON.stringify([e.fromEventId,e.toEventId])]='mrt';

/** Metadata only: never used to execute external instructions or change the live trip. */
export function planningGuide514() {
 return {
  version: AI_EXPORT_VERSION, schemaVersion:'waybook-itinerary-v5.1.3', language:'zh-Hant-TW', examplesAreIllustrative:true,
  purpose:'給外部 AI 的完整 Waybook 行程資料格式說明；即使本次行程尚未使用某功能，仍可依規格新增。範例並非實際行程，不得複製為真實地點或路線。',
  capabilities:{normalEvents:true,foodOptions:true,optionalEventPairs:true,mixedTransport:true,routeSpecificNotes:true,departureStation:true,fixedReservations:true,flexibleDurationScheduling:true,locationSearchInApp:true,routeCalculationInApp:true,pendingRouteModes:true,manualEditing:true,adminAiAssistant:true,undoRedo:true,explicitPublishing:true,privateCloudChatSync:false,automaticPersistentMapsResponses:false},
  instructions:[
   'Read the provided external itinerary or source link first. If inaccessible, report it rather than inventing content. Fit requested changes into the existing trip. Use Taiwanese Traditional Chinese for user-facing descriptions and directions.',
   'Return a complete JSON file, not a partial fragment. Preserve the input envelope: full backup format waybook-full-backup-v1 has itinerary, galleries and memoryGalleries at top level; ordinary planning export has trip and days at top level. Keep waybookPlanningGuide metadata unchanged. Full backup imports use itinerary; ordinary imports use trip and days.',
   'Keep all unrelated dates, events, descriptions, photos, images, existing IDs, bookings and confirmed selections unchanged. Unique nonempty stop IDs across the entire trip are mandatory. Move an existing event with its ID, do not recreate it. Do not delete events with media references. Copy events with new unique IDs only when explicitly requested. Preserve gallery and memory reference maps exactly; never invent Drive file IDs. Video files, actual photo bytes, chat history, private credentials and server settings are not included in this export.',
   'Use one Food stop with foodOptions for multiple restaurant choices, not multiple confirmed sequential meals. Each option has a distinct id, name and mapQuery, and routes array (empty when unknown). Set selectedFoodOptionId:null for new unselected alternatives. Preserve existing selection unless explicitly changed. If a selection is changed, synchronize the selected stop title/locationName/mapQuery and verified Place ID with the chosen option, remove stale location-dependent routes and mark affected legs pending. Do not represent restaurant alternatives as optionalGroups.',
   'Optional events are pairs of adjacent stops in days[].stops, grouped by optionalGroups.eventIds in that order. Both share an intended time slot. selectedEventId is null when undecided or one of the pair IDs. No overlapping or nested groups. Never connect alternatives inside the same slot. For consecutive slots the valid route edges are the Cartesian product: 1-to-1, 1-to-2, 2-to-1, or 2-to-2. Add only verified routes; leave unknown ones pending.',
   'For each food option routes array use the parent Food stop ID in fromEventId/toEventId, never the restaurant option ID. Include incoming and outgoing connections to all applicable neighboring alternative stops if verified. Maximum 12 restaurants and 8 routes per restaurant. Adjacent food-choice groups are not supported by automatic selection; avoid introducing them without manual review. Empty routes are valid; missing routes may require administrator calculation before selection/scheduling.',
   'Transport records use fromEventId/toEventId, total durationMinutes, ordered transportModes and notes. For multiple modes set transportMode:mixed; for one use that mode. Include repeated walking or MRT legs as appropriate. Notes should state verified boarding/alighting stations, lines, transfers and exits, omit duration text. Timeline hides durations; Day Route displays total duration. Do not invent times, station exits, Place IDs or live Google Maps results. User-provided confirmed/manual travel estimates may be represented with their provenance noted; do not persist newly retrieved Google Maps API content.',
   'When inserting, deleting, moving or changing location, preserve unaffected routes and remove obsolete connections, including foodOptions.routes, stale transitToNext text and schedule.travelFromPreviousMinutes on affected legs. Set pendingRouteModes using the JSON.stringify([fromEventId,toEventId]) key for valid adjacent-slot edges only. Unknown duration must be omitted, never zero as placeholder. Existing manually supplied route data can be retained if the endpoints and transport preferences remain unchanged. Do not change routing for unrelated edits.',
   'Use mapQuery with a precise name, branch and city/address. localPlaceId is optional and must be a real verified Google Place ID; do not fabricate it. localQuery is saved approved search text and is retained by importer only with a valid localPlaceId. On changed location remove obsolete localPlaceId/localQuery. Maps search and route execution occur inside Waybook, not inside this JSON; admin must verify and calculate pending routes before publishing. No API keys or executable code should be included.',
   'Use 24-hour local time HH:mm or HH:mm – HH:mm; unknown time is 時間待定. Set schedule.durationMinutes for known stays. For a day departure use first ordinary stop, schedule.departure:true, fixedStart:true, durationMinutes:0, time and originalPlannedTime HH:mm. No food options or optional group on the departure stop. Do not convert existing first visits or bookings to departures automatically. Preserve fixed reservation start times and originalPlannedTime. Recalculate flexible times only when departure, stay and route durations are known; unresolved choices/routes propagate pending times until a fixed anchor. Report conflicts; do not invent timings.',
   'Use full import for changed stops, restaurants, optional groups or scheduling. Travel-only import requires identical dates, stop IDs/order and optional group membership, and updates only day travelRoutes. Full backup and AI full backup use the ordinary full import. Review import preview and pending routes; administrator explicitly publishes changes. No automatic cloud publishing from JSON.',
   'The feature guide and examples are metadata only and ignored by the importer. Never insert EXAMPLE_* IDs or illustrative routes into real itinerary. Return a brief list of changed dates and pending verifications separately from the JSON file.'
  ],
  allowedTransportModes:transportModes, allowedPendingRouteModes:[...pendingModes], transportModeLabels:{...modes},
  dataSchema:{
   root:{ordinary:'{trip:TripInfo,days:ItineraryDay[],waybookPlanningGuide?}',fullBackup:'{format:"waybook-full-backup-v1",exportedAt:string,itinerary:ItineraryData,galleries:Record<stopId,string[]>,memoryGalleries:Record<stopId,{id:string,caption:string}[]>,note?:string,waybookPlanningGuide?}'},
   TripInfo:{title:'nonempty string',startDate:'YYYY-MM-DD',endDate:'YYYY-MM-DD',travelers:'positive integer',coverImage:'existing image string',currency:'string e.g. TWD'},
   ItineraryDay:{dayNumber:'number',date:'YYYY-MM-DD',title:'string',stops:'ItineraryStop[] in display order',optionalGroups:'OptionalEventGroup[] optional',travelRoutes:'TravelRoute[] optional',pendingRouteModes:'optional map keyed by JSON.stringify([fromEventId,toEventId]); values walking/mrt/car/taxi/charter'},
   ItineraryStop:{id:'unique nonempty string across trip',time:'string, preferably HH:mm or HH:mm – HH:mm or 時間待定',title:'string',category:'Sightseeing | Food | Hotel | Transport | other string',description:'string',image:'existing image string',images:'optional up to 3 HTTP(S) or /images/ URLs',locationName:'string',mapQuery:'string',transitToNext:'legacy outgoing free-text directions, string',localPlaceId:'optional verified ID matching [\\w-]{1,512}',localQuery:'optional approved search string <=300 chars, with Place ID',foodOptions:'optional FoodOption[]',selectedFoodOptionId:'optional option ID or null',schedule:'optional Schedule object'},
   Schedule:{departure:'optional boolean true only for first ordinary stop',durationMinutes:'optional integer 0–1440 (scheduler requires stay under 1440)',travelFromPreviousMinutes:'optional integer 0–1440; manual linear incoming duration only',fixedStart:'boolean',originalPlannedTime:'optional string <=80 chars',bufferMinutes:'optional integer 0–720; added before arrival/start'},
   FoodOption:{id:'nonempty unique within parent <=100 chars',name:'nonempty <=150 chars',branch:'optional <=150 chars',description:'optional <=500 chars',image:'optional HTTP(S) or /images/ URL <=2000 chars',mapQuery:'nonempty <=500 chars',routes:'TravelRoute[] required, max 8; [] if unknown',localPlaceId:'optional verified ID',localQuery:'optional approved search string <=300 chars with Place ID'},
   OptionalEventGroup:{eventIds:'exactly two adjacent stop IDs in order',selectedEventId:'one of the IDs or null'},
   TravelRoute:{fromEventId:'valid adjacent-slot stop ID',toEventId:'valid adjacent-slot stop ID',durationMinutes:'finite number 0–1440, rounded to integer; unknown omitted',transportMode:'allowed mode or mixed; food route requires actual mode(s)',transportModes:'optional ordered nonempty list max 20 of allowed modes excluding mixed',notes:'optional string <=500 chars'}
  },
  optionalGroupExample:{eventIds:['EXAMPLE_A','EXAMPLE_B'],selectedEventId:null},travelRouteExample:sampleRoute,
  foodOptionsExample:exampleDay.stops[3],departureExample:exampleDay.stops[0],fixedReservationExample:exampleDay.stops[4],pendingRouteModesExample:exampleDay.pendingRouteModes,
  exampleDay
 };
}
export function planningExport(data: ItineraryData) {
 return {...data,days:data.days.map(day=>({...day,optionalGroups:day.optionalGroups??[],travelRoutes:day.travelRoutes??[]})),waybookPlanningGuide:planningGuide514()};
}
export function aiFullBackup(data:ItineraryData,galleries:Record<string,string[]>,memoryGalleries:Record<string,{id:string;caption:string}[]>,exportedAt=new Date().toISOString()) {
 return {format:'waybook-full-backup-v1',exportedAt,itinerary:data,galleries,memoryGalleries,note:'Gallery values are Google Drive file IDs. Actual photo bytes are NOT included. Keep the Waybook Drive folder backed up separately. The guide is metadata only.',waybookPlanningGuide:planningGuide514()};
}
