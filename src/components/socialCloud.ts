import {familyRead} from '../utils/familyAccess';
import type {ViewerProfile} from './ViewerIdentity';
import type {Interaction,SocialMap} from './memorySocial';
export type SocialResult={revision:number;items:SocialMap};
export type SocialOperation={kind:'reaction';emoji:string}|{kind:'commentAdd';commentId:string;text:string}|{kind:'commentDelete';commentId:string};
export function deriveOperation(before:Interaction,after:Interaction,profile:ViewerProfile):SocialOperation|null{
 const a=before.reactions.find(r=>r.person.id===profile.id)?.emoji||'',b=after.reactions.find(r=>r.person.id===profile.id)?.emoji||'';
 const added=after.comments.filter(c=>!before.comments.some(x=>x.id===c.id));
 const removed=before.comments.filter(c=>!after.comments.some(x=>x.id===c.id));
 if(Number(a!==b)+added.length+removed.length!==1)return null;
 if(a!==b)return {kind:'reaction',emoji:b};
 if(added.length&&added[0].person.id===profile.id)return {kind:'commentAdd',commentId:added[0].id,text:added[0].text};
 if(removed.length&&removed[0].person.id===profile.id)return {kind:'commentDelete',commentId:removed[0].id};
 return null;
}
export function credential(profile:ViewerProfile){
 const key='waybook_social_secret_v1_'+profile.id;
 let secret=localStorage.getItem(key);
 if(!secret){secret=Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join('');localStorage.setItem(key,secret);}
 if(!/^[a-f0-9]{64}$/.test(secret))throw Error('個人設定憑證無效');
 return {profileId:profile.id,secret};
}
export const readSocial=()=>familyRead<SocialResult>({action:'socialRead'});
export const registerSocial=(p:ViewerProfile)=>familyRead<SocialResult>({action:'socialProfile',operation:JSON.stringify({...credential(p),nickname:p.nickname,avatar:p.avatar})});
export const mutateSocial=(p:ViewerProfile,key:string,op:SocialOperation)=>familyRead<SocialResult>({action:'socialMutate',operation:JSON.stringify({...credential(p),key,...op})});
