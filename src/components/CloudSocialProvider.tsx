import React,{useEffect,useRef,useState} from 'react';
import {MemoryInteractionContext} from './MemoryInteractionContext';
import {readViewerProfile,VIEWER_PROFILE_KEY,type ViewerProfile} from './ViewerIdentity';
import {EMPTY,type SocialMap,type Interaction} from './memorySocial';
import {readSocial,registerSocial,mutateSocial,deriveOperation,type SocialOperation,type SocialResult} from './socialCloud';
import {readFamilySession} from '../utils/familyAccess';
export function CloudSocialProvider({children}:{children:React.ReactNode}){
 const [social,setSocial]=useState<SocialMap>({}),[busy,setBusy]=useState(false),[ready,setReady]=useState(false),[error,setError]=useState(''),[retry,setRetry]=useState(false);
 const live=useRef(false),running=useRef(false),revision=useRef(-1),session=useRef(''),registered=useRef('');
 const failed=useRef(false);
 const pending=useRef<{p:ViewerProfile;key:string;op:SocialOperation;token:string}|null>(null);
 const store=useRef<SocialMap>({});
 function valid(token:string){return live.current&&readFamilySession()?.token===token;}
 function apply(result:SocialResult,token:string){if(!valid(token)||!Number.isSafeInteger(result.revision)||!result.items||result.revision<revision.current)return;revision.current=result.revision;store.current=result.items;setSocial(result.items);setReady(true);}
 function reset(token:string){session.current=token;registered.current='';revision.current=-1;store.current={};pending.current=null;failed.current=false;setSocial({});setBusy(false);setReady(false);setRetry(false);setError('');}
 async function refresh(){
  const token=readFamilySession()?.token||'';if(!live.current||running.current)return;
  if(token!==session.current)reset(token);if(!token||document.visibilityState==='hidden')return;
  running.current=true;
  try{apply(await readSocial(),token);const p=readViewerProfile();if(p&&valid(token)&&!pending.current){const signature=JSON.stringify(p);if(signature!==registered.current){apply(await registerSocial(p),token);if(valid(token))registered.current=signature;}}if(valid(token)&&!pending.current)setError('');}
  catch(e){if(valid(token)&&!pending.current)setError('回憶同步暫時無法連線，請稍後重試。');}
  finally{running.current=false;if(pending.current&&!failed.current)void send();}
 }
 useEffect(()=>{live.current=true;void refresh();const tick=window.setInterval(()=>void refresh(),30000);const focus=()=>void refresh();const submit=()=>window.setTimeout(focus,0);window.addEventListener('focus',focus);document.addEventListener('visibilitychange',focus);document.addEventListener('submit',submit,true);return()=>{live.current=false;clearInterval(tick);window.removeEventListener('focus',focus);document.removeEventListener('visibilitychange',focus);document.removeEventListener('submit',submit,true);};},[]);
 async function send(){const item=pending.current;if(!item||!valid(item.token)||running.current)return;running.current=true;failed.current=false;setBusy(true);setRetry(false);
  try{const sig=JSON.stringify(item.p);if(registered.current!==sig){apply(await registerSocial(item.p),item.token);if(!valid(item.token))return;registered.current=sig;}apply(await mutateSocial(item.p,item.key,item.op),item.token);if(valid(item.token)){pending.current=null;setError('');}}
  catch(e){if(valid(item.token)){failed.current=true;setError('未能確認回憶已儲存。請重試或重新同步。');setRetry(true);}}
  finally{running.current=false;if(live.current)setBusy(false);}
 }
 function update(key:string,next:Interaction,before?:Interaction){const p=readViewerProfile(),token=readFamilySession()?.token||'';if(!p)return;if(!token||token!==session.current){setReady(false);setError('家庭登入已過期，請重新登入。');return;}if(!ready||pending.current)return;
  const op=deriveOperation(before||store.current[key]||EMPTY,next,p);if(!op)return;
  pending.current={p,key,op,token};setBusy(true);void send();
 }
 function retrySend(){failed.current=false;setBusy(true);setRetry(false);void send();}
 function discard(){pending.current=null;failed.current=false;setRetry(false);setError('');void refresh();}
 return <MemoryInteractionContext.Provider value={{social,profileKey:VIEWER_PROFILE_KEY,update,cloudBusy:busy||!ready||retry,cloudMessage:busy?'正在儲存回憶…':error||(!ready?'正在同步回憶…':''),cloudRetry:retry?retrySend:undefined,cloudDiscard:retry?discard:undefined}}>{children}</MemoryInteractionContext.Provider>;
}
