// Unpublished media bytes are kept separately from the lightweight itinerary.
// Immutable staged records become visible only after their journal reference is saved.
import type {MemoryPhoto} from '../components/MemoryGallery';
export type MediaDraft558={galleryRefs:Record<string,string[]>;memoryRefs:Record<string,{id:string;caption:string}[]>;galleries:Record<string,string>;memories:Record<string,string>};
export const emptyMedia558=():MediaDraft558=>({galleryRefs:{},memoryRefs:{},galleries:{},memories:{}});
export const hasMedia558=(m:MediaDraft558)=>Object.values(m).some(x=>Object.keys(x).length>0);
export const stageKeys558=(m:MediaDraft558)=>new Set([...Object.values(m.galleries),...Object.values(m.memories)]);
const validStage=(x:unknown):x is string=>typeof x==='string'&&/^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(x);
const validDrive=(x:unknown):x is string=>typeof x==='string'&&/^[\w-]{10,120}$/.test(x);
export function parseMedia558(raw:unknown):MediaDraft558{
 if(raw===undefined)return emptyMedia558();
 if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('本機媒體草稿格式不正確');
 const r=raw as Record<string,unknown>, out=emptyMedia558();
 for(const k of ['galleryRefs','memoryRefs','galleries','memories'] as const){
  const v=r[k];if(!v||typeof v!=='object'||Array.isArray(v)||Object.keys(v).length>300)throw Error('本機媒體草稿索引不正確');
  for(const [id,x] of Object.entries(v)){if(!id||id.length>150||['__proto__','constructor','prototype'].includes(id))throw Error('媒體活動 ID 不正確');
   if(k==='galleries'||k==='memories'){if(!validStage(x))throw Error('媒體草稿檔案索引不正確');out[k][id]=x;}
   else if(k==='galleryRefs'){if(!Array.isArray(x)||x.length>8||!x.every(validDrive))throw Error('照片參照不正確');out.galleryRefs[id]=[...x];}
   else{if(!Array.isArray(x)||x.length>12||x.some(v=>!v||!validDrive(v.id)||typeof v.caption!=='string'||v.caption.length>240))throw Error('回憶參照不正確');out.memoryRefs[id]=x.map(v=>({id:v.id,caption:v.caption}));}
  }
 }
 return out;
}
type Stage558={kind:'gallery';items:string[]}|{kind:'memory';items:MemoryPhoto[]};
const DB='waybook_unpublished_media_v558', STORE='staged';
function open558():Promise<IDBDatabase>{return new Promise((resolve,reject)=>{const req=indexedDB.open(DB,1);req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains(STORE))req.result.createObjectStore(STORE);};req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error??Error('無法開啟本機照片草稿'));req.onblocked=()=>reject(Error('本機照片草稿被其他視窗鎖定'));});}
async function operation558<T>(mode:IDBTransactionMode,run:(store:IDBObjectStore)=>IDBRequest<T>):Promise<T>{
 const db=await open558();try{return await new Promise((resolve,reject)=>{const tx=db.transaction(STORE,mode);const req=run(tx.objectStore(STORE));tx.oncomplete=()=>resolve(req.result);tx.onerror=()=>reject(tx.error??Error('本機照片草稿儲存失敗'));tx.onabort=()=>reject(tx.error??Error('本機照片草稿交易中止'));});}finally{db.close();}
}
export async function readStage558(id:string):Promise<Stage558>{
 if(!validStage(id))throw Error('媒體草稿索引不正確');const data=await operation558('readonly',s=>s.get(id)) as Stage558|undefined;
 if(!data||!Array.isArray(data.items)||!['gallery','memory'].includes(data.kind))throw Error('找不到已儲存的媒體草稿，請保留備份');
 return data;
}
export async function deleteStage558(id:string){if(validStage(id))await operation558('readwrite',s=>s.delete(id));}
export async function stageMedia558(value:Stage558):Promise<string>{
 const id=crypto.randomUUID();await operation558('readwrite',s=>s.put(value,id));
 try{const actual=await readStage558(id);if(JSON.stringify(actual)!==JSON.stringify(value))throw Error('本機照片回讀未確認');return id;}
 catch(e){await deleteStage558(id).catch(()=>{});throw e;}
}
export async function restoreMedia558(media:MediaDraft558,read=readStage558){
 const galleries:Record<string,string[]>={},memories:Record<string,MemoryPhoto[]>={};
 const cache=new Map<string,Promise<Stage558>>();const get=(k:string)=>{if(!cache.has(k))cache.set(k,read(k));return cache.get(k)!;};
 await Promise.all([...Object.entries(media.galleries).map(async([id,k])=>{const r=await get(k);if(r.kind!=='gallery')throw Error('照片草稿類型不符');galleries[id]=r.items;}),...Object.entries(media.memories).map(async([id,k])=>{const r=await get(k);if(r.kind!=='memory')throw Error('回憶草稿類型不符');memories[id]=r.items;})]);
 return {galleries,memories};
}
