import React,{useEffect,useRef,useState} from 'react';
import type {ItineraryDay,ItineraryStop,FoodOption,TravelRoute} from '../types/itinerary';
import {edges,modes} from '../utils/branchRoutes';
import {parseFoodOptions} from '../utils/foodOptions';
import {searchPlaces,calculateLeg,type Place,type Mode} from '../utils/mapsLocalPreview';
import {optionRouteMode} from '../utils/branchRouteRefresh';
import {buildStopMapsUrl} from '../utils/itinerary';
import {scheduleDay} from '../utils/durationSchedule';
const key=(r:{fromEventId:string;toEventId:string})=>JSON.stringify([r.fromEventId,r.toEventId]);
const field='block w-full rounded-lg border border-black/10 bg-white p-2 text-sm';
const btn='rounded-lg bg-[#E8ECFA] px-3 py-2 text-xs text-[#1F3FB0] disabled:opacity-40';
const transport=Object.keys(modes).filter(m=>m!=='mixed');
const endpoint=(s:ItineraryStop,o:FoodOption):ItineraryStop=>({...s,title:o.name,mapQuery:o.mapQuery,locationName:o.name,localPlaceId:o.localPlaceId,localQuery:o.localQuery});
export function FoodOptionsEditor({day,stop,onSave,mapsEnabled=false}:{day:ItineraryDay;stop:ItineraryStop;onSave:(options:FoodOption[],selection:string|null)=>void;mapsEnabled?:boolean}){
 const [options,setOptions]=useState<FoodOption[]>(()=>structuredClone(stop.foodOptions??[]));
 const [selected,setSelected]=useState<string|null>(stop.selectedFoodOptionId??null),[opened,setOpened]=useState<string|null>(null),[status,S]=useState(''),[busy,B]=useState(false);
 const [results,R]=useState<Record<string,Place[]>>({}),[previews,P]=useState<Record<string,TravelRoute[]>>({});const lock=useRef(false);
 const [advanced,A]=useState(false),[json,J]=useState('');
 const snapshot=JSON.stringify([stop.foodOptions??[],stop.selectedFoodOptionId??null,edges(day)]);
 useEffect(()=>{setOptions(structuredClone(stop.foodOptions??[]));setSelected(stop.selectedFoodOptionId??null);R({});P({});},[snapshot]);
 const needed=edges(day).filter(e=>e.fromEventId===stop.id||e.toEventId===stop.id);
 const change=(id:string,fn:(o:FoodOption)=>FoodOption)=>{setOptions(old=>old.map(o=>o.id===id?fn(o):o));P(old=>({...old,[id]:[]}));};
 const add=()=>{if(options.length>=12)return S('最多 12 間餐廳');const id=crypto.randomUUID();setOptions(old=>[...old,{id,name:'新餐廳',branch:'',description:'',mapQuery:'',image:'',routes:[]}]);setOpened(id);};
 const updateRoute=(id:string,e:{fromEventId:string;toEventId:string},patch:Partial<TravelRoute>)=>change(id,o=>{const prior=o.routes.find(r=>key(r)===key(e));const route:TravelRoute={...e,durationMinutes:null,...prior,...patch};return {...o,routes:[...o.routes.filter(r=>key(r)!==key(e)),route]};});
 const run=async(fn:()=>Promise<void>)=>{if(!mapsEnabled||lock.current)return;lock.current=true;B(true);S('');try{await fn()}catch(e){S(String(e))}finally{lock.current=false;B(false)}};
 const lookup=(o:FoodOption)=>run(async()=>{if(!o.mapQuery.trim())throw Error('請先輸入餐廳名稱及城市／地址');const places=(await searchPlaces(o.mapQuery.trim())).filter(p=>p.id&&p.displayName?.text&&p.formattedAddress&&!/^(台灣|臺灣|Taiwan)$/i.test(p.displayName.text.trim()));R(old=>({...old,[o.id]:places}));if(!places.length)S('找不到可確認的餐廳地點');});
 const preview=async(rows:FoodOption[],onlyMissing:boolean)=>run(async()=>{
  const output:Record<string,TravelRoute[]>={};const errors:string[]=[];let count=0;
  for(const o of rows){output[o.id]=[];if(!o.localPlaceId){errors.push(`${o.name}：請先搜尋並確認地點`);continue;}
   for(const e of needed){const prior=o.routes.find(r=>key(r)===key(e));if(onlyMissing&&prior?.durationMinutes!=null)continue;
    if(count>=24){errors.push('本次最多查詢 24 段，請分批計算');break;}
    const mode=optionRouteMode(prior,day.pendingRouteModes?.[key(e)]);if(!mode){errors.push(`${o.name}：請先設定 ${e.toEventId===stop.id?'從上一站':'前往下一站'} 交通方式`);continue;}
    const otherId=e.fromEventId===stop.id?e.toEventId:e.fromEventId;const other=day.stops.find(s=>s.id===otherId)!;
    if(other.foodOptions?.length){errors.push(`${o.name}：相鄰餐廳選項需手動核實`);continue;}
    const planned={...day,stops:day.stops.map(s=>s.id===stop.id?{...endpoint(s,o),foodOptions:[{...o,routes:[...o.routes.filter(r=>!output[o.id].some(x=>key(x)===key(r))),...output[o.id]]}],selectedFoodOptionId:o.id}:s),optionalGroups:day.optionalGroups?.map(g=>g.eventIds.includes(otherId)?{...g,selectedEventId:otherId}:g.eventIds.includes(stop.id)?{...g,selectedEventId:stop.id}:g)};
    const timed=scheduleDay(planned).day;
    const a=timed.stops.find(s=>s.id===e.fromEventId)!,b=timed.stops.find(s=>s.id===e.toEventId)!;
    try{count++;output[o.id].push(await calculateLeg(a,b,mode,day.date));}catch(err){errors.push(`${o.name} · ${a.title} → ${b.title}：${String(err)}`);}
   }
  }
  P(old=>({...old,...output}));S(errors.length?errors.join('\n'):`已完成 ${count} 段即時預覽；未寫入行程。`);
 });
 const save=()=>{try{const parsed=parseFoodOptions(options);onSave(parsed,selected);S('已儲存餐廳選項；尚未發佈。');}catch(e){S(String(e));}};
 return <details className="rounded-xl bg-[#F4F2ED] p-3 space-y-3"><summary className="cursor-pointer text-sm font-semibold">編輯餐廳選項 · {options.length} 間</summary>
 <p className="text-xs">每間餐廳有獨立地點及前後交通。空白分鐘＝待確認。Google Maps 路線只供即時預覽；可另填自行核實的時間及說明後儲存。</p>
 {options.map(o=><article key={o.id} className="rounded-xl border border-black/10 bg-[#FAF7EF] p-3 space-y-2">
  <div className="flex gap-2 items-center"><button type="button" className="text-left flex-1 text-sm font-semibold" onClick={()=>setOpened(opened===o.id?null:o.id)}>{opened===o.id?'▾':'▸'} {o.name||'未命名餐廳'} {selected===o.id?' · 已選擇':''}<span className="block font-normal text-xs text-[#887B69]">{needed.filter(e=>o.routes.find(r=>key(r)===key(e))?.durationMinutes!=null).length}/{needed.length} 段交通已填寫</span></button>{o.mapQuery&&<a className="text-xs text-[#1F3FB0]" href={buildStopMapsUrl(o.mapQuery,o.localPlaceId)} target="_blank" rel="noopener noreferrer">↗ 地圖</a>}</div>
  {opened===o.id&&<div className="space-y-2">
   {(['name','branch','description','image','mapQuery'] as const).map((f,i)=><label className="block text-xs" key={f}>{['餐廳名稱','分店','說明','圖片網址','搜尋地點'][i]}<input className={field} disabled={busy} value={o[f]??''} onChange={e=>{const v=e.target.value;change(o.id,x=>f==='mapQuery'&&v!==x.mapQuery?{...x,mapQuery:v,localPlaceId:undefined,localQuery:undefined,routes:x.routes.map(r=>({...r,durationMinutes:null,notes:''}))}:{...x,[f]:v});if(f==='mapQuery')R(old=>({...old,[o.id]:[]}));}}/></label>)}
   {mapsEnabled&&<><button className={btn} type="button" disabled={busy} onClick={()=>lookup(o)}>Google Maps 搜尋</button><span className="ml-2 text-xs">{o.localPlaceId?'✓ 地點已確認':'地點尚未確認'}</span>
   {(results[o.id]??[]).map(p=><div className="flex gap-2 items-center bg-white p-2 rounded-lg" key={p.id}><button type="button" className="flex-1 text-left text-xs" disabled={busy} onClick={()=>{const keep=o.localPlaceId===p.id||(!o.localPlaceId&&o.routes.length>0&&window.confirm('這是原有交通資料所指的同一地點？確認後保留原交通；取消則將交通標記待確認。'));change(o.id,x=>({...x,localPlaceId:p.id,localQuery:x.mapQuery,...(keep?{}:{routes:x.routes.map(r=>({...r,durationMinutes:null,notes:''}))})}));}}>{p.displayName.text}<span className="block text-[#666]">{p.formattedAddress}</span>{o.localPlaceId===p.id?'✓ 已選擇':'選擇'}</button><a href={buildStopMapsUrl(p.displayName.text,p.id)} target="_blank" rel="noopener noreferrer" className="text-xs text-[#1F3FB0]">↗ 地圖</a></div>)}</>}
   {needed.map(e=>{const r=o.routes.find(r=>key(r)===key(e));const list=r?.transportModes??(r?.transportMode&&r.transportMode!=='mixed'?[r.transportMode]:[]);const other=day.stops.find(s=>s.id===(e.toEventId===stop.id?e.fromEventId:e.toEventId));const preview=(previews[o.id]??[]).find(r=>key(r)===key(e));return <div key={key(e)} className="rounded-lg bg-white p-2 space-y-2"><p className="text-xs font-semibold">{e.toEventId===stop.id?`${other?.title} → ${o.name}`:`${o.name} → ${other?.title}`}</p>
    <label className="block text-xs">交通時間（分鐘）<input className={field} type="number" min="0" max="1440" disabled={busy||!list.length} placeholder={list.length?'待確認':'請先選擇交通方式'} value={r?.durationMinutes??''} onChange={ev=>{const v=ev.target.value;if(!v||Number.isFinite(Number(v))&&Number(v)>=0&&Number(v)<=1440)updateRoute(o.id,e,{durationMinutes:v===''?null:Math.round(Number(v))});}}/></label>
    <div className="flex flex-wrap gap-1">{list.map((m,i)=><button type="button" key={i} className={btn} disabled={busy} onClick={()=>{const l=list.filter((_,j)=>i!==j);if(!l.length){change(o.id,x=>({...x,routes:x.routes.filter(r=>key(r)!==key(e))}));return;}updateRoute(o.id,e,{transportModes:l,transportMode:l.length>1?'mixed':l[0],durationMinutes:null});}}>{modes[m]??m} ×</button>)}<select className="text-xs rounded border p-1" value="" disabled={busy} onChange={ev=>{if(!ev.target.value||list.length>=20)return;const l=[...list,ev.target.value];updateRoute(o.id,e,{transportModes:l,transportMode:l.length>1?'mixed':l[0],durationMinutes:null});}}><option value="">＋交通方式</option>{transport.map(m=><option key={m} value={m}>{modes[m]}</option>)}</select></div>
    <label className="block text-xs">自行核實的交通說明<textarea rows={2} className={field} disabled={busy||!list.length} value={r?.notes??''} onChange={ev=>updateRoute(o.id,e,{notes:ev.target.value})}/></label>
    {preview&&<p className="text-xs text-[#1F3FB0]">即時預覽：{preview.durationMinutes} 分鐘 · {preview.notes}</p>}
   </div>})}
   <div className="flex flex-wrap gap-2">{mapsEnabled&&<button type="button" className={btn} disabled={busy} onClick={()=>void preview([o],false)}>計算此餐廳前後交通 · 預覽</button>}<button type="button" className={btn} disabled={busy||!!stop.schedule?.fixedStart} onClick={()=>setSelected(selected===o.id?null:o.id)}>{selected===o.id?'取消選擇':'設為所選餐廳'}</button><button type="button" className="text-xs text-red-700" disabled={busy||!!stop.schedule?.fixedStart} onClick={()=>{if(!window.confirm(`刪除「${o.name}」選項？`))return;setOptions(old=>old.filter(x=>x.id!==o.id));if(selected===o.id)setSelected(null);}}>刪除餐廳</button></div>
  </div>}
 </article>)}
 <div className="flex flex-wrap gap-2"><button type="button" className={btn} disabled={busy||!!stop.schedule?.fixedStart} onClick={add}>＋ 新增餐廳</button>{mapsEnabled&&<button type="button" className={btn} disabled={busy||!options.length} onClick={()=>void preview(options,true)}>計算所有待確認餐廳交通 · 預覽</button>}<button type="button" className="rounded-lg bg-[#1F3FB0] px-3 py-2 text-xs text-white" disabled={busy} onClick={save}>儲存餐廳選項</button></div>
 {busy&&<p className="text-xs">Google Maps 查詢中…</p>}{status&&<p className="text-xs whitespace-pre-wrap" role="status">{status}</p>}
 <button type="button" className="text-xs underline text-[#666]" onClick={()=>{A(!advanced);J(JSON.stringify(options,null,2));}}>進階 JSON（選用）</button>{advanced&&<div><textarea className={field+' font-mono'} rows={6} value={json} onChange={e=>J(e.target.value)}/><button type="button" className={btn} onClick={()=>{try{const parsed=parseFoodOptions(JSON.parse(json));setOptions(parsed);if(!parsed.some(o=>o.id===selected))setSelected(null);P({});S('已載入草稿，請按儲存。');}catch(e){S(String(e));}}}>載入 JSON 至草稿</button></div>}
 </details>;
}
