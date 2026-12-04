import { withMapsActivity } from './mapsActivity555';
import {getGoogleIdToken,GOOGLE_CLIENT_ID,cloudWrite,requireAdminSession} from './driveCloud';
let token='';let expires=0;
const url=(import.meta.env.VITE_WAYBOOK_MAPS_TEST_URL||'').trim();
export function clearMapsLogin(){token='';expires=0;}
export function mapsRequest(path:string,data:unknown):Promise<any>{
 const kind=path==='search'?'search':path==='route'?'route':null;
 return kind?withMapsActivity(kind,()=>requestMaps(path,data)):requestMaps(path,data);
}
async function requestMaps(path:string,data:unknown):Promise<any>{
 if(location.origin==='https://woeichia.github.io'){
  const action=({search:'mapsSearch',route:'mapsRoute',usage:'mapsUsage',ai:'aiPropose'} as Record<string,string>)[path];
  if(!action)throw Error('正式版暫不支援此操作');
  const session=requireAdminSession();
  const result=await cloudWrite<any>(action,data,session);
  requireAdminSession(session); // reject a result received after logout/expiry
  return result;
 }
 if(location.origin!=='http://localhost:3000')throw Error('此測試僅限 localhost:3000');
 if(!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(url))throw Error('請設定獨立測試部署 URL');
 if(!GOOGLE_CLIENT_ID)throw Error('尚未設定 Google Client ID');
 const action=({search:'mapsSearch',route:'mapsRoute',usage:'mapsUsage',ai:'aiPropose',aiSync:'aiPropose'} as Record<string,string>)[path];if(!action)throw Error('Invalid action');
 if(!token||Date.now()>=expires){token=await getGoogleIdToken(GOOGLE_CLIENT_ID);expires=Date.now()+45*60000;}
 return new Promise((resolve,reject)=>{
 const requestId=crypto.randomUUID(),frame=document.createElement('iframe'),form=document.createElement('form');frame.name='wb_maps_'+requestId;frame.hidden=true;form.hidden=true;form.method='POST';form.action=url;form.target=frame.name;
 const field=document.createElement('input');field.type='hidden';field.name='payload';field.value=JSON.stringify({requestId,action,idToken:token,data:path==='aiSync'?{...(data as Record<string,unknown>),syncToken:token}:path==='ai'?{...(data as Record<string,unknown>),aiAdminToken:token}:data,mapsTestOrigin:location.origin});form.append(field);
 let timer:number;let settled=false;
 function finish(err?:Error,result?:unknown){if(settled)return;settled=true;clearTimeout(timer);window.removeEventListener('message',receive);frame.remove();form.remove();if(err)reject(err);else resolve(result);}
 function receive(e:MessageEvent){if(!/^https:\/\/(?:[a-z0-9-]+\.)*(?:googleusercontent\.com|google\.com)$/i.test(e.origin))return;const m=e.data;if(!m||m.type!=='WAYBOOK_WRITE_RESULT'||m.requestId!==requestId)return;if(!m.ok){const message=String(m.error||'Google Maps 查詢失敗');if(/sign-in|ADMIN_SESSION|authentication/i.test(message))clearMapsLogin();finish(Error(message));}else finish(undefined,m.data);}
 window.addEventListener('message',receive);timer=window.setTimeout(()=>finish(Error('查詢逾時，請檢查測試部署及授權')),90000);document.body.append(frame,form);try{form.submit();}catch(e){finish(Error(String(e)));}
 });
}
