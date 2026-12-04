import React,{useEffect,useRef,useState} from 'react';
import {MemoryInteractionContext} from './MemoryInteractionContext';
import {readViewerProfile,VIEWER_PROFILE_KEY,type ViewerProfile} from './ViewerIdentity';
import {EMPTY,type SocialMap,type Interaction} from './memorySocial';
import {readSocial,registerSocial,mutateSocial,deriveOperation,type SocialOperation,type SocialResult} from './socialCloud';
import {readFamilySession} from '../utils/familyAccess';
type Pending={p:ViewerProfile;key:string;op:SocialOperation;token:string};
// Reapply only local operations, not entire stale snapshots, over the latest server data.
export function overlaySocial(base:SocialMap,queue:Pending[]):SocialMap{
 const result={...base};
 for(const {p,key,op} of queue){const data=result[key]||EMPTY;
  if(op.kind==='reaction')result[key]={...data,reactions:[...data.reactions.filter(r=>r.person.id!==p.id),...(op.emoji?[{person:p,emoji:op.emoji}]:[])]};
  else if(op.kind==='commentAdd')result[key]={...data,comments:data.comments.some(c=>c.id===op.commentId)?data.comments:[...data.comments,{id:op.commentId,person:p,text:op.text}]};
  else result[key]={...data,comments:data.comments.filter(c=>c.id!==op.commentId||c.person.id!==p.id)};
 }return result;
}
export function CloudSocialProvider({children}:{children:React.ReactNode}){
 const [social,setSocial]=useState<SocialMap>({}),[busy,setBusy]=useState(false),[ready,setReady]=useState(false),[error,setError]=useState(''),[retry,setRetry]=useState(false);
 const live=useRef(false),running=useRef(false),revision=useRef(-1),session=useRef(''),registered=useRef('');
 const lastRead=useRef(0),readFailures=useRef(0);
 const failed=useRef(false),pending=useRef<Pending[]>([]),base=useRef<SocialMap>({}),store=useRef<SocialMap>({});
 function valid(token:string){return live.current&&readFamilySession()?.token===token&&session.current===token;}
 function render(){const next=overlaySocial(base.current,pending.current);if(JSON.stringify(next)===JSON.stringify(store.current))return;store.current=next;setSocial(next);}
 function apply(result:SocialResult,token:string){if(!valid(token)||!Number.isSafeInteger(result.revision)||!result.items||result.revision<revision.current)return;revision.current=result.revision;base.current=result.items;render();setReady(true);}
 function reset(token:string){session.current=token;registered.current='';revision.current=-1;lastRead.current=0;readFailures.current=0;base.current={};pending.current=[];failed.current=false;render();setBusy(false);setReady(false);setRetry(false);setError('');}
 async function refresh(){
  const token=readFamilySession()?.token||'';if(!live.current||running.current)return;
  if(token!==session.current)reset(token);if(!token||document.visibilityState==='hidden')return;
  if(pending.current.length&&!failed.current){void send();return;}
  running.current=true;lastRead.current=Date.now();
  try{apply(await readSocial(),token);readFailures.current=0;const p=readViewerProfile();if(p&&valid(token)&&!pending.current.length){const signature=JSON.stringify(p);if(signature!==registered.current){apply(await registerSocial(p),token);if(valid(token))registered.current=signature;}}if(valid(token)&&!pending.current.length)setError('');}
  catch(e){if(valid(token)){readFailures.current++;if(revision.current<0&&!pending.current.length)setError('回憶同步暫時無法連線，請稍後重試。');}}
  finally{lastRead.current=Date.now();running.current=false;if(pending.current.length&&!failed.current)void send();}
 }
 // V5.1.5.12: poll only social data; never reload the itinerary or media.
 useEffect(()=>{
  live.current=true;void refresh();
  const memoryVisible=()=>Array.from(document.querySelectorAll('[data-waybook-memory-rail],[data-waybook-memory-photo-viewer],[data-waybook-video-viewer],.wb-video-social-shell,.wb-social-dialog[open]')).some(el=>el.getClientRects().length>0&&!el.closest('[aria-hidden="true"]'));
  const poll=()=>{
   if(document.visibilityState==='hidden'||!navigator.onLine||running.current)return;
   if(!readFamilySession()?.token&&!session.current)return;
   const interval=readFailures.current?30000:memoryVisible()?3000:30000;
   if(Date.now()-lastRead.current>=interval)void refresh();
  };
  const tick=window.setInterval(poll,1000);
  const focus=()=>{if(document.visibilityState!=='hidden'&&navigator.onLine)void refresh();};
  const submit=()=>window.setTimeout(focus,0);
  window.addEventListener('focus',focus);window.addEventListener('online',focus);
  document.addEventListener('visibilitychange',focus);document.addEventListener('submit',submit,true);
  return()=>{live.current=false;clearInterval(tick);window.removeEventListener('focus',focus);window.removeEventListener('online',focus);document.removeEventListener('visibilitychange',focus);document.removeEventListener('submit',submit,true);};
 },[]);
 async function send(){const item=pending.current[0];if(!item||!valid(item.token)||running.current||failed.current)return;running.current=true;setBusy(true);setRetry(false);
  try{const sig=JSON.stringify(item.p);if(registered.current!==sig){apply(await registerSocial(item.p),item.token);if(!valid(item.token))return;registered.current=sig;}const result=await mutateSocial(item.p,item.key,item.op);if(!valid(item.token))return;pending.current.shift();apply(result,item.token);render();setError('');}
  catch(e){if(valid(item.token)){failed.current=true;setError('尚未確認儲存。請重試或重新同步。');setRetry(true);}}
  finally{running.current=false;if(live.current){setBusy(false);if(pending.current.length&&!failed.current)void send();}}
 }
 function update(key:string,next:Interaction,before?:Interaction){const p=readViewerProfile(),token=readFamilySession()?.token||'';if(!p||!key)return;if(!token||token!==session.current){setReady(false);setError('家庭登入已過期，請重新登入。');return;}if(!ready||failed.current)return;
  const op=deriveOperation(before||store.current[key]||EMPTY,next,p);if(!op)return;
  pending.current.push({p,key,op,token});render();setBusy(true);void send();
 }
 function retrySend(){failed.current=false;setBusy(true);setRetry(false);void send();}
 function discard(){pending.current=[];failed.current=false;setRetry(false);setError('');render();void refresh();}
 return <MemoryInteractionContext.Provider value={{social,profileKey:VIEWER_PROFILE_KEY,update,cloudBusy:!ready||retry,cloudMessage:error||(!ready?'正在同步回憶…':busy?'同步中…':''),cloudRetry:retry?retrySend:undefined,cloudDiscard:retry?discard:undefined}}>{children}</MemoryInteractionContext.Provider>;
}
