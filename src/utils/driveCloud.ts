import type { ItineraryData } from '../types/itinerary';
import { familyRead, familyRequest, readFamilySession } from './familyAccess';

/** Public cloud snapshots contain only references to image files, not binary images. */
export type CloudSnapshot = { version: number; updatedAt: string; itinerary: ItineraryData; galleries: Record<string, string[]>; memoryGalleries?: Record<string, {id:string;caption:string}[]> };
export const CLOUD_URL = (import.meta.env.VITE_WAYBOOK_APPS_SCRIPT_URL || '').trim();
export const GOOGLE_CLIENT_ID = (import.meta.env.VITE_WAYBOOK_GOOGLE_CLIENT_ID || '').trim();

/** All family reads are authenticated POSTs; no password/session token appears in URL. */
export function cloudRead<T>(params: Record<string, string>, timeout = 30000): Promise<T> {
  return familyRead<T>(params, timeout);
}

// Resume a server-issued administrator credential only within its original expiry
// and the same family login. The server still checks authorization on every write.
export type AdminSession = { token:string; expiresAt:number; accountKey?:string };
const ADMIN_SESSION_KEY='waybook_admin_session_v555';
let activeAdmin:AdminSession|null=null;
let activeFamilyToken='';
const expiredMessage='管理員登入已過期，請重新登入。';
function validAdminSession(value:unknown):value is AdminSession {
  const s=value as AdminSession|undefined;
  return !!s && /^wbadmin_[a-f0-9]{64}$/.test(s.token||'') && Number.isFinite(s.expiresAt) && s.expiresAt>Date.now() && typeof s.accountKey==='string' && /^(primary|admin-[A-Za-z0-9_-]{20,100}=*)$/.test(s.accountKey);
}
function forgetRememberedAdmin(){try{localStorage.removeItem(ADMIN_SESSION_KEY);}catch{/* Storage restricted. */}}
function rememberAdmin(session:AdminSession,familyToken:string){try{localStorage.setItem(ADMIN_SESSION_KEY,JSON.stringify({session,familyToken}));}catch{/* Continue in memory when browser storage is unavailable. */}}
export function readRememberedAdmin():AdminSession|null {
  try {
    const raw=localStorage.getItem(ADMIN_SESSION_KEY);if(!raw)return null;
    const saved=JSON.parse(raw);const family=readFamilySession();
    if(!family||saved.familyToken!==family.token||!validAdminSession(saved.session)){forgetRememberedAdmin();return null;}
    return saved.session;
  }catch{forgetRememberedAdmin();return null;}
}
export async function startAdminSession(googleToken:string):Promise<AdminSession>{
  const family=readFamilySession();
  if(!family)throw Error('家庭登入已過期，請先重新輸入家庭密碼');
  const result=await familyRequest<AdminSession>('adminLogin',{googleToken,familyToken:family.token},30000);
  if(!validAdminSession(result)||readFamilySession()?.token!==family.token)throw Error('管理員登入回應無效，請重新登入');
  activeAdmin=result;activeFamilyToken=family.token;rememberAdmin(result,family.token);return result;
}
export function clearAdminSession(){activeAdmin=null;activeFamilyToken='';forgetRememberedAdmin();}
// Component teardown/reload is not logout. Family lock, expiry and explicit logout do clear storage.
export function releaseAdminSession(){activeAdmin=null;activeFamilyToken='';if(!readFamilySession())forgetRememberedAdmin();}
export function requireAdminSession(expected?:string):string{
  if(activeAdmin&&(activeAdmin.expiresAt<=Date.now()||readFamilySession()?.token!==activeFamilyToken)){
    const token=activeAdmin.token;clearAdminSession();window.dispatchEvent(new CustomEvent('waybook:adminExpired',{detail:{token}}));
  }
  if(!activeAdmin||(expected&&expected!==activeAdmin.token))throw Error(expiredMessage);
  return activeAdmin.token;
}
function reportAdminFailure(token:string,message:string){
  if(token===activeAdmin?.token && /ADMIN_SESSION_(?:EXPIRED|INVALID)/.test(message)){
    clearAdminSession();window.dispatchEvent(new CustomEvent('waybook:adminExpired',{detail:{token}}));
  }
}
// mapsUsage is an existing non-billable quota/status action behind the same server
// admin-session check. No local-only credential grants the React administrator UI.
export async function resumeAdminSession():Promise<AdminSession|null>{
  const saved=readRememberedAdmin(),family=readFamilySession();
  if(!saved||!family)return null;
  activeAdmin=saved;activeFamilyToken=family.token;
  try{
    await cloudWrite('mapsUsage',{},saved.token);
    requireAdminSession(saved.token);
    if(readRememberedAdmin()?.token!==saved.token){releaseAdminSession();return null;}
    return saved;
  }catch(error){
    // Transient network errors must not erase the valid stored session. A server
    // rejection is handled above by reportAdminFailure and removes it.
    if(activeAdmin?.token===saved.token)releaseAdminSession();
    throw error;
  }
}
export function lockAdminSession(){
  const family=readFamilySession();const saved=activeAdmin??readRememberedAdmin();
  if(saved&&family&&validAdminSession(saved)&&(!activeAdmin||activeFamilyToken===family.token)){
    activeAdmin=saved;activeFamilyToken=family.token;
    // Server revocation is best-effort if the device is offline; local access is removed now.
    void cloudWrite('adminLogout',{},saved.token).catch(()=>{});
  }
  clearAdminSession();
}
/** Administrator writes retain the existing receipt fallback, now using server sessions. */
export function cloudWrite<T>(action: string, data: unknown, idToken: string): Promise<T> {
  try { requireAdminSession(idToken); } catch(error) { return Promise.reject(error); }
  if (!CLOUD_URL) return Promise.reject(new Error('尚未設定 Apps Script URL'));
  if (!globalThis.crypto?.randomUUID) return Promise.reject(new Error('瀏覽器不支援安全請求識別碼'));
  const privateRequest = ['aiPropose','mapsSearch','mapsRoute','mapsFoodRoutes','mapsUsage'].includes(action);
  return new Promise((resolve, reject) => {
    const requestId = crypto.randomUUID();
    const frame = document.createElement('iframe');
    const form = document.createElement('form');
    frame.name = `waybook_upload_${requestId}`;
    frame.style.display = 'none'; form.style.display = 'none';
    form.method = 'POST'; form.action = CLOUD_URL; form.target = frame.name;
    const field = document.createElement('input'); field.type = 'hidden'; field.name = 'payload';
    field.value = JSON.stringify({ requestId, action, idToken, data }); form.appendChild(field);
    let settled = false;
    let polling = false;
    let pollTimer: number | undefined;
    const timer = window.setTimeout(() => {
      finish(new Error(privateRequest?'AI / Google Maps 查詢逾時，請稍後再試。':'雲端尚未確認寫入結果。請先檢查 Google Drive，勿立即重複上傳。'));
    }, 90000);
    function finish(error?: Error, response?: T) {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      if (pollTimer !== undefined) window.clearTimeout(pollTimer);
      window.removeEventListener('message', onMessage);
      window.setTimeout(() => { frame.remove(); form.remove(); }, 100);
      if (error) {reportAdminFailure(idToken,error.message);reject(error);} else resolve(response as T);
    }
    const onMessage = (event: MessageEvent) => {
      if (!/^https:\/\/(?:[a-z0-9-]+\.)*(?:googleusercontent\.com|google\.com)$/i.test(event.origin)) return;
      const msg = event.data;
      if (!msg || msg.type !== 'WAYBOOK_WRITE_RESULT' || msg.requestId !== requestId) return;
      if (!msg.ok) finish(new Error(msg.error || '雲端寫入失敗'));
      else { if(privateRequest){try{requireAdminSession(idToken);}catch(e){finish(e instanceof Error?e:new Error(expiredMessage));return;}} finish(undefined, msg.data as T); }
    };
    async function checkReceipt() {
      if (settled || polling) return;
      polling = true;
      try {
        // Read-only receipt is an unguessable UUID and contains no family session data.
        const receipt = await receiptRead<{state:'pending'|'complete';ok?:boolean;data?:T;error?:string}>(requestId);
        if (receipt?.state === 'complete') {
          if (receipt.ok) finish(undefined, receipt.data);
          else finish(new Error(receipt.error || '雲端寫入失敗'));
        }
      } catch { /* Ignore transient receipt failure */ }
      finally {polling=false; if (!settled) pollTimer=window.setTimeout(checkReceipt,2500);}
    }
    window.addEventListener('message', onMessage);
    document.body.append(frame,form);
    try { form.submit(); if(!privateRequest)pollTimer=window.setTimeout(checkReceipt,2000); }
    catch (err) { finish(err instanceof Error?err:new Error('無法送出雲端寫入請求')); }
  });
}

function receiptRead<T>(requestId: string): Promise<T> {
  return new Promise((resolve,reject)=>{
    const callback=`__waybook_${Date.now()}_${Math.random().toString(36).slice(2)}`;
    const root=window as unknown as Record<string,unknown>;
    const script=document.createElement('script');
    const timer=window.setTimeout(()=>end(new Error('回條逾時')),10000);
    const end=(error?:Error,value?:T)=>{clearTimeout(timer); script.remove();delete root[callback];if(error)reject(error);else resolve(value as T);};
    root[callback]=(response:{ok:boolean;data?:T;error?:string})=>response?.ok?end(undefined,response.data):end(new Error(response?.error||'回條讀取失敗'));
    script.onerror=()=>end(new Error('網路暫時無法讀取回條'));
    const url=new URL(CLOUD_URL);
    url.searchParams.set('action','writeReceipt');url.searchParams.set('requestId',requestId);url.searchParams.set('callback',callback);
    script.src=url.toString();document.head.appendChild(script);
  });
}

export async function loadCloudPhoto(fileId: string): Promise<string> {
  const result = await cloudRead<{ dataUrl: string }>({ action: 'photo', fileId }, 30000);
  if (!result?.dataUrl?.startsWith('data:image/')) throw new Error('雲端照片格式不正確');
  return result.dataUrl;
}

export function hasCloudConfiguration() { return Boolean(CLOUD_URL && GOOGLE_CLIENT_ID); }

export function getGoogleIdToken(clientId: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const w = window as unknown as { google?: { accounts: { id: { initialize: (o: unknown) => void; prompt: (cb: (notice: { isNotDisplayed: () => boolean }) => void) => void; renderButton: (el: HTMLElement, o: unknown) => void } } } };
    const holder = document.createElement('div');
    holder.style.cssText = 'position:fixed;z-index:10000;top:50%;left:50%;transform:translate(-50%,-50%);padding:22px;background:white;border-radius:16px;box-shadow:0 0 0 9999px #0009';
    const close = document.createElement('button'); close.textContent = '✕ 取消'; close.style.cssText='display:block;margin-bottom:12px;cursor:pointer'; holder.appendChild(close);
    const target = document.createElement('div'); holder.appendChild(target);
    const cleanup = () => holder.remove();
    close.onclick = () => { cleanup(); reject(new Error('已取消登入')); };
    const init = () => {
      if (!w.google?.accounts?.id) { cleanup(); reject(new Error('Google 登入服務無法載入')); return; }
      document.body.appendChild(holder);
      w.google.accounts.id.initialize({ client_id: clientId, callback: (response: { credential?: string }) => {
        cleanup(); response.credential ? resolve(response.credential) : reject(new Error('Google 登入失敗'));
      }});
      w.google.accounts.id.renderButton(target, { theme: 'outline', size: 'large', text: 'signin_with', width: 240 });
    };
    if (w.google?.accounts?.id) { init(); return; }
    const script = document.createElement('script'); script.src = 'https://accounts.google.com/gsi/client'; script.async = true;
    script.onload = init; script.onerror = () => reject(new Error('無法載入 Google 登入'));
    document.head.appendChild(script);
  });
}
