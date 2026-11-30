import React,{useContext,useEffect,useState} from 'react';
import {MemoryInteractionContext,CloudSocialStatus} from './MemoryInteractionContext';
import {EMPTY,SocialPanel} from './memorySocial';
import {readViewerProfile} from './ViewerIdentity';
import type {ViewerProfile} from './ViewerIdentity';
/** A video and a photo never share an interaction key. */
export function videoMemoryKey(stopId:string,videoId:string){return JSON.stringify(['video',stopId,videoId]);}
export function VideoMemorySocial({stopId,videoId}:{stopId:string;videoId:string}){
 const store=useContext(MemoryInteractionContext);
 const [profile,setProfile]=useState<ViewerProfile|null>(()=>store?readViewerProfile(store.profileKey):null);
 useEffect(()=>{if(!store)return;let frame=0;const refresh=()=>setProfile(readViewerProfile(store.profileKey));const afterSubmit=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(refresh)};refresh();document.addEventListener('submit',afterSubmit,true);window.addEventListener('storage',refresh);window.addEventListener('focus',refresh);return()=>{cancelAnimationFrame(frame);document.removeEventListener('submit',afterSubmit,true);window.removeEventListener('storage',refresh);window.removeEventListener('focus',refresh)}},[store?.profileKey]);
 if(!store||!stopId||!videoId)return null;
 const mediaKey=videoMemoryKey(stopId,videoId);
 return <section aria-label="影片心情與留言" className="wb-video-social-shell" onClick={e=>e.stopPropagation()} onPointerDown={e=>e.stopPropagation()} onKeyDown={e=>{if(e.key!=='Escape')e.stopPropagation()}}><SocialPanel writeDisabled={store.cloudBusy} key={mediaKey} compactVideo data={store.social[mediaKey]||EMPTY} viewer={profile} onChange={next=>store.update(mediaKey,next,store.social[mediaKey]||EMPTY)}/><CloudSocialStatus store={store}/></section>;
}
