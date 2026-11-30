import React,{useEffect,useLayoutEffect,useRef,useState} from 'react';
import type {ViewerProfile} from './ViewerIdentity';
import './memorySocial.css';
export const EMOJIS=['❤️','👍','😂','😮','🥰','😍'] as const;
export type Reaction={person:ViewerProfile;emoji:string};
export type Comment={id:string;person:ViewerProfile;text:string};
export type Interaction={reactions:Reaction[];comments:Comment[]};
export type SocialMap=Record<string,Interaction>;
export const EMPTY:Interaction={reactions:[],comments:[]};
export function memoryKey(stopId:string,photoId?:string){return photoId?JSON.stringify([stopId,photoId]):'';}
export function counts(data:Interaction){return EMOJIS.map(emoji=>({emoji,count:data.reactions.filter(r=>r.emoji===emoji).length})).filter(r=>r.count).sort((a,b)=>b.count-a.count);}
export function SocialSnippet({data}:{data:Interaction}){const c=data.comments[0];return <>{data.reactions.length>0&&<span className="wb-social-counts">{counts(data).slice(0,3).map(r=>`${r.emoji} ${r.count}`).join('　')}</span>}{c&&<span className="wb-social-quote">「{c.text}」 — {c.person.nickname}</span>}</>}
export function SocialPanel({data,viewer,onChange,compactVideo=false,writeDisabled=false}:{data:Interaction;viewer?:ViewerProfile|null;onChange?:(next:Interaction)=>void;compactVideo?:boolean;writeDisabled?:boolean}){
 const [picker,setPicker]=useState(false),[people,setPeople]=useState(false),[draft,setDraft]=useState('');
 const [commentsOpen,setCommentsOpen]=useState(false);
 const timer=useRef<ReturnType<typeof setTimeout>|null>(null),held=useRef(false),start=useRef<[number,number]|null>(null);
 const editable=!!viewer&&!!onChange; const mine=data.reactions.find(r=>r.person.id===viewer?.id);
 function cancel(){if(timer.current!==null)clearTimeout(timer.current);timer.current=null;start.current=null;}
 useEffect(()=>()=>cancel(),[]);
 function react(emoji:string){if(writeDisabled||!viewer||!onChange)return;onChange({...data,reactions:[...data.reactions.filter(r=>r.person.id!==viewer.id),...(mine?.emoji===emoji?[]:[{person:viewer,emoji}])]});setPicker(false);}
 function send(e:React.FormEvent){e.preventDefault();if(writeDisabled||!viewer||!onChange||!draft.trim())return;onChange({...data,comments:[...data.comments,{id:crypto.randomUUID(),person:viewer,text:draft.trim()}]});setDraft('');}
 if(compactVideo)return <div className="wb-social-panel wb-video-social-panel">
 <div className="wb-video-social-row">{editable&&<div className="wb-social-actions"><button type="button" disabled={writeDisabled} aria-label="按讚（長按選擇心情）" aria-expanded={picker} onContextMenu={e=>{e.preventDefault();held.current=true;cancel();setPicker(true)}} onKeyDown={e=>{if(e.key==='ArrowDown'||e.key==='ContextMenu'||(e.shiftKey&&e.key==='F10')){e.preventDefault();setPicker(v=>!v)}}} onPointerDown={e=>{if(!e.isPrimary||e.button!==0)return;cancel();held.current=false;start.current=[e.clientX,e.clientY];timer.current=setTimeout(()=>{held.current=true;setPicker(true)},450)}} onPointerMove={e=>{if(start.current&&Math.hypot(e.clientX-start.current[0],e.clientY-start.current[1])>10){held.current=true;cancel()}}} onPointerUp={cancel} onPointerCancel={()=>{held.current=true;cancel()}} onPointerLeave={()=>{if(start.current){held.current=true;cancel()}}} onClick={e=>{if(e.detail===0||!held.current)react(mine?.emoji||'❤️');held.current=false}}>{mine?.emoji||'♡'}　心情</button></div>}<div className="wb-video-social-tally"><button className="wb-social-tally" type="button" onClick={()=>setPeople(x=>!x)} aria-expanded={people}>{counts(data).map(r=>`${r.emoji} ${r.count}`).join('　')||'尚無心情'}　›</button></div><button type="button" className="wb-video-comment-toggle" aria-label="影片留言" aria-expanded={commentsOpen} onClick={()=>setCommentsOpen(v=>!v)}><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="M4 4h16v12H11l-5 4v-4H4z" strokeLinejoin="round"/></svg><span>{data.comments.length}</span><span aria-hidden="true">{commentsOpen?'⌃':'⌄'}</span></button></div>
 {picker&&editable&&<div className="wb-social-picker" role="group" aria-label="選擇心情">{EMOJIS.map((e,i)=><button key={e} type="button" disabled={writeDisabled} style={{'--reaction-index':i} as React.CSSProperties} aria-label={`心情 ${e}`} onClick={()=>react(e)}>{e}</button>)}</div>}{people&&<div>{data.reactions.map(r=><p key={r.person.id}>{r.person.avatar} {r.person.nickname}　{r.emoji}</p>)}</div>}
 <div className={'wb-video-comments'+(commentsOpen?' is-open':'')} aria-hidden={!commentsOpen}><div className="wb-video-comments-inner"><div className="wb-video-comments-content"><h3>留言 · {data.comments.length}</h3>{data.comments.length===0&&<p className="wb-social-muted">還沒有留言。</p>}{data.comments.map(c=><div className="wb-social-comment" key={c.id}><span>{c.person.avatar}</span><div><small>{c.person.nickname}</small><p>{c.text}</p></div>{editable&&c.person.id===viewer?.id&&<button type="button" disabled={writeDisabled} onClick={()=>onChange?.({...data,comments:data.comments.filter(x=>x.id!==c.id)})}>刪除</button>}</div>)}
 {editable&&<form onSubmit={send}><input disabled={writeDisabled} aria-label="留言" value={draft} maxLength={500} onChange={e=>setDraft(e.target.value)} placeholder="留下你的旅途心情…"/><button disabled={writeDisabled||!draft.trim()} type="submit">送出</button></form>}{!editable&&<p className="wb-social-muted">{onChange?'請先設定暱稱，即可分享心情。':'前往行程詳情，再開啟旅程回憶分享你的心情。'}</p>}</div></div></div>
 </div>;
 return <div className="wb-social-panel">{editable&&<div className="wb-social-actions"><button type="button" disabled={writeDisabled} aria-label="按讚（長按選擇心情）" aria-expanded={picker} onContextMenu={e=>{e.preventDefault();held.current=true;cancel();setPicker(true)}} onKeyDown={e=>{if(e.key==='ArrowDown'||e.key==='ContextMenu'||(e.shiftKey&&e.key==='F10')){e.preventDefault();setPicker(v=>!v)}}} onPointerDown={e=>{if(!e.isPrimary||e.button!==0)return;cancel();held.current=false;start.current=[e.clientX,e.clientY];timer.current=setTimeout(()=>{held.current=true;setPicker(true)},450)}} onPointerMove={e=>{if(start.current&&Math.hypot(e.clientX-start.current[0],e.clientY-start.current[1])>10){held.current=true;cancel()}}} onPointerUp={cancel} onPointerCancel={()=>{held.current=true;cancel()}} onPointerLeave={()=>{if(start.current){held.current=true;cancel()}}} onClick={e=>{if(e.detail===0||!held.current)react(mine?.emoji||'❤️');held.current=false}}>{mine?.emoji||'♡'}　心情</button></div>}{picker&&editable&&<div className="wb-social-picker" role="group" aria-label="選擇心情">{EMOJIS.map((e,i)=><button key={e} type="button" disabled={writeDisabled} style={{'--reaction-index':i} as React.CSSProperties} aria-label={`心情 ${e}`} onClick={()=>react(e)}>{e}</button>)}</div>}
 <button className="wb-social-tally" type="button" onClick={()=>setPeople(x=>!x)} aria-expanded={people}>{counts(data).map(r=>`${r.emoji} ${r.count}`).join('　')||'尚無心情'}　›</button>{people&&<div>{data.reactions.map(r=><p key={r.person.id}>{r.person.avatar} {r.person.nickname}　{r.emoji}</p>)}</div>}
 <h3>留言 · {data.comments.length}</h3>{data.comments.length===0&&<p className="wb-social-muted">還沒有留言。</p>}{data.comments.map(c=><div className="wb-social-comment" key={c.id}><span>{c.person.avatar}</span><div><small>{c.person.nickname}</small><p>{c.text}</p></div>{editable&&c.person.id===viewer?.id&&<button type="button" disabled={writeDisabled} onClick={()=>onChange?.({...data,comments:data.comments.filter(x=>x.id!==c.id)})}>刪除</button>}</div>)}
 {editable&&<form onSubmit={send}><input disabled={writeDisabled} aria-label="留言" value={draft} maxLength={500} onChange={e=>setDraft(e.target.value)} placeholder="留下你的旅途心情…"/><button disabled={writeDisabled||!draft.trim()} type="submit">送出</button></form>}{!editable&&<p className="wb-social-muted">{onChange?'請先設定暱稱，即可分享心情。':'前往行程詳情，再開啟旅程回憶分享你的心情。'}</p>}</div>
}
export function SocialDialog({children,onClose,label}:{children:React.ReactNode;onClose:()=>void;label:string}){const ref=useRef<HTMLDialogElement>(null);useEffect(()=>{const el=ref.current;if(!el)return;el.showModal();return()=>{if(el.open)el.close()}},[]);return <dialog ref={ref} className="wb-social-dialog" aria-label={label} onCancel={e=>{e.preventDefault();onClose()}} onClick={e=>{if(e.target===e.currentTarget)onClose()}}><div className="wb-social-dialog-inner">{children}</div></dialog>}

/** Localised shared-photo transition; existing SocialDialog and event/gallery gestures stay untouched. */
export function ScrapbookPhotoDialog({children,onClose,label,source}:{children:(close:()=>void)=>React.ReactNode;onClose:()=>void;label:string;source:HTMLImageElement|null}){
 const ref=useRef<HTMLDialogElement>(null),inner=useRef<HTMLDivElement>(null),flight=useRef<Animation|null>(null),closing=useRef(false),mounted=useRef(false),closeRef=useRef(onClose);closeRef.current=onClose;
 const reduce=()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches;
 const animatePhoto=(reverse:boolean)=>{
  const el=ref.current,content=inner.current,img=content?.querySelector('img');
  if(!el||!content||!img||!source?.isConnected||reduce()||typeof img.animate!=='function')return null;
  const a=source.getBoundingClientRect(),b=img.getBoundingClientRect();
  if(!a.width||!a.height||!b.width||!b.height||a.bottom<0||a.top>window.innerHeight)return null;
  const sourceStyle=getComputedStyle(source),targetStyle=getComputedStyle(img);
  // Use the actual rendered image bounds; object-fit contain may letterbox the detail image.
  const bounds=(r:DOMRect,fit:string)=>{if(fit!=='contain'||!img.naturalWidth||!img.naturalHeight)return r;const k=Math.min(r.width/img.naturalWidth,r.height/img.naturalHeight),w=img.naturalWidth*k,h=img.naturalHeight*k;return new DOMRect(r.x+(r.width-w)/2,r.y+(r.height-h)/2,w,h)};
  const from=bounds(a,sourceStyle.objectFit),to=bounds(b,targetStyle.objectFit);
  const ghost=document.createElement('img');ghost.src=img.currentSrc||img.src;ghost.alt='';ghost.setAttribute('aria-hidden','true');ghost.className='wb-scrap-flight';
  Object.assign(ghost.style,{left:`${to.left}px`,top:`${to.top}px`,width:`${to.width}px`,height:`${to.height}px`,objectFit:'fill'});
  el.appendChild(ghost);el.classList.add('wb-scrap-flying');
  const start={transform:`translate(${from.left-to.left}px,${from.top-to.top}px) scale(${from.width/to.width},${from.height/to.height})`,borderRadius:sourceStyle.borderRadius};const end={transform:'translate(0,0) scale(1,1)',borderRadius:targetStyle.borderRadius};
  const anim=ghost.animate(reverse?[end,start]:[start,end],{duration:reverse?300:360,easing:'cubic-bezier(.22,.8,.24,1)',fill:'both'});flight.current=anim;
  const cleanup=()=>{ghost.remove();if(flight.current===anim){el.classList.remove('wb-scrap-flying');flight.current=null}};
  anim.finished.then(cleanup,cleanup);return anim;
 };
 const close=()=>{if(closing.current)return;closing.current=true;flight.current?.cancel();const el=ref.current;if(!el){closeRef.current();return;}el.classList.add('wb-scrap-closing');const a=animatePhoto(true);if(a)a.finished.then(()=>{if(mounted.current)closeRef.current()},()=>{if(mounted.current)closeRef.current()});else closeRef.current();};
 useLayoutEffect(()=>{const el=ref.current;if(!el)return;mounted.current=true;closing.current=false;el.showModal();const frame=requestAnimationFrame(()=>{if(!closing.current)animatePhoto(false)});return()=>{mounted.current=false;cancelAnimationFrame(frame);flight.current?.cancel();if(el.open)el.close()}},[]);
 return <dialog ref={ref} className="wb-social-dialog wb-scrap-detail" aria-label={label} onCancel={e=>{e.preventDefault();close()}} onClick={e=>{if(e.target===e.currentTarget)close()}}><div ref={inner} className="wb-social-dialog-inner">{children(close)}</div></dialog>;
}
