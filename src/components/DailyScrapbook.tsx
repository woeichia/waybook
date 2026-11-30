import React, {useContext,useEffect,useRef,useState} from 'react';
import type {ItineraryDay,ItineraryStop} from '../types/itinerary';
import type {MemoryPhoto} from './MemoryGallery';
import './dailyScrapbook.css';
import {MemoryInteractionContext} from './MemoryInteractionContext';
import {EMPTY,memoryKey,SocialSnippet,SocialPanel,ScrapbookPhotoDialog,type SocialMap} from './memorySocial';
export function DailyScrapbook({day,memories,onSelect,social:providedSocial}:{day:ItineraryDay;memories:Record<string,MemoryPhoto[]>;onSelect:(stop:ItineraryStop,rect:DOMRect)=>void;social?:SocialMap}){
 const context=useContext(MemoryInteractionContext);const social=providedSocial??context?.social??{};
 const [detail,setDetail]=useState<{stopId:string;key:string;rect:DOMRect;source:HTMLImageElement|null}|null>(null);
 const [visible,setVisible]=useState(false); const ref=useRef<HTMLElement>(null);
 const groups=day.stops.map(stop=>({stop,photos:(memories[stop.id]||[]).filter(p=>p.src)})).filter(g=>g.photos.length);
 const total=groups.reduce((n,g)=>n+g.photos.length,0);
 const picks:{stop:ItineraryStop;photo:MemoryPhoto;key:string}[]=[];
 for(let i=0;i<12&&picks.length<4;i++)for(const g of groups){const photo=g.photos[i];if(photo&&picks.length<4)picks.push({stop:g.stop,photo,key:`${g.stop.id}-${photo.id||i}`});}
 const show=total>0;
 useEffect(()=>{if(!show){setVisible(false);return;}if(!ref.current)return;if(!('IntersectionObserver' in window)){setVisible(true);return;}const observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){setVisible(true);observer.disconnect()}},{threshold:0.1});observer.observe(ref.current);return()=>observer.disconnect()},[show]);
 const selected=detail?picks.find(p=>p.stop.id===detail.stopId&&p.key===detail.key):undefined;
 if(!show)return null;
 return <section ref={ref} className={`wb-scrap ${visible?'wb-scrap-visible':''}`} aria-label="今日旅遊手帳"><div className="wb-scrap-kicker">DAY {String(day.dayNumber).padStart(2,'0')} · 旅遊手帳</div><h2>把今天，收藏起來。</h2><div className={`wb-scrap-montage wb-scrap-count-${picks.length}`}>
 {picks.map(({stop,photo,key},i)=><button type="button" className="wb-scrap-photo" key={key} style={{'--i':i} as React.CSSProperties} onClick={e=>setDetail({stopId:stop.id,key,rect:e.currentTarget.getBoundingClientRect(),source:e.currentTarget.querySelector('img')})}><img src={photo.src} alt={photo.caption||stop.title} loading="lazy"/><span>{photo.caption||stop.title}</span><SocialSnippet data={social[memoryKey(stop.id,photo.id)]||EMPTY}/><i className="wb-scrap-pin" aria-hidden="true"/></button>)}
 </div>{total>picks.length&&<div className="wb-scrap-summary"><strong>今日小記</strong><p>今天已收藏 {total} 張照片，來自 {groups.map(g=>g.stop.title).join('、')}。</p><p>還有 {total-picks.length} 個精彩瞬間等你發現…</p><strong>故事還沒說完…</strong>{groups.map(g=>{const extra=g.photos.length-picks.filter(p=>p.stop.id===g.stop.id).length;return extra>0?<button className="wb-scrap-eventlink" key={g.stop.id} onClick={e=>onSelect(g.stop,e.currentTarget.getBoundingClientRect())}><span>{g.stop.title}<small>還有 {extra} 張未收錄於手帳的照片</small></span><span>›</span></button>:null})}</div>}{selected&&detail&&<ScrapbookPhotoDialog label="手帳精選" source={detail.source} onClose={()=>setDetail(null)}>{close=><><header><span>手帳精選 · {selected.stop.title}</span><button type="button" onClick={close} aria-label="關閉">✕</button></header><img src={selected.photo.src} alt={selected.photo.caption||selected.stop.title}/><p>{selected.photo.caption||selected.stop.title}</p><SocialPanel key={selected.key} data={social[memoryKey(selected.stop.id,selected.photo.id)]||EMPTY}/><button className="wb-social-more" type="button" onClick={()=>{const stop=selected.stop,rect=detail.rect;setDetail(null);onSelect(stop,rect)}}>探索更多回憶 · 前往行程詳情 ›</button></>}</ScrapbookPhotoDialog>}</section>
}
