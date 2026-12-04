import type {ItineraryData} from '../types/itinerary';
import {checkedTrip557, sameTrip557} from './integrity557';
import {emptyMedia558, parseMedia558, hasMedia558, type MediaDraft558} from './mediaDraft558';

export type History558={past:ItineraryData[];future:ItineraryData[]};
export type Draft558={expectedUpdatedAt:string;itinerary:ItineraryData;history?:History558;media?:MediaDraft558;cleanAtSave?:boolean};
export type JournalStore558=Pick<Storage,'getItem'|'setItem'|'removeItem'>;
// One synchronous atomic Web Storage write per accepted itinerary edit. History is
// bounded independently of the current itinerary; never truncate the current trip.
const HISTORY_LIMIT=30;
const HISTORY_CHARS=700_000;
export function historyAfter558(current:ItineraryData,next:ItineraryData,history:History558):History558{
 if(JSON.stringify(current)===JSON.stringify(next))return history;
 return {past:[...history.past,current].slice(-HISTORY_LIMIT),future:[]};
}
export function boundedHistory558(history:History558):History558{
 const past=history.past.slice(-HISTORY_LIMIT),future=history.future.slice(-HISTORY_LIMIT);
 // Account for the serialised characters, not media bytes. Do not copy or store
 // gallery binaries in this journal. Retain the nearest undo and redo first.
 let size=0;const p:ItineraryData[]=[],f:ItineraryData[]=[];
 while(past.length||future.length){
  for(const [source,target] of [[past,p],[future,f]] as [ItineraryData[],ItineraryData[]][]){
   const entry=source.pop();if(!entry)continue;
   const length=JSON.stringify(entry).length;
   if(size+length<=HISTORY_CHARS){target.unshift(entry);size+=length;}
   else source.length=0;
  }
 }
 return {past:p,future:f};
}
export function writeJournal558(store:JournalStore558,key:string,version:string,trip:ItineraryData,history:History558,expectedRaw?:string|null,media:MediaDraft558=emptyMedia558(),cleanAtSave=false){
 checkedTrip557(trip);media=parseMedia558(media);
 const previous=store.getItem(key);
 if(expectedRaw!==undefined&&previous!==expectedRaw)throw Error('另一視窗已修改本機草稿；請先備份並重新開啟。');
 let retained=boundedHistory558(history);
 let text=JSON.stringify({expectedUpdatedAt:version,itinerary:trip,history:retained,media,cleanAtSave:cleanAtSave&&!hasMedia558(media)});
 // Quota can vary by browser. Retry without old history, never without trip.
 try{store.setItem(key,text);}catch(e){
  if(!retained.past.length&&!retained.future.length)throw e;
  retained={past:[],future:[]};text=JSON.stringify({expectedUpdatedAt:version,itinerary:trip,history:retained,media,cleanAtSave:cleanAtSave&&!hasMedia558(media)});store.setItem(key,text);
 }
 if(store.getItem(key)!==text){
  // Do not overwrite an unrelated concurrent change. A failed read-back is not success.
  throw Error('本機儲存回讀未確認；請備份並重新開啟，未套用新修改。');
 }
 return {raw:text,history:retained,media,cleanAtSave:cleanAtSave&&!hasMedia558(media)};
}
export function restoreHistory558(raw:Draft558):History558{
 if(!raw.history||!Array.isArray(raw.history.past)||!Array.isArray(raw.history.future))return {past:[],future:[]};
 const restore=(items:unknown[])=>items.slice(-HISTORY_LIMIT).map(checkedTrip557);
 // If history is damaged do not silently use partial or unrelated snapshots.
 return boundedHistory558({past:restore(raw.history.past),future:restore(raw.history.future)});
}
export function verifyDraft558(store:JournalStore558,key:string,version:string,trip:ItineraryData,expectedRaw?:string|null){
 const text=store.getItem(key);
 if(expectedRaw!==undefined&&text!==expectedRaw)throw Error('本機草稿已被另一視窗修改；請先備份，未發佈。');
 if(!text)throw Error('找不到已儲存草稿；未發佈。');
 const raw=JSON.parse(text) as Draft558;
 if(raw.expectedUpdatedAt!==version||!sameTrip557(raw.itinerary,trip))throw Error('本機已儲存草稿與目前行程不一致；未發佈。');
 return checkedTrip557(raw.itinerary);
}
export function nextHistory558(current:ItineraryData,target:ItineraryData,history:History558,action:'undo'|'redo'|'restore'|'recover'):History558{
 if(action==='undo')return {past:history.past.slice(0,-1),future:[...history.future,current].slice(-HISTORY_LIMIT)};
 if(action==='redo')return {past:[...history.past,current].slice(-HISTORY_LIMIT),future:history.future.slice(0,-1)};
 return historyAfter558(current,target,history);
}
