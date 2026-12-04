import React, {useEffect,useState,useRef} from 'react';
import {Bell,BellRing,Smartphone,Download,Share,PlusSquare,CheckCircle} from 'lucide-react';
import {createPortal} from 'react-dom';
import {usePWAInstall} from '../hooks/usePWAInstall';
import {familyRead} from '../utils/familyAccess';
import {cloudWrite} from '../utils/driveCloud';

const key = String(import.meta.env.VITE_WAYBOOK_VAPID_PUBLIC_KEY || '').trim();
const DEVICE_KEY = 'waybook_push_device_v48';
const SETUP_KEY = 'waybook_first_setup_v49';
const HANDOFF_KEY = 'waybook_install_handoff_v491';
const INTENT_KEY = 'waybook_push_intent_v491';
const VERIFIED_KEY='waybook_push_verified_at_v513';
const RECOVERY_KEY = 'waybook_push_recovered_endpoint_v491';
const REGISTRATION_STAMP_KEY='waybook_push_registration_v555';
const PUSH_BUILD=String(import.meta.env.VITE_WAYBOOK_BUILD_ID||'local-v555');
// Store only a digest of the browser subscription (including its current encryption keys).
async function subscriptionStamp(current:PushSubscription){
  const j=current.toJSON();const raw=JSON.stringify([current.endpoint,j.keys?.p256dh??'',j.keys?.auth??'']);
  if(!crypto.subtle)return '';
  try{const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(raw));
  return PUSH_BUILD+':'+Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('');}catch{return '';}
}
function readLocal(k:string){try{return localStorage.getItem(k);}catch{return null;}}
function writeLocal(k:string,v:string){try{localStorage.setItem(k,v);}catch{/* Storage restricted */}}
function clearLocal(k:string){try{localStorage.removeItem(k);}catch{/* Storage restricted */}}
type SetupStep = 'welcome'|'install'|'notify'|'done';
function setupFinished(){try{return localStorage.getItem(SETUP_KEY)==='done';}catch{return false;}}
function rememberSetup(){try{localStorage.setItem(SETUP_KEY,'done');}catch{/* Storage may be restricted. */}}

function deviceId() {
  let id = localStorage.getItem(DEVICE_KEY);
  if (!id || !/^[a-f0-9-]{36}$/i.test(id)) {id=crypto.randomUUID();localStorage.setItem(DEVICE_KEY,id);}
  return id;
}
function vapidKey() {
  const raw=atob(key.replace(/-/g,'+').replace(/_/g,'/')+'='.repeat((4-key.length%4)%4));
  if(raw.length!==65 || raw.charCodeAt(0)!==4)throw Error('推播公開金鑰設定不正確');
  return Uint8Array.from(raw,c=>c.charCodeAt(0));
}
function workerSupportsPush(worker: ServiceWorker | null):Promise<boolean>{
  if(!worker)return Promise.resolve(false);
  return new Promise(resolve=>{
    const channel=new MessageChannel();
    const done=(ok:boolean)=>{clearTimeout(timer);channel.port1.close();resolve(ok);};
    const timer=window.setTimeout(()=>done(false),2500);
    channel.port1.onmessage=e=>done(e.data?.type==='WAYBOOK_PUSH_READY');
    try{worker.postMessage({type:'WAYBOOK_PUSH_PING'},[channel.port2]);}catch{done(false);}
  });
}
// Bound browser promises separately from the already timed cloud POST bridge.
function deadline<T>(promise:Promise<T>,ms:number,message:string):Promise<T>{
  return new Promise((resolve,reject)=>{
    const timer=window.setTimeout(()=>reject(new Error(message)),ms);
    promise.then(value=>{window.clearTimeout(timer);resolve(value);},error=>{window.clearTimeout(timer);reject(error);});
  });
}
function isDenied(){return Notification.permission==='denied';}
function isSupported(){return window.isSecureContext && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;}
export function PushSettings({adminToken}:{adminToken:string}) {
  const [open,setOpen]=useState(false);
  const [setup,setSetup]=useState<SetupStep|null>(null);
  const [checked,setChecked]=useState(false);
  const [statusUncertain,setStatusUncertain]=useState(false);
  const [installBusy,setInstallBusy]=useState(false);
  const [installMessage,setInstallMessage]=useState('');
  const [handoff,setHandoff]=useState(()=>readLocal(HANDOFF_KEY)==='yes');
  const [showInstallHelp,setShowInstallHelp]=useState(false);
  const [health,setHealth]=useState<'checking'|'valid'|'repair'|'uncertain'|'off'>('checking');
  const busyRef=useRef(false);
  const healthEpoch=useRef(0);
  const refreshHealth=useRef<()=>void>(()=>{});
  const lastHealth=useRef(0);
  const autoHandled=useRef(false);
  const openedFromNotice=useRef(new URL(location.href).searchParams.has('wbUpdate'));
  const {isInstallable,isInstalled,isIOS:ios,install}=usePWAInstall();
  const mobile=ios||/Android/i.test(navigator.userAgent);

  const [ready,setReady]=useState(false);
  const [enabled,setEnabled]=useState(false);
  const [verifiedAt,setVerifiedAt]=useState(()=>readLocal(VERIFIED_KEY)||'');
  const [lastPush,setLastPush]=useState<{at:number;kind:string;status:string}|null>(null);
  const [localSub,setLocalSub]=useState<'unknown'|'yes'|'no'>('unknown');
  const [serverReg,setServerReg]=useState<'unknown'|'yes'|'no'>('unknown');
  const verified=(yes:boolean)=>{const at=yes?new Date().toISOString():'';setVerifiedAt(at);if(yes)writeLocal(VERIFIED_KEY,at);else clearLocal(VERIFIED_KEY);};
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  const [stage,setStage]=useState('');
  const [permission,setPermission]=useState<NotificationPermission|null>(()=>'Notification' in window?Notification.permission:null);
  const pendingSubscribe=useRef<Promise<PushSubscription>|null>(null);
  const reg=useRef<ServiceWorkerRegistration|null>(null);
  const sub=useRef<PushSubscription|null>(null);
  const supported=isSupported();
  const standalone=window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & {standalone?:boolean}).standalone===true;
  useEffect(()=>{
    if(!supported || !key || (mobile&&!standalone))return;
    let alive=true;let running=false;let queued=false;
    let retryTimer:number|undefined;let retryCount=0;let lastRegistrationAttempt=0;
    const stopRetry=()=>{if(retryTimer!==undefined)window.clearTimeout(retryTimer);retryTimer=undefined;retryCount=0;};
    const retryLater=()=>{
      if(!alive||retryTimer!==undefined||retryCount>=3)return;
      const delay=[30000,60000,120000][retryCount++];
      retryTimer=window.setTimeout(()=>{retryTimer=undefined;if(alive&&!document.hidden&&navigator.onLine)void load(true);},delay);
    };
    const load=async(force=false)=>{
      if(!alive||busyRef.current)return;
      if(running){if(force)queued=true;return;}
      if(!force&&Date.now()-lastHealth.current<15000)return;
      running=true;lastHealth.current=Date.now();
      const epoch=++healthEpoch.current;
      const currentAttempt=()=>alive&&epoch===healthEpoch.current&&!busyRef.current;
      setPermission(Notification.permission);setHealth('checking');
      try{
        const registration=await deadline(navigator.serviceWorker.ready,12000,'App 服務啟用逾時');
        if(!currentAttempt())return;
        const compatible=await workerSupportsPush(registration.active);
        if(!currentAttempt())return;
        if(!compatible){setReady(false);setServerReg('unknown');setHealth('uncertain');setMessage('請先完成新版 App 更新，或關閉所有 Waybook 視窗再重開。');retryLater();return;}
        reg.current=registration;
        // This is a local service-worker record, not an OS notification delivery receipt.
        try{const channel=new MessageChannel();const timer=window.setTimeout(()=>channel.port1.close(),2500);channel.port1.onmessage=e=>{clearTimeout(timer);channel.port1.close();if(currentAttempt()&&e.data?.type==='WAYBOOK_PUSH_DIAGNOSTIC')setLastPush(e.data.record??null);};registration.active?.postMessage({type:'WAYBOOK_PUSH_DIAGNOSTIC'},[channel.port2]);}catch(_){}
        const current=await deadline(registration.pushManager.getSubscription(),8000,'讀取本機推播訂閱逾時');
        if(!currentAttempt())return;
        sub.current=current;setLocalSub(current?'yes':'no');setReady(true);setStatusUncertain(false);
        let intent=readLocal(INTENT_KEY);
        // Existing subscriptions from V4.9 indicate prior opt-in, unless explicitly disabled.
        if(!intent&&current){writeLocal(INTENT_KEY,'on');intent='on';}
        if(intent==='off'){stopRetry();verified(false);setServerReg('unknown');setEnabled(false);setHealth('off');return;}
        if(Notification.permission!=='granted'||!current){stopRetry();verified(false);setServerReg('unknown');setEnabled(false);setHealth(intent==='on'?'repair':'off');if(intent==='on')setMessage('本機訂閱不存在或權限已變更，請按「啟用通知」重新登錄。');return;}
        const status=await familyRead<{registered:boolean}>({action:'pushStatus',deviceId:deviceId(),endpoint:current.endpoint});
        if(!currentAttempt())return;
        let registered=status.registered===true;
        // pushStatus only compares endpoint. Refresh the full existing subscription
        // after each new build/key change and whenever server registration is missing.
        // Do not unsubscribe, create a subscription, or prompt without the user's action.
        const stamp=await subscriptionStamp(current);
        if(!currentAttempt())return;
        const needsRefresh=intent==='on'&&(!registered||!stamp||readLocal(REGISTRATION_STAMP_KEY)!==stamp);
        if(needsRefresh){
          if(Date.now()-lastRegistrationAttempt>=30000){
            lastRegistrationAttempt=Date.now();
            const result=await familyRead<{registered:boolean}>({action:'pushRegister',deviceId:deviceId(),subscription:JSON.stringify(current.toJSON())},25000);
            if(!currentAttempt())return;
            registered=result.registered===true;
            if(registered){if(stamp)writeLocal(REGISTRATION_STAMP_KEY,stamp);clearLocal(RECOVERY_KEY);setMessage('已核對並更新此裝置的推播登錄。實際送達仍需測試確認。');}
          }else if(!registered||stamp&&readLocal(REGISTRATION_STAMP_KEY)!==stamp){
            setServerReg('unknown');setStatusUncertain(true);setHealth('uncertain');retryLater();return;
          }
        }
        if(!registered){setMessage('雲端尚未確認此裝置登錄，將重試；請勿先關閉通知。');retryLater();}
        else stopRetry();
        setServerReg(registered?'yes':'no');verified(registered);setEnabled(registered);setStatusUncertain(false);setHealth(registered?'valid':'repair');
      }catch(e){if(currentAttempt()){setServerReg('unknown');setStatusUncertain(true);setHealth('uncertain');setMessage('無法確認通知設定：'+(e instanceof Error?e.message:'請稍後重試'));retryLater();}}
      finally{running=false;if(currentAttempt())setChecked(true);if(queued&&alive){queued=false;void load(true);}}
    };
    refreshHealth.current=()=>{stopRetry();void load(true);};
    void load(true);
    const resume=()=>{if(!document.hidden){setPermission(Notification.permission);void load();}};
    const controller=()=>{stopRetry();void load(true);};
    const online=()=>{stopRetry();void load(true);};
    navigator.serviceWorker.addEventListener('controllerchange',controller);
    document.addEventListener('visibilitychange',resume);
    window.addEventListener('focus',resume);
    window.addEventListener('pageshow',resume);window.addEventListener('online',online);
    return()=>{alive=false;stopRetry();refreshHealth.current=()=>{};navigator.serviceWorker.removeEventListener('controllerchange',controller);document.removeEventListener('visibilitychange',resume);window.removeEventListener('focus',resume);window.removeEventListener('pageshow',resume);window.removeEventListener('online',online);};
  },[supported,mobile,standalone]);
  useEffect(()=>{
    if(autoHandled.current||!mobile)return;
    if(setupFinished()||openedFromNotice.current){autoHandled.current=true;return;}
    // Existing subscribed installations are not interrupted. Wait for a real cloud status check.
    if(standalone&&supported&&key&&!checked)return;
    autoHandled.current=true;
    if(standalone&&enabled){if(handoff){setSetup('done');return;}rememberSetup();clearLocal(HANDOFF_KEY);return;}
    // If cloud status could not be verified for an existing subscription, leave it alone.
    if(standalone&&sub.current&&(!ready||statusUncertain))return;
    setSetup(standalone?'notify':handoff||isInstalled?'install':'welcome');
  },[mobile,isInstalled,standalone,supported,checked,enabled,ready,statusUncertain,handoff]);
  useEffect(()=>{
    if(setup==='install'&&standalone)setSetup(enabled?'done':'notify');
    if(setup==='notify'&&enabled)setSetup('done');
    if(setup==='install'&&isInstalled&&!standalone){setHandoff(true);writeLocal(HANDOFF_KEY,'yes');}
  },[setup,isInstalled,standalone,enabled]);
  useEffect(()=>{
    if(!setup)return;
    const previous=document.body.style.overflow;document.body.style.overflow='hidden';
    return()=>{document.body.style.overflow=previous;};
  },[setup]);
  const finishSetup=()=>{autoHandled.current=true;rememberSetup();clearLocal(HANDOFF_KEY);setSetup(null);};
  const skipNotifications=()=>{if(!enabled&&readLocal(INTENT_KEY)!=='on')writeLocal(INTENT_KEY,'off');setSetup('done');};
  const reopenSetup=()=>{autoHandled.current=true;setOpen(false);setInstallMessage('');setShowInstallHelp(false);setSetup(standalone?(enabled?'done':'notify'):handoff||isInstalled?'install':'welcome');};
  const startInstall=async()=>{
    if(installBusy)return;
    setInstallBusy(true);setInstallMessage('');
    try{if(await install()){setShowInstallHelp(false);setHandoff(true);writeLocal(HANDOFF_KEY,'yes');}else setInstallMessage('若未出現安裝視窗，請使用瀏覽器選單加入主畫面。');}
    finally{setInstallBusy(false);}
  };
  const enable=async()=>{
    const registration=reg.current;
    if(!registration || busyRef.current || (mobile&&!standalone))return;
    setPermission(Notification.permission);
    if(isDenied()){setMessage('瀏覽器通知權限已被封鎖，請至網站及手機通知設定開啟。');return;}
    busyRef.current=true;++healthEpoch.current;setBusy(true);setMessage('');setStage('');
    let phase='通知權限';
    try{
      if(Notification.permission!=='granted'){
        setStage('1/3 等待系統通知權限…');
        // Must be called from the click, not after a network request.
        const granted=await deadline(Notification.requestPermission(),30000,'等待系統權限逾時，請確認是否有權限視窗');
        setPermission(granted);
        if(granted!=='granted')throw Error(granted==='denied'?'通知已被拒絕':'尚未授予通知權限');
        // A fresh tap preserves user activation for the PushManager call on iOS.
        setMessage('通知權限已允許。請再按一次按鈕，完成裝置訂閱。');
        return;
      }
      phase='瀏覽器推播訂閱';setStage('2/3 建立瀏覽器推播訂閱…');
      const publicKey=vapidKey();
      // No intervening await before subscribe: preserves user activation.
      // Retain an outstanding browser promise so a retry cannot create parallel subscriptions.
      let current=sub.current;
      if(!current){
        if(!pendingSubscribe.current){
          const task=registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:publicKey});
          pendingSubscribe.current=task;
          const clear=()=>{if(pendingSubscribe.current===task)pendingSubscribe.current=null;};
          void task.then(clear,clear);
        }
        current=await deadline(pendingSubscribe.current!,20000,'瀏覽器推播服務在 20 秒內未回應。請確認網路、Chrome 通知權限，或關閉 Waybook 後重試。');
      }
      sub.current=current;
      phase='雲端登錄';setStage('3/3 登錄 Google 雲端訂閱…');
      const id=deviceId();
      const result=await familyRead<{registered:boolean}>({action:'pushRegister',deviceId:id,subscription:JSON.stringify(current.toJSON())},25000);
      if(result?.registered!==true)throw Error('伺服器未確認裝置登錄');
      writeLocal(INTENT_KEY,'on');clearLocal(RECOVERY_KEY);const stamp=await subscriptionStamp(current);if(stamp)writeLocal(REGISTRATION_STAMP_KEY,stamp);setStatusUncertain(false);setHealth('valid');setEnabled(true);setLocalSub('yes');setServerReg('yes');verified(true);setMessage('此裝置已啟用旅程通知。');
    }catch(e){
      setEnabled(false);setHealth('repair');
      const detail=e instanceof Error?(e.name==='Error'?e.message:e.name+'：'+e.message):'未知錯誤';
      setMessage(phase+'失敗：'+(isDenied()?'通知已被封鎖，請至系統及網站設定開啟。':detail));
    }finally{busyRef.current=false;setPermission(Notification.permission);setStage('');setBusy(false);}
  };
  const disable=async()=>{
    if(!reg.current || busyRef.current)return;
    busyRef.current=true;++healthEpoch.current;writeLocal(INTENT_KEY,'off');clearLocal(RECOVERY_KEY);clearLocal(REGISTRATION_STAMP_KEY);setBusy(true);setMessage('');
    try{
      const current=await reg.current.pushManager.getSubscription();
      if(current){await current.unsubscribe();if(await reg.current.pushManager.getSubscription())throw Error('無法取消瀏覽器推播訂閱');}
      sub.current=null;setLocalSub('no');setServerReg('no');verified(false);setEnabled(false);setHealth('off');rememberSetup();
      try{await familyRead({action:'pushRemove',deviceId:deviceId()});setMessage('此裝置已停止接收通知。');}
      catch{setMessage('本機已停止通知；雲端記錄將於下次傳送失敗時清除。');}
    }catch(e){setMessage(e instanceof Error?e.message:'無法關閉通知');}
    finally{busyRef.current=false;setBusy(false);}
  };
  const repair=async()=>{
    if(!reg.current||busyRef.current)return;
    if(!window.confirm('只有確認通知無法送達時才需重建訂閱。重建後需重新啟用通知，確定繼續？'))return;
    busyRef.current=true;++healthEpoch.current;setBusy(true);setMessage('');
    try{
      // A separate next tap preserves user activation for a fresh subscribe.
      const current=await reg.current.pushManager.getSubscription();
      if(current){await current.unsubscribe();if(await reg.current.pushManager.getSubscription())throw Error('無法移除舊訂閱');}
      sub.current=null;setLocalSub('no');setServerReg('unknown');verified(false);clearLocal(RECOVERY_KEY);clearLocal(REGISTRATION_STAMP_KEY);setEnabled(false);setHealth('repair');
      try{await familyRead({action:'pushRemove',deviceId:deviceId()});}catch{/* Old endpoint cleanup is also handled by sender. */}
      setMessage('舊訂閱已移除。請按「啟用通知」完成重新登錄。');
    }catch(e){setMessage(e instanceof Error?e.message:'修復失敗');}
    finally{busyRef.current=false;setBusy(false);}
  };
  const test=async()=>{
    if(!adminToken||busy)return;
    setBusy(true);setMessage('');
    try{const result=await cloudWrite<{queued:boolean}>('pushTest',{},adminToken);setMessage(result.queued?'已提交測試通知（尚未確認送達）。':'無法提交測試通知，請檢查 Apps Script 設定或稍後重試。');}
    catch(e){setMessage(e instanceof Error?e.message:'測試通知提交失敗');}
    finally{setBusy(false);}
  };
  return <div className="relative shrink-0">
    <button type="button" aria-label="通知設定" aria-expanded={open} onClick={()=>{if(supported)setPermission(Notification.permission);if(!open)refreshHealth.current();setOpen(v=>!v);}} className="min-h-[44px] min-w-[44px] rounded-full inline-flex items-center justify-center bg-[#F4F2ED] ring-1 ring-black/10 text-[#5E5A52]">{permission==='granted'&&readLocal(INTENT_KEY)!=='off'&&(enabled||!!verifiedAt)&&(health==='valid'||health==='checking'||health==='uncertain')?<BellRing className={'w-4 h-4 '+(health==='uncertain'?'text-amber-700':'text-[#1F3FB0]')}/>:<Bell className="w-4 h-4"/>}</button>
    {open&&<><div className="fixed inset-0 z-[59] bg-black/25" onClick={()=>setOpen(false)}/><div role="dialog" aria-label="通知設定" className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-[60] max-h-[85dvh] overflow-y-auto w-[min(340px,88vw)] rounded-2xl bg-[#F4F2ED] p-4 shadow-lg ring-1 ring-black/10 text-left space-y-2">
      <div className="flex items-center justify-between"><b className="text-sm">通知設定</b><button type="button" aria-label="關閉通知設定" onClick={()=>setOpen(false)} className="p-2 text-xs">✕</button></div>
      <p className="text-[10px] text-[#5E5A52]">Waybook V5.1.5.5{import.meta.env.VITE_WAYBOOK_BUILD_ID?` · ${String(import.meta.env.VITE_WAYBOOK_BUILD_ID).slice(0,7)}`:' · local'}</p>
      <p className="text-xs text-[#5E5A52]">此裝置接收行程、回憶及 App 更新通知。App 鎖定時仍可收到不含私人內容的通知。</p>
      {!key?<p className="text-xs">推播尚未設定。</p>:mobile&&!standalone?<p className="text-xs">請先加入主畫面，再從 App 圖示開啟。{ios?'（iOS 16.4 以上）':''}</p>:!supported?<p className="text-xs">此瀏覽器不支援 Web Push。</p>:!ready?<><p className="text-xs">正在等待 App 服務啟用，請稍後重開。</p><button type="button" onClick={()=>refreshHealth.current()} className="text-xs underline">重新確認通知服務</button></>:<>
        <p className="text-xs font-medium">{health==='checking'?'正在確認通知狀態…':health==='uncertain'?'通知狀態尚未確認':enabled?'已啟用通知':health==='repair'?'通知需要重新設定':'尚未啟用通知'}</p>
        <p className="text-xs text-[#5E5A52]">瀏覽器通知權限：{permission==='granted'?'已允許':permission==='denied'?'已封鎖':'尚未授權'}</p>
        
        {stage&&<p role="status" className="text-xs text-[#1F3FB0]">{stage}</p>}
        <button type="button" disabled={busy||health==='checking'||health==='uncertain'} onClick={()=>void (enabled?disable():enable())} className="w-full min-h-10 rounded-xl bg-[#1F3FB0] text-white text-xs disabled:opacity-50">{busy?'處理中…':enabled?'關閉通知':'啟用通知'}</button>
        {permission==='denied'&&<p className="text-xs">{ios?'請到 iPhone 設定 → 通知 → 台灣2026（若有顯示），開啟允許通知。':'請在 Chrome 網站設定中允許 woeichia.github.io 的通知，並確認手機允許 Chrome 通知。'} 返回後重新確認。</p>}
        <button type="button" disabled={busy||health==='checking'} onClick={()=>refreshHealth.current()} className="w-full min-h-10 rounded-xl bg-white ring-1 ring-black/10 text-[#1F3FB0] text-xs">重新確認通知狀態</button>
        {sub.current&&<button type="button" disabled={busy||health==='checking'} onClick={()=>void repair()} className="w-full min-h-10 rounded-xl bg-white ring-1 ring-black/10 text-[#1F3FB0] text-xs">重建推播訂閱（需重新啟用）</button>}
        {!enabled&&sub.current&&<button type="button" disabled={busy||health==='checking'} onClick={()=>void disable()} className="text-xs underline">移除此裝置訂閱</button>}
      </>}
      <details className="text-xs space-y-1"><summary>通知診斷</summary><p>本機訂閱：{localSub==='yes'?'存在':localSub==='no'?'不存在':'尚未確認'}</p><p>雲端登錄：{serverReg==='yes'?'已確認':serverReg==='no'?'未登錄':'尚未確認'}</p><p>最後成功核實：{verifiedAt?new Date(verifiedAt).toLocaleString('zh-TW'):'尚無紀錄'}</p><p>最後推播：{lastPush?new Date(lastPush.at).toLocaleString('zh-TW')+' · '+lastPush.kind+' · '+lastPush.status:'新版服務尚無紀錄'}</p><p>display-requested 代表系統接受顯示要求，不保證實際看到通知。</p></details>
      {mobile&&<button type="button" onClick={reopenSetup} className="w-full min-h-10 rounded-xl bg-white ring-1 ring-black/10 text-[#1F3FB0] text-xs">重新開啟初次設定</button>}
      {adminToken&&<button type="button" disabled={busy} onClick={()=>void test()} className="w-full min-h-10 rounded-xl bg-white ring-1 ring-black/10 text-[#1F3FB0] text-xs disabled:opacity-50">發送測試通知（所有訂閱裝置）</button>}
      {message&&<p role="status" className="text-xs break-words text-[#5E5A52]">{message}</p>}
    </div></>}
    {setup&&createPortal(<div className="fixed inset-0 z-[110] bg-black/45 flex items-center justify-center p-4" role="presentation">
      <section role="dialog" aria-modal="true" aria-label="初次設定" className="w-full max-w-[400px] max-h-[85dvh] overflow-y-auto rounded-3xl bg-[#F4F2ED] p-6 shadow-xl space-y-4 text-[#1A1A1A]">
        <div className="flex gap-1.5" aria-hidden="true">{(['welcome','install','notify','done'] as SetupStep[]).map((item,i)=><div key={item} className={`h-1 flex-1 rounded-full ${i<=['welcome','install','notify','done'].indexOf(setup)?'bg-[#1F3FB0]':'bg-black/10'}`}/>)}</div>
        <p className="text-center text-xs text-[#5E5A52]">初次設定 · {['welcome','install','notify','done'].indexOf(setup)+1}/4</p>
        {setup==='welcome'&&<>
          <Smartphone size={44} className="mx-auto text-[#1F3FB0]"/>
          <h2 className="text-center text-xl font-semibold">歡迎來到台灣2026</h2>
          <p className="text-center text-sm text-[#5E5A52]">一起探索台灣，分享旅程，記錄美好回憶。只需幾個簡單步驟，即可加入主畫面及開啟通知。</p>
          <button type="button" onClick={()=>setSetup(standalone?'notify':'install')} className="w-full min-h-11 rounded-2xl bg-[#1F3FB0] text-white text-sm font-semibold">開始設定</button>
        </>}
        {setup==='install'&&<>
          <Smartphone size={44} className="mx-auto text-[#1F3FB0]"/>
          <h2 className="text-center text-xl font-semibold">{(handoff||isInstalled)&&!showInstallHelp?'安裝完成！':'加入手機主畫面'}</h2>
          <p className="text-center text-sm text-[#5E5A52]">{(handoff||isInstalled)&&!showInstallHelp?`請先離開${ios?'Safari':'Chrome'}，再開啟「台灣2026」App。`:'像一般 App 一樣，隨時開啟旅遊行程。'}</p>
          {(handoff||isInstalled)&&!showInstallHelp?<div className="space-y-3 rounded-2xl bg-white/70 p-4 text-sm"><p><b>1.</b> 先離開{ios?'Safari':'Chrome'} 瀏覽器。</p><p><b>2.</b> 回到手機桌面。</p><p><b>3.</b> 點擊「台灣2026」圖示開啟 App。</p><p><b>4.</b> 開啟後會自動繼續通知設定。若圖示尚未出現，請確認安裝已完成。</p><button type="button" onClick={()=>{setShowInstallHelp(true);setInstallMessage('');}} className="text-xs underline">找不到 App 圖示？</button></div>:ios?<div className="space-y-3 rounded-2xl bg-white/70 p-4 text-sm">
            <p>請使用 Safari 開啟此網頁。</p>
            <p className="flex items-center gap-2"><Share size={18} className="shrink-0 text-[#1F3FB0]"/>1. 點擊瀏覽器的分享按鈕。</p>
            <p className="flex items-center gap-2"><PlusSquare size={18} className="shrink-0 text-[#1F3FB0]"/>2. 選擇「加入主畫面」，若有「以 Web App 開啟」請開啟，再按「新增」。</p>
            <p className="flex items-center gap-2"><Smartphone size={18} className="shrink-0 text-[#1F3FB0]"/>3. 回到主畫面，從台灣2026 圖示開啟 App，完成剩餘設定。</p>
          </div>:<>
            <p className="text-sm text-[#5E5A52]">建議使用 Google Chrome。{isInstallable?'點擊安裝後，確認手機的安裝提示。':'若沒有安裝按鈕，請開啟 Chrome 選單，選擇「安裝應用程式」或「加入主畫面」，再從主畫面開啟。'}</p>
            {isInstallable&&<button type="button" disabled={installBusy} onClick={()=>void startInstall()} className="w-full min-h-11 rounded-2xl bg-[#1F3FB0] text-white text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-50"><Download size={17}/>{installBusy?'等待安裝確認…':'立即安裝'}</button>}
          </>}
          {installMessage&&<p role="status" className="text-xs text-[#5E5A52]">{installMessage}</p>}
          <p className="text-xs text-[#5E5A52]">開啟 App 後會自動繼續通知設定。可能需要再次輸入家庭通行密碼。</p>
        </>}
        {setup==='notify'&&<>
          <BellRing size={44} className="mx-auto text-[#1F3FB0]"/>
          <h2 className="text-center text-xl font-semibold">開啟旅程通知</h2>
          <p className="text-center text-sm text-[#5E5A52]">接收最新行程、旅遊照片、影片及 App 更新。</p>
          {!key?<p className="text-sm">推播尚未設定。</p>:mobile&&!standalone?<p className="text-sm">請先從手機主畫面開啟 App。</p>:!supported?<p className="text-sm">此瀏覽器不支援通知。仍可查看旅程。</p>:!ready?<><p role="status" className="text-sm">{checked?'無法確認通知服務，請重試。':'正在準備通知服務…'}</p>{checked&&<button type="button" onClick={()=>refreshHealth.current()} className="text-sm underline">重新確認通知服務</button>}</>:<>
            <p className="text-xs text-[#5E5A52]">通知權限：{permission==='granted'?'已允許':permission==='denied'?'已封鎖':'尚未授權'}</p>
            {permission==='denied'?<div className="space-y-2 text-sm"><p>通知已被封鎖。{ios?'請到 iPhone 設定 → 通知 → 台灣2026（若有顯示），開啟允許通知。':'請在 Chrome 網站設定 → 通知中允許此網站，並確認手機允許 Chrome 通知。'} 返回 App 後按下方按鈕。</p><button type="button" onClick={()=>refreshHealth.current()} className="w-full min-h-11 rounded-2xl bg-white ring-1 ring-black/10 text-[#1F3FB0]">重新確認通知權限</button></div>:<button type="button" disabled={busy||health==='checking'} onClick={()=>void enable()} className="w-full min-h-11 rounded-2xl bg-[#1F3FB0] text-white text-sm font-semibold disabled:opacity-50">{busy?'處理中…':permission==='granted'?'完成通知設定':'允許通知'}</button>}
          </>}
          {stage&&<p role="status" className="text-xs text-[#1F3FB0]">{stage}</p>}
          {message&&<p role="status" className="text-xs break-words text-[#5E5A52]">{message}</p>}
        </>}
        {setup==='done'&&<>
          <CheckCircle size={48} className="mx-auto text-[#35704C]"/>
          <h2 className="text-center text-xl font-semibold">準備就緒！</h2>
          <div className="rounded-2xl bg-white/70 p-4 space-y-2 text-sm"><p>{standalone?'✓ App 已安裝':'可使用瀏覽器查看旅程'}</p><p>{enabled?'✓ 通知權限已開啟，推播裝置已註冊':'通知尚未啟用'}</p></div>
          <button type="button" onClick={finishSetup} className="w-full min-h-11 rounded-2xl bg-[#1F3FB0] text-white text-sm font-semibold">開始我的旅程</button>
        </>}
        {setup!=='done'&&<button type="button" disabled={busy||installBusy||(setup==='notify'&&health==='checking'&&supported&&!!key&&!checked)} onClick={()=>setup==='notify'?skipNotifications():setup==='install'&&(handoff||isInstalled)?setSetup(null):setSetup('done')} className="w-full min-h-10 text-sm text-[#5E5A52] disabled:opacity-50">{setup==='notify'?'稍後開啟通知':'稍後設定，先查看旅程'}</button>}
      </section>
    </div>,document.body)}
  </div>;
}
