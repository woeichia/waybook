import React,{createContext,useContext} from 'react';
import {EMPTY,counts,SocialPanel,type SocialMap,type Interaction} from './memorySocial';
import {readViewerProfile} from './ViewerIdentity';
export type MemoryInteractionState={social:SocialMap;profileKey:string;update:(key:string,next:Interaction,before?:Interaction)=>void;cloudBusy?:boolean;cloudMessage?:string;cloudRetry?:()=>void;cloudDiscard?:()=>void};
export const MemoryInteractionContext=createContext<MemoryInteractionState|null>(null);
/** Passive indicators inside the existing photo card button; no nested buttons. */
export function MemoryInteractionBadge({mediaKey}:{mediaKey:string}){
 const store=useContext(MemoryInteractionContext);
 if(!store||!mediaKey)return null;
 const data=store.social[mediaKey]||EMPTY;
 return <span className="wb-memory-badge"><span>{counts(data).slice(0,3).map(r=>r.emoji).join(' ')||'♡'} {data.reactions.length||''}</span><span><svg viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="M3 3h14v10H9l-5 4v-4H3z"/></svg>{data.comments.length||''}</span></span>;
}
export function CloudSocialStatus({store}:{store:MemoryInteractionState}){return store.cloudMessage?<div role="status" style={{padding:8,fontSize:12}}>{store.cloudMessage}{store.cloudRetry&&<button type="button" onClick={store.cloudRetry}>　重試</button>}{store.cloudDiscard&&<button type="button" onClick={store.cloudDiscard}>　重新同步</button>}</div>:null;}
export function MemoryInteractionControl({mediaKey}:{mediaKey:string}){
 const store=useContext(MemoryInteractionContext);
 if(!store||!mediaKey)return null;
 const data=store.social[mediaKey]||EMPTY;
 const profile=readViewerProfile(store.profileKey);
 return <div className="wb-memory-interaction" onClick={e=>e.stopPropagation()} onPointerDown={e=>e.stopPropagation()} onKeyDown={e=>{if((e.target as HTMLElement).closest('input,textarea,button')&&e.key!=='Escape')e.stopPropagation()}}>
 <div className="wb-memory-social-scroll"><SocialPanel writeDisabled={store.cloudBusy} data={data} viewer={profile} onChange={next=>store.update(mediaKey,next,data)}/><CloudSocialStatus store={store}/></div></div>;
}
