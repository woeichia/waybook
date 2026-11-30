import React, {useState} from 'react';
import './viewerIdentity.css';
export const VIEWER_PROFILE_KEY='waybook_viewer_profile_v1';
const AVATARS=['😊','😎','🐻','🐱','🐶','🐰','🦊','🐼','🐨','🌻','🍀','🦁'] as const;
export type ViewerProfile={id:string;nickname:string;avatar:string};
export function readViewerProfile(key=VIEWER_PROFILE_KEY):ViewerProfile|null{
 try{const p=JSON.parse(localStorage.getItem(key)||'null');if(p&&typeof p.id==='string'&&p.id.length>0&&typeof p.nickname==='string'&&p.nickname.trim()&&Array.from(p.nickname).length<=20&&AVATARS.some(a=>a===p.avatar))return p;}catch{/* Storage unavailable */}return null;
}
export function ViewerIdentity({storageKey=VIEWER_PROFILE_KEY}:{storageKey?:string}){
 const [profile,setProfile]=useState(()=>readViewerProfile(storageKey));
 const [editing,setEditing]=useState(()=>!readViewerProfile(storageKey));
 const [nickname,setNickname]=useState(()=>readViewerProfile(storageKey)?.nickname||'');
 const [avatar,setAvatar]=useState<string>(()=>readViewerProfile(storageKey)?.avatar||AVATARS[0]);
 const [error,setError]=useState('');
 const valid=nickname.trim().length>0&&Array.from(nickname.trim()).length<=20;
 function save(e:React.FormEvent){e.preventDefault();if(!valid)return;try{const next={id:profile?.id||crypto.randomUUID(),nickname:nickname.trim(),avatar};localStorage.setItem(storageKey,JSON.stringify(next));setProfile(next);setEditing(false);setError('');}catch{setError('無法儲存個人設定，請確認瀏覽器允許本機儲存。');}}
 function open(){setNickname(profile?.nickname||'');setAvatar(profile?.avatar||AVATARS[0]);setError('');setEditing(true);}
 if(!editing)return <div className="wb-identity-bar"><button type="button" onClick={open} className="wb-identity-chip" aria-label={profile?'編輯個人設定':'設定暱稱'}><span className="wb-identity-mini" aria-hidden="true">{profile?.avatar||'👤'}</span><span>{profile?.nickname||'設定暱稱'}</span><span className="wb-identity-edit">{profile?'編輯':'›'}</span></button></div>;
 return <section className="wb-identity" aria-label="個人設定"><form onSubmit={save}><div className="wb-identity-top"><span>台灣2026 · 我們的旅程</span><button type="button" className="wb-identity-skip" onClick={()=>{setEditing(false);setError('');}}>{profile?'取消':'稍後設定'}</button></div><div className="wb-identity-avatar" aria-hidden="true">{avatar}</div><h2>{profile?'編輯個人設定':'旅途中，有你真好。'}</h2><p className="wb-identity-intro">設定你的暱稱，與家人一起收藏旅途中的美好回憶。</p><fieldset><legend>選擇你的頭像</legend><div className="wb-identity-grid">{AVATARS.map(a=><button type="button" key={a} aria-label={`頭像 ${a}`} aria-pressed={avatar===a} onClick={()=>setAvatar(a)}>{a}</button>)}</div></fieldset><label htmlFor="wb-viewer-nickname">你的暱稱</label><input id="wb-viewer-nickname" autoComplete="nickname" placeholder="輸入你的暱稱" maxLength={40} value={nickname} onChange={e=>{setNickname(e.target.value);setError('');}}/><div className="wb-identity-hint">{Array.from(nickname.trim()).length}/20</div>{error&&<p role="alert" className="wb-identity-error">{error}</p>}<button className="wb-identity-save" type="submit" disabled={!valid}>{profile?'儲存設定':'開始分享回憶'}</button><p className="wb-identity-foot">只需在此裝置設定一次，之後可隨時修改。</p></form></section>;
}
