import { normalizedCalculated559 } from '../utils/routeCommit559';
import { startMapsActivity } from '../utils/mapsActivity555';
import { routeDisplay, subscribeLiveRoutes, liveRouteRevision } from '../utils/liveRouteDisplay552';
import { RouteLink552, LiveRoute552 } from './RouteLink552';
import React,{useEffect,useRef,useState,useSyncExternalStore} from 'react';
import type {ItineraryDay,ItineraryStop,FoodOption,TravelRoute} from '../types/itinerary';
import {edges,modes} from '../utils/branchRoutes';
import {parseFoodOptions,verifyFoodPlace5151} from '../utils/foodOptions';
import {searchPlaces,calculateLeg,type Place,type Mode} from '../utils/mapsLocalPreview';
import {optionRouteMode} from '../utils/branchRouteRefresh';
import {buildStopMapsUrl} from '../utils/itinerary';
import {scheduleDay} from '../utils/durationSchedule';
const key=(r:{fromEventId:string;toEventId:string})=>JSON.stringify([r.fromEventId,r.toEventId]);
const field='block w-full rounded-lg border border-black/10 bg-white p-2 text-sm';
const btn='rounded-lg bg-[#E8ECFA] px-3 py-2 text-xs text-[#1F3FB0] disabled:opacity-40';
const transport=Object.keys(modes).filter(m=>m!=='mixed');
const endpoint=(s:ItineraryStop,o:FoodOption):ItineraryStop=>({...s,title:o.name,mapQuery:o.mapQuery,locationName:o.name,localPlaceId:o.localPlaceId,localQuery:o.localQuery});
export function FoodOptionsEditor({day,stop,onSave,mapsEnabled=false}:{day:ItineraryDay;stop:ItineraryStop;onSave:(options:FoodOption[],selection:string|null)=>boolean;mapsEnabled?:boolean}){
 useSyncExternalStore(subscribeLiveRoutes,liveRouteRevision,liveRouteRevision);
 const [options,setOptions]=useState<FoodOption[]>(()=>structuredClone(stop.foodOptions??[]));
 const [selected,setSelected]=useState<string|null>(stop.selectedFoodOptionId??null),[opened,setOpened]=useState<string|null>(null),[status,S]=useState(''),[busy,B]=useState(false);
 const [results,R]=useState<Record<string,Place[]>>({});const lock=useRef(false);
 const [queries,Q]=useState<Record<string,string>>({});
 const [advanced,A]=useState(false),[json,J]=useState('');
 const snapshot=JSON.stringify(day);const snapshotRef=useRef(snapshot);snapshotRef.current=snapshot;
 useEffect(()=>{setOptions(structuredClone(stop.foodOptions??[]));setSelected(stop.selectedFoodOptionId??null);R({});Q({});},[snapshot]);
 const needed=edges(day).filter(e=>e.fromEventId===stop.id||e.toEventId===stop.id);
 const routeCounts=(o:FoodOption)=>{
   let saved=0,live=0;
   for(const e of needed){
     if(stop.foodOptions?.find(p=>p.id===o.id&&p.localPlaceId===o.localPlaceId&&p.mapQuery===o.mapQuery)?.routes.some(r=>key(r)===key(e)&&r.durationMinutes!=null))saved++;
     const a=day.stops.find(s=>s.id===e.fromEventId),b=day.stops.find(s=>s.id===e.toEventId);
     if(a&&b&&routeDisplay(day,a,b,{stopId:stop.id,value:o}).live)live++;
   }
   return {saved,live};
 };
 const change=(id:string,fn:(o:FoodOption)=>FoodOption,_clearPreview=true)=>{setOptions(old=>old.map(o=>o.id===id?fn(o):o));};
 const add=()=>{if(options.length>=12)return S('最多 12 間餐廳');const id=crypto.randomUUID();setOptions(old=>[...old,{id,name:'新餐廳',branch:'',description:'',mapQuery:'',image:'',routes:[]}]);setOpened(id);};
 const updateRoute=(id:string,e:{fromEventId:string;toEventId:string},patch:Partial<TravelRoute>)=>change(id,o=>{const prior=o.routes.find(r=>key(r)===key(e));const route:TravelRoute={...e,durationMinutes:null,...prior,...patch};return {...o,routes:[...o.routes.filter(r=>key(r)!==key(e)),route]};},patch.transportMode!==undefined||patch.transportModes!==undefined);
 const run=async(fn:()=>Promise<void>)=>{if(!mapsEnabled||lock.current)return;lock.current=true;B(true);S('');try{await fn()}catch(e){S(String(e))}finally{lock.current=false;B(false)}};
 const lookup=(o:FoodOption)=>run(async()=>{const query=(queries[o.id]??o.mapQuery).trim();if(!query)throw Error('請先輸入餐廳名稱及城市／地址');const places=(await searchPlaces(query)).filter(p=>p.id&&p.displayName?.text&&p.formattedAddress&&!/^(台灣|臺灣|Taiwan)$/i.test(p.displayName.text.trim()));R(old=>({...old,[o.id]:places}));if(!places.length)S('找不到可確認的餐廳地點');});
 const preview=async(rows:FoodOption[],onlyMissing:boolean)=>run(async()=>{
  const initialSnapshot=snapshotRef.current;const output:Record<string,TravelRoute[]>={};const errors:string[]=[];let count=0,processed=0;
  const total=Math.min(24,rows.reduce((n,o)=>n+(o.localPlaceId?needed.filter(e=>{
    const prior=o.routes.find(r=>key(r)===key(e));
    const other=day.stops.find(s=>s.id===(e.fromEventId===stop.id?e.toEventId:e.fromEventId));
    return (!onlyMissing||prior?.durationMinutes==null)&&!!optionRouteMode(prior,day.pendingRouteModes?.[key(e)])&&!other?.foodOptions?.length;
  }).length:0),0));
  const activity=startMapsActivity('route',total);
  try{for(const o of rows){output[o.id]=[];if(!o.localPlaceId){errors.push(`${o.name}：請先搜尋並確認地點`);continue;}
   for(const e of needed){const prior=o.routes.find(r=>key(r)===key(e));if(onlyMissing&&prior?.durationMinutes!=null)continue;
    if(count>=24){errors.push('本次最多查詢 24 段，請分批計算');break;}
    const mode=optionRouteMode(prior,day.pendingRouteModes?.[key(e)]);if(!mode){errors.push(`${o.name}：請先設定 ${e.toEventId===stop.id?'從上一站':'前往下一站'} 交通方式`);continue;}
    const otherId=e.fromEventId===stop.id?e.toEventId:e.fromEventId;const other=day.stops.find(s=>s.id===otherId)!;
    if(other.foodOptions?.length){errors.push(`${o.name}：相鄰餐廳選項需手動核實`);continue;}
    const planned={...day,stops:day.stops.map(s=>s.id===stop.id?{...endpoint(s,o),foodOptions:[{...o,routes:[...o.routes.filter(r=>!output[o.id].some(x=>key(x)===key(r))),...output[o.id]]}],selectedFoodOptionId:o.id}:s),optionalGroups:day.optionalGroups?.map(g=>g.eventIds.includes(otherId)?{...g,selectedEventId:otherId}:g.eventIds.includes(stop.id)?{...g,selectedEventId:stop.id}:g)};
    const timed=scheduleDay(planned).day;
    const a=timed.stops.find(s=>s.id===e.fromEventId)!,b=timed.stops.find(s=>s.id===e.toEventId)!;
    try{count++;const route=await calculateLeg(a,b,mode,day.date);normalizedCalculated559(route);output[o.id].push(route);}catch(err){errors.push(`${o.name} · ${a.title} → ${b.title}：${String(err)}`);}finally{activity.progress(++processed);}
   }
  }
  const successes=Object.values(output).reduce((n,r)=>n+r.length,0);
  if(snapshotRef.current!==initialSnapshot){S('行程已變更，未套用這次計算；請重新確認。');return;}
  setOptions(old=>old.map(o=>{const calculated=(output[o.id]??[]).map(normalizedCalculated559);return calculated.length?{...o,routes:[...o.routes.filter(r=>!calculated.some(x=>key(x)===key(r))),...calculated]}:o;}));
  S(`已計算 ${successes} 段，已填入交通草稿；請按「儲存餐廳及交通」。`+(errors.length?'\n'+errors.join('\n'):''));
  }finally{activity.finish();}
 });
 const save=()=>{if(lock.current)return;try{const parsed=parseFoodOptions(options);if(JSON.stringify(parsed)===JSON.stringify(parseFoodOptions(stop.foodOptions??[]))&&selected===(stop.selectedFoodOptionId??null)){S('沒有新的餐廳資料或交通修改。');return;}if(!onSave(parsed,selected))throw Error('未儲存：行程驗證、管理員登入或同步狀態不允許修改。請查看提示並重試。');S(`儲存成功・餐廳資料及 ${parsed.reduce((n,o)=>n+o.routes.filter(r=>r.durationMinutes!=null).length,0)} 段交通已寫入行程 JSON・尚未發佈。`)}catch(e){S(String(e));}};
 return <details className="rounded-xl bg-[#F4F2ED] p-3 space-y-3"><summary className="cursor-pointer text-sm font-semibold">編輯餐廳選項 · {options.length} 間</summary>
 <p className="text-xs">每間餐廳有獨立地點及前後交通。空白分鐘＝待確認。計算結果會填入交通草稿；按「儲存餐廳及交通」後才寫入行程 JSON，發佈後家人可見。</p>
 {options.map(o=><article key={o.id} className="rounded-xl border border-black/10 bg-[#FAF7EF] p-3 space-y-2">
  <div className="flex gap-2 items-center"><button type="button" className="text-left flex-1 text-sm font-semibold" onClick={()=>setOpened(opened===o.id?null:o.id)}>{opened===o.id?'▾':'▸'} {o.name||'未命名餐廳'} {selected===o.id?' · 已選擇':''}<span className="block font-normal text-xs text-[#887B69]">已儲存 {routeCounts(o).saved}/{needed.length} 段{routeCounts(o).live>0&&<> · 即時預覽 {routeCounts(o).live}/{needed.length} 段</>}</span></button>{o.mapQuery&&<a className="text-xs text-[#1F3FB0]" href={buildStopMapsUrl(o.mapQuery,o.localPlaceId)} target="_blank" rel="noopener noreferrer">地點</a>}</div>
  {opened===o.id&&<div className="space-y-2">
   {(['name','branch','description','image'] as const).map((f,i)=><label className="block text-xs" key={f}>{['餐廳名稱','分店','說明','圖片網址'][i]}<input className={field} disabled={busy} value={o[f]??''} onChange={e=>{const v=e.target.value;change(o.id,x=>({...x,[f]:v}),false);}}/></label>)}
   <label className="block text-xs">搜尋地點（搜尋文字不會直接更改已確認地點）<input className={field} disabled={busy} value={queries[o.id]??o.mapQuery} onChange={e=>{const v=e.target.value;Q(old=>({...old,[o.id]:v}));R(old=>({...old,[o.id]:[]}));}}/></label>
   <p className="text-xs">目前儲存地點：{o.mapQuery||'尚未設定'}</p>
   {<button type="button" className={btn} disabled={busy} onClick={()=>{const q=(queries[o.id]??o.mapQuery).trim();if(!q)return S('請輸入地點');if(q!==o.mapQuery&&window.confirm('變更地點將清除未核實的舊交通，確定？'))change(o.id,x=>({...x,mapQuery:q,localPlaceId:undefined,localQuery:undefined,routes:x.routes.map(r=>({...r,durationMinutes:null,notes:''}))}));}}>手動更新未核實地點</button>}
   {mapsEnabled&&<><button className={btn} type="button" disabled={busy} onClick={()=>lookup(o)}>Google Maps 搜尋</button><span className="ml-2 text-xs">{o.localPlaceId?'✓ 地點已確認':'地點尚未確認'}</span>
   {(results[o.id]??[]).map(p=><div className="flex gap-2 items-center bg-white p-2 rounded-lg" key={p.id}><button type="button" className="flex-1 text-left text-xs" disabled={busy} onClick={()=>{const name=window.prompt('確認餐廳顯示名稱（可自行修改）',p.displayName.text);if(name===null)return;if(!name.trim()){S('餐廳名稱不可空白');return;}const q=(queries[o.id]??o.mapQuery).trim();const keep=o.localPlaceId===p.id||(!o.localPlaceId&&o.routes.length>0&&window.confirm('這是原有交通資料所指的同一地點？確認後保留原交通；取消則將交通標記待確認。'));try{const verified=verifyFoodPlace5151(o,p.id,name,q,keep);change(o.id,()=>verified,!keep);}catch(err){S(String(err));return;}S('已帶入名稱及地點，請按儲存餐廳選項。');}}>{p.displayName.text}<span className="block text-[#666]">{p.formattedAddress}</span>{o.localPlaceId===p.id?'✓ 已選擇':'選擇'}</button><a href={buildStopMapsUrl(p.displayName.text,p.id)} target="_blank" rel="noopener noreferrer" className="text-xs text-[#1F3FB0]">地點</a></div>)}</>}
   {needed.map(e=>{const r=o.routes.find(r=>key(r)===key(e));const preference=day.pendingRouteModes?.[key(e)];const list=r?.transportModes??(r?.transportMode&&r.transportMode!=='mixed'?[r.transportMode]:preference&&preference!=='mrt'?[preference]:[]);const other=day.stops.find(s=>s.id===(e.toEventId===stop.id?e.fromEventId:e.toEventId));const a=day.stops.find(s=>s.id===e.fromEventId),b=day.stops.find(s=>s.id===e.toEventId);const info=a&&b?routeDisplay(day,a,b,{stopId:stop.id,value:o}):undefined;return <div key={key(e)} className="rounded-lg bg-white p-2 space-y-2"><div className="flex items-center gap-1"><p className="text-xs font-semibold flex-1">{e.toEventId===stop.id?`${other?.title} → ${o.name}`:`${o.name} → ${other?.title}`}</p>{info?.link&&<RouteLink552 link={info.link}/>}</div>
    <label className="block text-xs">交通時間（分鐘）<input className={field} type="number" min="0" max="1440" disabled={busy||!list.length} placeholder={list.length?'待確認':'請先選擇交通方式'} value={r?.durationMinutes??''} onChange={ev=>{const v=ev.target.value;if(!v||Number.isFinite(Number(v))&&Number(v)>=0&&Number(v)<=1440)updateRoute(o.id,e,{durationMinutes:v===''?null:Math.round(Number(v)),transportModes:list,transportMode:list.length>1?'mixed':list[0]});}}/></label>
    <div className="flex flex-wrap gap-1">{list.map((m,i)=><button type="button" key={i} className={btn} disabled={busy} onClick={()=>{const l=list.filter((_,j)=>i!==j);if(!l.length){change(o.id,x=>({...x,routes:x.routes.filter(r=>key(r)!==key(e))}));return;}updateRoute(o.id,e,{transportModes:l,transportMode:l.length>1?'mixed':l[0],durationMinutes:null});}}>{modes[m]??m} ×</button>)}<select className="text-xs rounded border p-1" value="" disabled={busy} onChange={ev=>{if(!ev.target.value||list.length>=20)return;const l=[...list,ev.target.value];updateRoute(o.id,e,{transportModes:l,transportMode:l.length>1?'mixed':l[0],durationMinutes:null});}}><option value="">＋交通方式</option>{transport.map(m=><option key={m} value={m}>{modes[m]}</option>)}</select></div>
    <label className="block text-xs">自行核實的交通說明<textarea rows={2} className={field} disabled={busy||!list.length} value={r?.notes??''} onChange={ev=>updateRoute(o.id,e,{notes:ev.target.value,transportModes:list,transportMode:list.length>1?'mixed':list[0]})}/></label>
    {info?.live?<><LiveRoute552 preview={info.live}/><p className="text-xs text-[#776953]">此即時估算可與交通草稿核對；計算後請按儲存。</p></>:null}
   </div>})}
   <div className="flex flex-wrap gap-2">{mapsEnabled&&<button type="button" className={btn} disabled={busy} onClick={()=>void preview([o],false)}>計算此餐廳前後交通</button>}<button type="button" className={btn} disabled={busy||!!stop.schedule?.fixedStart} onClick={()=>setSelected(selected===o.id?null:o.id)}>{selected===o.id?'取消選擇':'設為所選餐廳'}</button><button type="button" className="text-xs text-red-700" disabled={busy||!!stop.schedule?.fixedStart} onClick={()=>{if(!window.confirm(`刪除「${o.name}」選項？`))return;setOptions(old=>old.filter(x=>x.id!==o.id));if(selected===o.id)setSelected(null);}}>刪除餐廳</button></div>
  </div>}
 </article>)}
 <div className="flex flex-wrap gap-2"><button type="button" className={btn} disabled={busy||!!stop.schedule?.fixedStart} onClick={add}>＋ 新增餐廳</button>{mapsEnabled&&<button type="button" className={btn} disabled={busy||!options.length} onClick={()=>void preview(options,true)}>計算所有待確認餐廳交通</button>}<button type="button" className="rounded-lg bg-[#1F3FB0] px-3 py-2 text-xs text-white" disabled={busy} onClick={save}>儲存餐廳及交通</button></div>
 {busy&&<p className="text-xs">Google Maps 查詢中…</p>}{status&&<p className="text-xs whitespace-pre-wrap" role="status">{status}</p>}
 <button type="button" className="text-xs underline text-[#666]" onClick={()=>{A(!advanced);J(JSON.stringify(options,null,2));}}>進階 JSON（選用）</button>{advanced&&<div><textarea className={field+' font-mono'} rows={6} value={json} onChange={e=>J(e.target.value)}/><button type="button" className={btn} onClick={()=>{try{const parsed=parseFoodOptions(JSON.parse(json));setOptions(parsed);Q({});R({});if(!parsed.some(o=>o.id===selected))setSelected(null);S('已載入草稿，請按儲存。');}catch(e){S(String(e));}}}>載入 JSON 至草稿</button></div>}
 </details>;
}
