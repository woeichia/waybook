import React,{useState} from 'react';
import type {ItineraryDay,ItineraryStop,FoodOption} from '../types/itinerary';
import {edges,modes} from '../utils/branchRoutes';
import {parseFoodOptions} from '../utils/foodOptions';
export function FoodOptionsEditor({day,stop,onSave}:{day:ItineraryDay;stop:ItineraryStop;onSave:(options:FoodOption[])=>void}){
 const [draft,setDraft]=useState(JSON.stringify(stop.foodOptions??[],null,2)),[error,setError]=useState('');
 const template=()=>{try{const rows=parseFoodOptions(JSON.parse(draft));rows.push({id:crypto.randomUUID(),name:'新餐廳',branch:'',description:'',mapQuery:'新餐廳 台灣',image:'',routes:edges(day).filter(e=>e.fromEventId===stop.id||e.toEventId===stop.id).map(e=>({...e,durationMinutes:null,transportMode:'walking',transportModes:['walking'],notes:''}))});setDraft(JSON.stringify(rows,null,2));setError('請填寫實際交通時間及地點，null 必須改為實際分鐘數。')}catch(e){setError(String(e))}};
 return <details className="rounded-xl bg-[#F4F2ED] p-3"><summary className="cursor-pointer text-xs font-semibold">編輯餐廳選項（進階 JSON）</summary><p className="text-xs my-2">交通方式：{Object.keys(modes).filter(m=>m!=='mixed').join('、')}。已確認餐廳的地點或交通若改動，需重新選擇。</p><button type="button" onClick={template} className="text-xs text-[#1F3FB0]">＋新增餐廳範本</button><textarea aria-label="餐廳選項 JSON" className="w-full rounded-xl p-2 bg-white text-xs font-mono mt-2" rows={8} value={draft} onChange={e=>setDraft(e.target.value)}/><button type="button" className="rounded-xl bg-[#E8ECFA] px-3 py-2 text-xs text-[#1F3FB0]" onClick={()=>{try{onSave(parseFoodOptions(JSON.parse(draft)));setError('已儲存選項，請確認餐廳及交通資料。')}catch(e){setError(String(e))}}}>儲存餐廳選項</button>{error&&<p className="text-xs mt-2" role="status">{error}</p>}</details>;
}
