import { commitCalculated559 } from './utils/routeCommit559';
import { emptyMedia558, hasMedia558, parseMedia558, stageKeys558, stageMedia558, restoreMedia558, deleteStage558, type MediaDraft558 } from './utils/mediaDraft558';
import { SavedRoutes557 } from './components/SavedRoutes557';
import { historyAfter558, writeJournal558, restoreHistory558, verifyDraft558, nextHistory558, type History558 } from './utils/saveJournal558';
import { checkedTrip557, sameTrip557, verifySnapshot557, savedRows557, stableJson557 } from './utils/integrity557';
import { MapsActivityBubble } from './components/MapsActivityBubble';
import { clearMapsActivities, withMapsActivity } from './utils/mapsActivity555';
import { clearLiveRoutes } from './utils/liveRouteDisplay552';
import {DepartureSettings513} from "./components/DepartureSettings513";
import { recoverConnections } from './utils/editRecovery512';
import { MapsLocalPanel } from './components/MapsLocalPanel';
import { TimingLocalEditor } from './components/TimingLocalEditor';
import { PendingRouteReview511 } from './components/PendingRouteReview511';
import { saveManualPlace,addManualFood,scheduleManualDay } from './utils/manualProduction511';
import { selectFoodOption, foodWarnings } from './utils/foodOptions';
import { AiLocalPanel } from './components/AiLocalPanel';
import { retrySelectedFood, selectPreviewFood, previewSavedLocation556 } from './utils/branchRouteRefresh';
import type {Mode,Place} from './utils/mapsLocalPreview';
import { productionCommit } from './utils/aiProductionCommit';
import { scheduleDay } from './utils/durationSchedule';
import type { ItineraryDay } from './types/itinerary';
import { groupKey, previewDay, type RoutePreview } from './utils/branchRoutes';
import { BranchTimeline } from './components/BranchTimeline';
import React, { useEffect, useState } from 'react';
import { WifiOff, Pencil } from 'lucide-react';
import { playUiSound, readSoundEnabled, storeSoundEnabled, type UiSoundKind } from './utils/uiSounds';
import { CloudPanel } from './components/CloudPanel';
import { AppUpdateBanner } from './components/AppUpdateBanner';
import type { RoutePlanResponse } from './utils/routePlanning';
import { GOOGLE_CLIENT_ID, cloudRead, cloudWrite, getGoogleIdToken, startAdminSession, clearAdminSession, releaseAdminSession, readRememberedAdmin, resumeAdminSession, requireAdminSession, loadCloudPhoto, type AdminSession, type CloudSnapshot, hasCloudConfiguration } from './utils/driveCloud';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import { SAMPLE_TRIP } from './data/sampleTrip';
import type { ItineraryData, ItineraryStop } from './types/itinerary';
import { loadSavedItinerary, saveItineraryToStorage, validateItineraryData } from './utils/itinerary';
import { loadPhotoGalleries, writeGallery } from './utils/photoGallery';
import { MemoryGallery, type MemoryPhoto } from './components/MemoryGallery';
import { DailyScrapbook } from './components/DailyScrapbook';
import { ViewerIdentity } from './components/ViewerIdentity';
import { readMemories, writeMemories } from './utils/memoryGallery';
import { readPublishedCache, readCachedPhotos, saveCachedPhoto, savePublishedSnapshot } from './utils/cloudCache';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { useTripWeather } from './hooks/useTripWeather';
import { PaperGrainOverlay } from './components/PaperGrainOverlay';
import { TripHeader } from './components/TripHeader';
import { DaySelector } from './components/DaySelector';
import { ViewToggle, type ItineraryViewMode } from './components/ViewToggle';
import { StopCard } from './components/StopCard';
import { TransitConnector } from './components/TransitConnector';
import { DayRouteView } from './components/DayRouteView';
import { StopDetailSheet } from './components/StopDetailSheet';
import { ShareImportSheet } from './components/ShareImportSheet';
import { ItineraryEditor } from './components/ItineraryEditor';

type PushChange={dayDate:string;dayNumber:number;eventId:string;type:'day'|'event'|'route'|'cover'|'memoryRemoved'|'added'|'memory'|'video'|'deleted'};
type PushUpdate={createdAt:number;total:number;items:PushChange[]};
const readUpdateLink=()=>{const id=new URL(location.href).searchParams.get('wbUpdate')||'';return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)?id:'';};
const clearUpdateLink=()=>{const url=new URL(location.href);url.searchParams.delete('wbUpdate');history.replaceState(history.state,'',url.href);};
const pushChangeLabel:Record<PushChange['type'],string>={day:'當日行程已更新',event:'行程已更新',route:'交通資訊已更新',cover:'行程照片已更新',memoryRemoved:'回憶已更新',added:'新增行程',memory:'新增回憶照片',video:'新增回憶影片',deleted:'行程已移除'};
const TACTILE_EASE = [0.2, 0.8, 0.2, 1] as const;

export default function App() {
  const [soundEnabled, setSoundEnabled] = useState(readSoundEnabled);
  const toggleSound = () => {
    const next = !soundEnabled;
    storeSoundEnabled(next);
    setSoundEnabled(next);
    if (next) {
      void playUiSound('confirm', true, true);
    }
  };
  // Delegation also covers buttons within modal sheets and dynamically created stops.
  useEffect(() => {
    const handleClick = (event: MouseEvent) => {
      const element = event.target;
      if (!(element instanceof Element)) return;
      const button = element.closest('button, [role="button"]') as HTMLElement | null;
      if (!button || button.hasAttribute('disabled') || button.getAttribute('aria-disabled') === 'true' || button.closest('[data-sound-scope="days"]') || button.closest('[data-sound-control]')) return;
      const label = ((button.getAttribute('aria-label') || '') + ' ' + (button.getAttribute('title') || '')).toLowerCase();
      void playUiSound(/上一張|下一張|photo|照片/.test(label) ? 'slide' : 'tap', soundEnabled);
    };
    document.addEventListener('click', handleClick, true);
    return () => document.removeEventListener('click', handleClick, true);
  }, [soundEnabled]);
  const [itinerary, setItinerary] = useState<ItineraryData>(() => loadSavedItinerary() ?? SAMPLE_TRIP);
  const itineraryRef=React.useRef(itinerary);
  const [aiOpen,setAiOpen]=useState(false),[aiMounted,setAiMounted]=useState(false);
  const [aiAutoByDate,setAiAutoByDate]=useState<Record<string,boolean>>({});
  const [aiOrigin,setAiOrigin]=useState('calc(100% - 48px) calc(100% - 40px)');
  const [aiHighlight,setAiHighlight]=useState<string|null>(null);
  const aiBubble=React.useRef<HTMLButtonElement>(null);
  const aiDraftDirtyRef=React.useRef(false);
  const aiFoodBusyRef=React.useRef(false);
  const aiDraftRestoreToken=React.useRef('');
  const [handoffError5110,setHandoffError5110]=useState('');
  const [handoffRetry5110,setHandoffRetry5110]=useState(0);
  const handoffFailed5110=React.useRef(false);
  const previousPublished5110=React.useRef<{version:string;trip:ItineraryData}|null>(null);
  const [archiveKey5110,setArchiveKey5110]=useState('');
  const draftConflict557=React.useRef(false);
  const draftRaw558=React.useRef<{key:string;raw:string|null}>({key:'',raw:null});
  const mediaDraft558=React.useRef<MediaDraft558>(emptyMedia558());
  const mediaBusy558=React.useRef(false);
  const restoreBusy558=React.useRef(false);
  const [mediaWorking558,setMediaWorking558]=useState(false);
  const publishLock557=React.useRef(false);
  const routeSaveBusy559=React.useRef(false);
  const [routeSaving559,setRouteSaving559]=useState(false);
  const publishedRefs557=React.useRef<{galleries:Record<string,string[]>;memories:Record<string,{id:string;caption:string}[]>}|null>(null);
  const [draftConflictVisible557,setDraftConflictVisible557]=useState(false);
  const [adminAccount,setAdminAccount]=useState('');const lastAdminAccount=React.useRef('');
  const aiDraftKey='waybook_admin_ai_draft_v510'+(adminAccount&&adminAccount!=='primary'?':'+adminAccount:'');
  const [photoGalleries, setPhotoGalleries] = useState<Record<string, string[]>>({});
  const [photoStorageError, setPhotoStorageError] = useState<string | null>(null);
  const [memoryGalleries, setMemoryGalleries] = useState<Record<string, MemoryPhoto[]>>({});
  const [cloudMemoryRefs, setCloudMemoryRefs] = useState<Record<string, {id:string;caption:string}[]>>({});
  const editedMemoryIdsRef = React.useRef(new Set<string>());
  const pendingMemoryKey = 'waybook_v15_pending_memory_ids';
  useEffect(() => { if (!hasCloudConfiguration()) {
    loadPhotoGalleries().then(setPhotoGalleries).catch(() => setPhotoStorageError('瀏覽器照片儲存無法使用，請確認沒有使用私人瀏覽模式。'));
    readMemories().then(setMemoryGalleries).catch(() => {});
  } }, []);
  const [selectedDayIndex, setSelectedDayIndex] = useState(0);
  const [dayDirection, setDayDirection] = useState(1);
  const [routePreview, setRoutePreview] = useState<RoutePreview>({});
  const [journeyView, setJourneyView] = useState<'actual'|'plan'>('actual');
  const [planPreview, setPlanPreview] = useState<RoutePreview>({});
  const [foodViewPreview,setFoodViewPreview]=useState<Record<string,Record<string,string>>>({});
  // Personal view state only; any real itinerary edit/reload invalidates prior previews.
  useEffect(()=>{setFoodViewPreview({});},[itinerary]);
  const [viewMode, setViewMode] = useState<ItineraryViewMode>('timeline');
  const [selectedStop, setSelectedStop] = useState<ItineraryStop | null>(null);
  const [noticeId,setNoticeId]=useState(readUpdateLink);
  const [noticeUpdate,setNoticeUpdate]=useState<PushUpdate|null>(null);
  const [noticeError,setNoticeError]=useState('');
  const [noticeArrival,setNoticeArrival]=useState('');
  const [noticeLoading,setNoticeLoading]=useState(false);
  const [noticeRetry,setNoticeRetry]=useState(0);
  const [noticeTarget,setNoticeTarget]=useState<{change:PushChange;stopId:string;dayIndex:number;key:number}|null>(null);
  const [notificationSection,setNotificationSection]=useState<'memory'|'video'|null>(null);
  const noticeInFlight=React.useRef(false);
  const noticeIdRef=React.useRef(noticeId);noticeIdRef.current=noticeId;
  useEffect(()=>{
    const onLink=()=>{setNoticeUpdate(null);setNoticeError('');setNoticeArrival('');setNoticeTarget(null);setNoticeId(readUpdateLink());setNoticeRetry(x=>x+1);};
    window.addEventListener('waybook:updateLink',onLink);
    return()=>window.removeEventListener('waybook:updateLink',onLink);
  },[]);
  const selectedSourceRef = React.useRef<{x:number;y:number;width:number;height:number}|null>(null);
  const selectedStopRef = React.useRef<ItineraryStop | null>(null);
  const openPostcard = (stop: ItineraryStop, rect: DOMRect) => {
    if (selectedStopRef.current) return;
    selectedSourceRef.current = { x: rect.left, y: rect.top, width: rect.width, height: rect.height };
    window.history.pushState({waybookNav:true,day:selectedDayIndex,layer:'event'},'',window.location.href);
    // A projected restaurant card must never become the actual editable stop.
    const original=itineraryRef.current.days.flatMap(d=>d.stops).find(s=>s.id===stop.id)??stop;
    selectedStopRef.current = original;
    setSelectedStop(original);
  };
  const closePostcard = () => {
    selectedStopRef.current = null;
    setSelectedStop(null);setNotificationSection(null);
  };
  const [isShareOpen, setIsShareOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [quotaExceeded, setQuotaExceeded] = useState(false);
  const cloudConfigured = hasCloudConfiguration();
  const [cloudBusy, setCloudBusy] = useState(false);
  const [cloudStatus, setCloudStatus] = useState('');
  const [contentNotice, setContentNotice] = useState(false);
  const videoRevisionRef = React.useRef<string|null>(null);
  const [cloudUpdatedAt, setCloudUpdatedAt] = useState('');
  const [cloudPhotoIds, setCloudPhotoIds] = useState<Record<string, string[]>>({});
  const [cloudPhotoData, setCloudPhotoData] = useState<Record<string, string>>({});
  const [adminToken, setAdminToken] = useState('');
  const [adminExpiresAt,setAdminExpiresAt]=useState(0);
  const [adminNotice,setAdminNotice]=useState('');
  const [bootChecked555,setBootChecked555]=useState(false);
  const adminAuthBusy555=React.useRef(false);
  const uploadedPhotoRefs555=React.useRef(new Map<string,string>());
  const uploadVersion555=React.useRef('');
  const isAdmin = !cloudConfigured || (!!adminToken && adminExpiresAt>Date.now());
  const [cloudLoaded, setCloudLoaded] = useState(false);
  // A local editor's simulated isAdmin flag must never grant paid AI access.
  const canUseAi=cloudConfigured&&cloudLoaded&&!!adminToken&&!!adminAccount&&isAdmin&&location.origin==='https://woeichia.github.io';
  useEffect(()=>{if(!canUseAi){setAiOpen(false);setAiMounted(false);setAiHighlight(null);}},[canUseAi]);
  useEffect(()=>{if(!aiOpen||!canUseAi)return;const old=document.body.style.overflow;document.body.style.overflow='hidden';const key=(e:KeyboardEvent)=>{if(e.key==='Escape'){e.preventDefault();setAiOpen(false);}};window.addEventListener('keydown',key);return()=>{document.body.style.overflow=old;window.removeEventListener('keydown',key);};},[aiOpen,canUseAi]);
  useEffect(()=>{if(!aiHighlight||aiOpen||viewMode!=='timeline')return;let node:HTMLElement|undefined;const timer=window.setTimeout(()=>{node=Array.from(document.querySelectorAll<HTMLElement>('[data-waybook-stop-id]')).find(e=>e.dataset.waybookStopId===aiHighlight);node?.scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});node?.classList.add('ring-2','ring-blue-500','rounded-xl');},700);const clear=window.setTimeout(()=>setAiHighlight(null),3300);return()=>{clearTimeout(timer);clearTimeout(clear);node?.classList.remove('ring-2','ring-blue-500','rounded-xl');};},[aiHighlight,aiOpen,viewMode,selectedDayIndex]);
  // Preserve admin edits while checking for newly published family updates.
  const unpublishedEditsRef = React.useRef(false);
  const published512=React.useRef<ItineraryData|null>(null);
  const past512=React.useRef<ItineraryData[]>([]),future512=React.useRef<ItineraryData[]>([]);
  const [historyTick512,bumpHistory512]=useState(0);
  const resetHistory512=(baseline:ItineraryData)=>{published512.current=baseline;past512.current=[];future512.current=[];bumpHistory512(n=>n+1);};
  const installHistory558=(h:History558)=>{past512.current=h.past;future512.current=h.future;bumpHistory512(n=>n+1);};
  const latestCloudVersionRef = React.useRef('');
  const photoCacheRef = React.useRef<Record<string, string>>({});
  const lastBackgroundCheckRef = React.useRef(0);
  const cloudRequestRef = React.useRef(false);
  const bootReadyRef=React.useRef(false);
  const editedGalleryIdsRef = React.useRef(new Set<string>());

  const expireAdmin = (message='管理員登入已逾時，已自動登出。') => {
    clearAdminSession();clearLiveRoutes();clearMapsActivities();aiDraftRestoreToken.current='';handoffFailed5110.current=false;setHandoffError5110('');setArchiveKey5110('');draftConflict557.current=false;setDraftConflictVisible557(false);setAdminAccount('');setAdminToken('');setAdminExpiresAt(0);setIsEditOpen(false);setIsShareOpen(false);setAiOpen(false);setAiMounted(false);
    const notice=message+(unpublishedEditsRef.current?' 未發佈修改暫時保留在此頁，請重新登入後發佈，勿重新整理或關閉。':'');
    setAdminNotice(notice);setCloudStatus(notice);
  };
  const expireAdminRef=React.useRef(expireAdmin);expireAdminRef.current=expireAdmin;
  useEffect(()=>{
    if(!adminToken)return;
    const check=()=>{if(Date.now()>=adminExpiresAt)expireAdminRef.current();};
    const reject=(e:Event)=>{if((e as CustomEvent).detail?.token===adminToken)expireAdminRef.current('管理員登入已失效（可能已在另一裝置登入），已自動登出。');};
    const timer=window.setTimeout(check,Math.max(0,adminExpiresAt-Date.now()));
    const interval=window.setInterval(check,15000);
    window.addEventListener('focus',check);window.addEventListener('pageshow',check);
    document.addEventListener('visibilitychange',check);window.addEventListener('waybook:adminExpired',reject);
    check();
    return()=>{clearTimeout(timer);clearInterval(interval);window.removeEventListener('focus',check);window.removeEventListener('pageshow',check);document.removeEventListener('visibilitychange',check);window.removeEventListener('waybook:adminExpired',reject);};
  },[adminToken,adminExpiresAt]);
  useEffect(()=>{
    if(!cloudConfigured||!adminToken)return;
    let active=true,inFlight=false,last=0;
    const check=async()=>{
      if(!active||inFlight||document.hidden||!navigator.onLine||publishLock557.current||routeSaveBusy559.current||mediaBusy558.current||restoreBusy558.current||cloudRequestRef.current||Date.now()-last<15000)return;
      inFlight=true;last=Date.now();
      try{await cloudWrite('mapsUsage',{},adminToken);}catch{/* Invalid credentials are handled by driveCloud's adminExpired event; network errors do not log out. */}
      finally{inFlight=false;}
    };
    const timer=window.setInterval(()=>void check(),60000);
    const visible=()=>{if(!document.hidden)void check();};
    window.addEventListener('focus',visible);window.addEventListener('pageshow',visible);document.addEventListener('visibilitychange',visible);
    return()=>{active=false;clearInterval(timer);window.removeEventListener('focus',visible);window.removeEventListener('pageshow',visible);document.removeEventListener('visibilitychange',visible);};
  },[cloudConfigured,adminToken]);
  useEffect(()=>()=>{releaseAdminSession();clearLiveRoutes();clearMapsActivities();},[]);
  // Restore only a draft for this administrator and the exact published baseline.
  // Media reads happen before editing/publishing is enabled; photo bytes are separate.
  useEffect(()=>{
    if(!cloudConfigured||!cloudLoaded||!adminAccount||!bootChecked555||cloudBusy||!adminToken||aiDraftRestoreToken.current===adminToken||restoreBusy558.current)return;
    aiDraftRestoreToken.current=adminToken;draftConflict557.current=false;setDraftConflictVisible557(false);handoffFailed5110.current=false;setHandoffError5110('');
    const restore=async()=>{
      restoreBusy558.current=true;setMediaWorking558(true);
      try{
        // Check the current published snapshot before restoring this device's journal.
        // Do not replace edits already loaded into this page, e.g. re-login after expiry.
        const beforeSync=published512.current?{version:latestCloudVersionRef.current,trip:published512.current}:null;
        if(!unpublishedEditsRef.current){
          setCloudStatus('正在確認最新雲端行程…');
          try{
            for(let n=0;cloudRequestRef.current&&n<100;n++)await new Promise<void>(r=>window.setTimeout(r,100));
            requireAdminSession(adminToken);
            if(cloudRequestRef.current||!await pullCloudRef.current(false,false,true))throw Error('未能確認最新雲端行程，請重試。');
            requireAdminSession(adminToken);
          }catch(e){handoffFailed5110.current=true;setHandoffError5110('未能確認最新雲端行程，請重試。');setCloudStatus('未能確認最新雲端行程，尚未開放編輯。');return;}
        }
        const baselineVersion=latestCloudVersionRef.current;
        const archivePrefix=aiDraftKey+':archive:';
        setArchiveKey5110(Object.keys(localStorage).filter(k=>k.startsWith(archivePrefix)).sort().at(-1)||'');
        const rawText=localStorage.getItem(aiDraftKey),priorRaw=draftRaw558.current;
        if(unpublishedEditsRef.current&&(aiDraftDirtyRef.current||hasMedia558(mediaDraft558.current))){
          if(priorRaw.key===aiDraftKey&&priorRaw.raw===rawText)return;
          throw Error('另一視窗已變更未發佈草稿；請保留備份，勿覆蓋。');
        }
        draftRaw558.current={key:aiDraftKey,raw:rawText};
        const raw=JSON.parse(rawText||'null');if(!raw){mediaDraft558.current=emptyMedia558();setCloudStatus('已同步最新行程・可開始編輯。');return;}
        const checked=checkedTrip557(raw.itinerary),media=parseMedia558(raw.media);
        if(raw.expectedUpdatedAt!==baselineVersion){
          const knownClean=[beforeSync,previousPublished5110.current].some(b=>b&&b.version===raw.expectedUpdatedAt&&sameTrip557(checked,b.trip));
          const matchesLatest=!!published512.current&&sameTrip557(checked,published512.current);
          if(!hasMedia558(media)&&!editedMemoryIdsRef.current.size&&(raw.cleanAtSave===true||knownClean||matchesLatest)){
            if(localStorage.getItem(aiDraftKey)!==rawText)throw Error('另一視窗已修改草稿');
            localStorage.removeItem(aiDraftKey);if(localStorage.getItem(aiDraftKey)!==null)throw Error('舊草稿未能清除');
            draftRaw558.current={key:aiDraftKey,raw:null};mediaDraft558.current=emptyMedia558();installHistory558({past:[],future:[]});setCloudStatus('已同步最新行程・無未發佈修改，可開始編輯。');return;
          }
          throw Error('舊草稿與雲端版本不同；可保留舊草稿備份並使用最新行程，避免覆蓋其他管理員的修改。');
        }
        const history=restoreHistory558(raw);
        if(!raw.history&&!sameTrip557(itineraryRef.current,checked))history.past=[itineraryRef.current];
        const restored=hasMedia558(media)?await restoreMedia558(media):null;
        requireAdminSession(adminToken);
        if(localStorage.getItem(aiDraftKey)!==rawText||latestCloudVersionRef.current!==baselineVersion)throw Error('還原期間草稿或雲端已變更');
        mediaDraft558.current=media;installHistory558(history);
        if(restored){
          Object.keys(media.galleries).forEach(id=>editedGalleryIdsRef.current.add(id));Object.keys(media.memories).forEach(id=>editedMemoryIdsRef.current.add(id));
          setCloudPhotoIds(old=>({...old,...media.galleryRefs}));setCloudMemoryRefs(old=>({...old,...media.memoryRefs}));
          setPhotoGalleries(old=>({...old,...Object.fromEntries(Object.entries(media.galleryRefs).map(([id,refs])=>[id,refs.map(k=>photoCacheRef.current[k]).filter(Boolean)])),...restored.galleries}));
          setMemoryGalleries(old=>({...old,...Object.fromEntries(Object.entries(media.memoryRefs).map(([id,refs])=>[id,refs.map(r=>({id:r.id,src:photoCacheRef.current[r.id]||'',caption:r.caption}))])),...restored.memories}));
        }
        const dirty=!published512.current||!sameTrip557(checked,published512.current);
        if(dirty||hasMedia558(media)){unpublishedEditsRef.current=true;aiDraftDirtyRef.current=dirty;itineraryRef.current=checked;setItinerary(checked);setCloudStatus('已恢復本機未發佈草稿・復原／重做記錄已載入。');}
        else if(history.past.length||history.future.length)setCloudStatus('行程與雲端一致；已恢復復原／重做記錄。');else setCloudStatus('已同步最新行程・可開始編輯。');
      }catch(e){try{requireAdminSession(adminToken);}catch{return;}draftConflict557.current=true;setDraftConflictVisible557(true);setCloudStatus('本機草稿未恢復：'+String(e));}
      finally{restoreBusy558.current=false;setMediaWorking558(false);}
    };
    void restore();
  },[cloudConfigured,cloudLoaded,adminAccount,bootChecked555,cloudBusy,adminToken,cloudUpdatedAt,mediaWorking558,handoffRetry5110]);
  const checkAdminEdit=()=>{
    if(publishLock557.current||cloudRequestRef.current||draftConflict557.current||mediaBusy558.current||restoreBusy558.current||handoffFailed5110.current)return false;
    if(!cloudConfigured)return true;
    try{requireAdminSession(adminToken);return Boolean(adminToken)&&!!adminAccount&&bootChecked555&&cloudLoaded&&aiDraftRestoreToken.current===adminToken;}catch{return false;}
  };
  const persistDraft557=(next:ItineraryData,override?:History558,media:MediaDraft558=mediaDraft558.current)=>{
    try{
      const history=override??historyAfter558(itineraryRef.current,next,{past:past512.current,future:future512.current});
      if(cloudConfigured){
        if(draftRaw558.current.key!==aiDraftKey)throw Error('本機草稿尚未載入');
        const written=writeJournal558(localStorage,aiDraftKey,cloudUpdatedAt,next,history,draftRaw558.current.raw,media,!!published512.current&&sameTrip557(next,published512.current)&&!hasMedia558(media));
        draftRaw558.current={key:aiDraftKey,raw:written.raw};mediaDraft558.current=media;installHistory558(written.history);
      }else{checkedTrip557(next);saveItineraryToStorage(next);if(!sameTrip557(loadSavedItinerary(),next))throw Error('本機儲存未確認');installHistory558(history);}
      setCloudStatus('儲存成功・本機資料已確認・尚未發佈');return true;
    }catch(e){setCloudStatus('儲存失敗・未套用新修改：'+String(e));return false;}
  };
  const downloadConflict557=async(key=aiDraftKey)=>{
    try{
      const raw=localStorage.getItem(key);if(!raw)return;let text=raw;
      try{const parsed=JSON.parse(raw);const media=parseMedia558(parsed.media);const staged=hasMedia558(media)?await restoreMedia558(media):{galleries:{},memories:{}};text=JSON.stringify({format:'waybook-conflict-recovery-v558',journal:parsed,stagedMedia:staged},null,2);}
      catch{/* Preserve the original journal even if staged media cannot be read. */setCloudStatus('已備份原始草稿索引；部分媒體無法讀取，勿刪除本機資料。');}
      const a=document.createElement('a'),url=URL.createObjectURL(new Blob([text],{type:'application/json'}));a.href=url;a.download='waybook-conflicting-draft-recovery.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
    }catch(e){setCloudStatus(String(e));}
  };
  const discardConflict557=()=>{if(!window.confirm('確定捨棄舊草稿？媒體草稿索引亦會捨棄，請先備份。'))return;try{if(localStorage.getItem(aiDraftKey)!==draftRaw558.current.raw)throw Error('另一視窗已修改草稿');localStorage.removeItem(aiDraftKey);mediaDraft558.current=emptyMedia558();draftRaw558.current={key:aiDraftKey,raw:null};installHistory558({past:[],future:[]});draftConflict557.current=false;setDraftConflictVisible557(false);setCloudStatus('舊草稿已捨棄。');}catch(e){setCloudStatus(String(e));}};
  const archiveConflict5110=()=>{
    if(unpublishedEditsRef.current){setCloudStatus('此頁仍有未發佈修改，請先備份並重新開啟。');return;}
    if(!window.confirm('保留此手機的舊草稿備份，並使用最新雲端行程繼續編輯？舊草稿不會自動合併或發佈。'))return;
    try{
      requireAdminSession(adminToken);
      const raw=localStorage.getItem(aiDraftKey);
      if(!raw||raw!==draftRaw558.current.raw)throw Error('草稿已變更，請重新開啟。');
      const key=aiDraftKey+':archive:'+new Date().toISOString()+':'+Math.random().toString(36).slice(2);
      localStorage.setItem(key,raw);if(localStorage.getItem(key)!==raw)throw Error('備份未確認');
      if(localStorage.getItem(aiDraftKey)!==raw)throw Error('另一視窗已修改草稿');
      localStorage.removeItem(aiDraftKey);if(localStorage.getItem(aiDraftKey)!==null)throw Error('舊草稿未能移出');
      draftRaw558.current={key:aiDraftKey,raw:null};mediaDraft558.current=emptyMedia558();installHistory558({past:[],future:[]});setArchiveKey5110(key);draftConflict557.current=false;setDraftConflictVisible557(false);setCloudStatus('舊草稿備份已確認・使用最新雲端行程，可繼續編輯。');
    }catch(e){setCloudStatus('未能保留舊草稿：'+String(e));}
  };
  const isOnline = useOnlineStatus();
  const { weather, isLoading: weatherLoading, error: weatherError } = useTripWeather(itinerary, isOnline, itinerary.days[selectedDayIndex]?.date);

  useEffect(() => {
    if(!cloudConfigured||(!unpublishedEditsRef.current&&published512.current))saveItineraryToStorage(itinerary);
  }, [itinerary,cloudConfigured]);

  useEffect(() => {
    if (selectedDayIndex >= itinerary.days.length) {
      setSelectedDayIndex(0);
    }
  }, [itinerary.days.length, selectedDayIndex]);

  useEffect(() => {
    const handleQuota = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handleQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', handleQuota);
  }, []);

  const handleSelectDay = (nextIndex: number) => {
    if (nextIndex === selectedDayIndex) return;
    playUiSound('navigate', soundEnabled);
    setDayDirection(nextIndex > selectedDayIndex ? 1 : -1);
    setSelectedDayIndex(nextIndex);
  };

  const applyCloudPhotos = (galleriesById: Record<string, string[]>, photos: Record<string, string>, memories: Record<string,{id:string;caption:string}[]> = {}) => {
    const galleries: Record<string, string[]> = {};
    for (const [stopId, ids] of Object.entries(galleriesById)) {
      galleries[stopId] = ids.map(id => photos[id]).filter((url): url is string => Boolean(url));
    }
    setCloudPhotoData({ ...photos });
    setPhotoGalleries(galleries);
    const memoryMap: Record<string,MemoryPhoto[]> = {};
    for (const [stopId, refs] of Object.entries(memories)) {
      memoryMap[stopId] = refs.map(ref => ({id:ref.id,src:photos[ref.id] || '',caption:ref.caption || ''}));
    }
    // Keep memory references even while photos download; do not silently discard uncached media.
    setMemoryGalleries(memoryMap);
  };

  const pullCloud = async (background = false, fromNotice = false, adminHandoff = false) => {
    // Never replace an administrator's unpublished changes with the published copy.
    if (background && (publishLock557.current || mediaBusy558.current || restoreBusy558.current || cloudBusy || unpublishedEditsRef.current || isEditOpen || isShareOpen || aiOpen || selectedStopRef.current || document.hidden)) return;
    if (!cloudConfigured || cloudRequestRef.current || mediaBusy558.current || (restoreBusy558.current&&!adminHandoff)) return false;
    if (!background && unpublishedEditsRef.current) {setCloudStatus('尚有未發佈修改，請先登入管理員並發佈，避免覆蓋草稿。');return false;}
    cloudRequestRef.current = true;
    if (!background) { setCloudBusy(true); setCloudStatus('正在檢查雲端行程…'); }
    try {
      const snapshot = await cloudRead<CloudSnapshot | null>({action:'snapshot'});
      if(unpublishedEditsRef.current)return false;
      if (!snapshot) {
        if (!background) {
          setCloudUpdatedAt(''); setCloudPhotoIds({}); setCloudLoaded(true);
          setCloudStatus('雲端尚無行程，管理員可發佈目前台灣行程。');
        }
        return adminHandoff&&!latestCloudVersionRef.current;
      }
      const memoryRefs = snapshot.memoryGalleries || {};
      const ids = [...new Set([...Object.values(snapshot.galleries || {}).flat(), ...Object.values(memoryRefs).flat().map(item=>item.id)])];
      const sameVersion = Boolean(snapshot.updatedAt && snapshot.updatedAt === latestCloudVersionRef.current && published512.current && sameTrip557(snapshot.itinerary,published512.current) && stableJson557(snapshot.galleries??{})===stableJson557(publishedRefs557.current?.galleries??{}) && stableJson557(memoryRefs)===stableJson557(publishedRefs557.current?.memories??{}));
      const missing = ids.filter(id => !photoCacheRef.current[id]);
      if (sameVersion && missing.length === 0) {
        setCloudLoaded(true);
        if (!background) setCloudStatus('已是最新雲端行程。');
        return true;
      }
      const validated = validateItineraryData(snapshot.itinerary);
      if (!validated.ok) throw new Error(validated.error);
      // A warm cache must not be overwritten by an unchanged cloud response.
      if (!sameVersion) {
        if(published512.current&&latestCloudVersionRef.current)previousPublished5110.current={version:latestCloudVersionRef.current,trip:published512.current};
        if (background && !fromNotice && latestCloudVersionRef.current) setContentNotice(true);
        resetHistory512(validated.data);publishedRefs557.current={galleries:snapshot.galleries??{},memories:memoryRefs};itineraryRef.current=validated.data;setItinerary(validated.data);
        setCloudPhotoIds(snapshot.galleries || {});
        setCloudMemoryRefs(memoryRefs);
        setCloudUpdatedAt(snapshot.updatedAt || '');
        latestCloudVersionRef.current = snapshot.updatedAt || '';
        setCloudLoaded(true);
        // Persist only the published snapshot, never draft administrator edits.
        void savePublishedSnapshot(snapshot).catch(() => {});
      }
      const photoMap = { ...photoCacheRef.current };
      if (missing.length) {
        try { Object.assign(photoMap, await readCachedPhotos(missing)); }
        catch { /* Device storage might be disabled; cloud loading still works. */ }
      }
      if(unpublishedEditsRef.current)return false;
      photoCacheRef.current = photoMap;
      applyCloudPhotos(snapshot.galleries || {}, photoMap, memoryRefs);
      const uncached = ids.filter(id => !photoMap[id]);
      if (uncached.length && !background) setCloudStatus('正在載入新照片…');
      // Download only missing images. Download a few concurrently, not the whole library on every launch.
      for (let i = 0; i < uncached.length; i += 3) {
        const batch = uncached.slice(i, i + 3);
        await Promise.all(batch.map(async id => {
          try {
            const photo = await loadCloudPhoto(id);
            photoMap[id] = photo;
            void saveCachedPhoto(id, photo).catch(() => {});
          } catch { /* Leave any already cached images untouched. */ }
        }));
        if(unpublishedEditsRef.current)return false;
        photoCacheRef.current = { ...photoMap };
        applyCloudPhotos(snapshot.galleries || {}, photoMap, memoryRefs);
      }
      if (!background) {
        setCloudStatus(ids.every(id => photoMap[id]) ? '雲端行程及照片已同步。' : '行程已同步，部分照片未能載入。');
      }
      return true;
    } catch (error) {
      // Silent background failures must not interrupt or erase the last good copy.
      if (!background) setCloudStatus(error instanceof Error ? error.message : '同步失敗');
      return false;
    } finally {
      cloudRequestRef.current = false;
      if (!background) setCloudBusy(false);
    }
  };

  useEffect(() => {
    if (!cloudConfigured) return;
    let active = true;
    const boot = async () => {
      try {
        const cached = await readPublishedCache();
        if (active && cached) {
          const validated = validateItineraryData(cached.snapshot.itinerary);
          if (validated.ok) {
            resetHistory512(validated.data);publishedRefs557.current={galleries:cached.snapshot.galleries??{},memories:cached.snapshot.memoryGalleries??{}};itineraryRef.current=validated.data;setItinerary(validated.data);
            setCloudUpdatedAt(cached.snapshot.updatedAt);
            setCloudPhotoIds(cached.snapshot.galleries);
            setCloudMemoryRefs(cached.snapshot.memoryGalleries || {});
            latestCloudVersionRef.current = cached.snapshot.updatedAt;
            photoCacheRef.current = cached.photos;
            applyCloudPhotos(cached.snapshot.galleries, cached.photos, cached.snapshot.memoryGalleries || {});
            setCloudLoaded(true);
            setCloudStatus('已顯示手機儲存的行程，背景檢查更新。');
          }
        }
      } catch { /* IndexedDB can be disabled; continue with normal cloud fetch. */ }
      if (active) {
        bootReadyRef.current=true;
        lastBackgroundCheckRef.current = Date.now();
        // First launch still checks the cloud, silently if a stored copy exists.
        // Keep this request in the foreground when no local copy exists.
        await pullCloudRef.current(Boolean(latestCloudVersionRef.current));
        if(active)setBootChecked555(true);
      }
    };
    void boot();
    return () => { active = false; };
  }, []);

  // Opening the PWA, returning from another app, and returning online fetch
  // the latest published version automatically. The visible Reload button
  // remains a manual fallback. No need to reinstall or redeploy after edits.
  const pullCloudRef = React.useRef(pullCloud);
  pullCloudRef.current = pullCloud;
  const noticeBlocked=cloudBusy||isEditOpen||isShareOpen||aiOpen||!!selectedStop||unpublishedEditsRef.current;
  useEffect(()=>{
    if(!noticeId||noticeBlocked||!cloudConfigured||!isOnline||noticeUpdate||noticeError)return;
    let active=true;
    let waitTimer:number|undefined;
    const current=()=>active&&noticeIdRef.current===noticeId;
    const run=async()=>{
      if(!current())return;
      // Wait only for local readiness. Never poll the network after starting this notification.
      if(!bootReadyRef.current||noticeInFlight.current||cloudRequestRef.current||document.hidden){
        waitTimer=window.setTimeout(()=>void run(),700);return;
      }
      noticeInFlight.current=true;setNoticeLoading(true);
      try{
        const update=await cloudRead<PushUpdate|null>({action:'pushUpdate',updateId:noticeId});
        if(!current()||unpublishedEditsRef.current)return;
        // A foreground pull toggles cloudBusy, which cancels this very effect.
        // Use the existing guarded silent pull instead; keep the itinerary visible.
        const synced=await pullCloudRef.current(true,true);
        if(!current())return;
        if(!synced)throw Error('未能同步最新行程，請重試。');
        if(!update||!Array.isArray(update.items)||!update.items.length){setNoticeError('此通知已過期或沒有特定活動，已同步最新行程。');return;}
        setNoticeUpdate(update);
      }catch(e){if(current())setNoticeError(e instanceof Error?e.message:'未能讀取通知，請重試。');}
      finally{noticeInFlight.current=false;setNoticeLoading(false);}
    };
    void run();
    return()=>{active=false;if(waitTimer!==undefined)window.clearTimeout(waitTimer);};
  },[noticeId,noticeBlocked,cloudConfigured,isOnline,noticeUpdate,noticeError,noticeRetry]);
  useEffect(() => {
    if (!cloudConfigured || isEditOpen || isShareOpen || aiOpen || cloudBusy || !isOnline) return;
    const check = () => {
      if (document.hidden || unpublishedEditsRef.current || selectedStopRef.current || noticeIdRef.current) return;
      const now = Date.now();
      if (now - lastBackgroundCheckRef.current < 15000) return;
      lastBackgroundCheckRef.current = now;
      void pullCloudRef.current(true);
      void cloudRead<{updatedAt:string}>({action:'videoRevision'}).then(result=>{
        const version = result?.updatedAt || '';
        if (videoRevisionRef.current !== null && version && version !== videoRevisionRef.current) setContentNotice(true);
        videoRevisionRef.current = version;
      }).catch(()=>{});
    };
    const onVisible = () => { if (document.visibilityState === 'visible') check(); };
    const onPush = (event: MessageEvent) => { if (event.data?.type === 'WAYBOOK_PUSH_OPEN') {lastBackgroundCheckRef.current=0;check();} };
    navigator.serviceWorker?.addEventListener('message', onPush);
    window.addEventListener('focus', check);
    window.addEventListener('pageshow', check);
    window.addEventListener('online', check);
    document.addEventListener('visibilitychange', onVisible);
    const interval = window.setInterval(check, 120000);
    if(videoRevisionRef.current===null) void cloudRead<{updatedAt:string}>({action:'videoRevision'}).then(r=>{if(videoRevisionRef.current===null)videoRevisionRef.current=r?.updatedAt||'';}).catch(()=>{});
    return () => {
      navigator.serviceWorker?.removeEventListener('message', onPush);
      window.removeEventListener('focus', check);
      window.removeEventListener('pageshow', check);
      window.removeEventListener('online', check);
      document.removeEventListener('visibilitychange', onVisible);
      window.clearInterval(interval);
    };
  }, [cloudConfigured, adminToken, isEditOpen, isShareOpen, aiOpen, cloudBusy, isOnline]);

  const acceptAdmin555 = async (session:AdminSession,resumed=false) => {
      if(!session.accountKey){clearAdminSession();throw Error('請先更新正式版 Apps Script V5.1.3');}
      if(lastAdminAccount.current&&lastAdminAccount.current!==session.accountKey&&unpublishedEditsRef.current){clearAdminSession();throw Error('此頁有另一管理員的未發佈修改，請先重新載入再登入。');}
      lastAdminAccount.current=session.accountKey;setAdminAccount(session.accountKey);setAdminToken(session.token);setAdminExpiresAt(session.expiresAt);setAdminNotice('');
      setCloudStatus(resumed?'已恢復原有管理員登入（原到期時間不變）。':readRememberedAdmin()?'管理員已登入（有效 12 小時）。':'管理員已登入；此瀏覽器無法保留登入資料，重新整理後需重新登入。');
      // Restore only unpublished memory edits saved locally, not stale published images.
      try {
        const ids: string[] = JSON.parse(localStorage.getItem(pendingMemoryKey) || '[]');
        if (Array.isArray(ids) && ids.length) {
          const drafts = await readMemories();
          ids.forEach(id => editedMemoryIdsRef.current.add(id));
          setMemoryGalleries(current => {
            const next = {...current};
            ids.forEach(id=>{if(drafts[id]) next[id] = drafts[id];else if(!next[id]) next[id]=[];});
            return next;
          });
          unpublishedEditsRef.current = true;
          setCloudStatus('已登入；偵測到未發佈的本機回憶照片修改，請檢查後再發佈。');
        }
      } catch { /* Existing published copy is unaffected if local drafts cannot be loaded. */ }
  };
  const loginAdmin = async () => {
    if(adminAuthBusy555.current){setCloudStatus('正在驗證管理員登入，請稍候…');return;}
    adminAuthBusy555.current=true;
    try{const googleToken=await getGoogleIdToken(GOOGLE_CLIENT_ID);await acceptAdmin555(await startAdminSession(googleToken));}
    catch(error){setCloudStatus(error instanceof Error?error.message:'登入失敗');}
    finally{adminAuthBusy555.current=false;}
  };
  useEffect(()=>{
    if(!cloudConfigured||!bootChecked555||adminToken)return;
    let alive=true,lastAttempt=0;
    const check=async()=>{
      if(!alive||document.hidden||!navigator.onLine||adminAuthBusy555.current||!readRememberedAdmin()||Date.now()-lastAttempt<15000)return;
      lastAttempt=Date.now();adminAuthBusy555.current=true;
      setCloudStatus('正在驗證原有管理員登入…');
      try{const session=await resumeAdminSession();if(alive&&session)await acceptAdmin555(session,true);}
      catch(error){if(alive)setCloudStatus(readRememberedAdmin()?'暫時無法驗證原有管理員登入，網路恢復後將重試。':'管理員登入已失效，請重新登入。');}
      finally{adminAuthBusy555.current=false;}
    };
    void check();const resume=()=>{void check();};
    window.addEventListener('online',resume);window.addEventListener('focus',resume);window.addEventListener('pageshow',resume);document.addEventListener('visibilitychange',resume);
    const retry=window.setInterval(resume,30000);
    return()=>{alive=false;clearInterval(retry);window.removeEventListener('online',resume);window.removeEventListener('focus',resume);window.removeEventListener('pageshow',resume);document.removeEventListener('visibilitychange',resume);};
  },[cloudConfigured,bootChecked555,adminToken]);

  const logoutAdmin=()=>{
    if(routeSaveBusy559.current||publishLock557.current||mediaBusy558.current||restoreBusy558.current)return;
    if(unpublishedEditsRef.current&&!window.confirm('此裝置仍有未發佈修改，其他裝置不會看到。建議先發佈。仍要登出？'))return;
    const token=adminToken;
    if(token)void cloudWrite('adminLogout',{},token).catch(()=>{});
    expireAdmin('已登出管理員。');
  };
  const publishCloud = async (notifyFamily = false) => {
    if(routeSaveBusy559.current){setCloudStatus('交通仍在計算及儲存；請待完成後再發佈。');return;}
    if (!cloudConfigured || !adminToken || cloudBusy || cloudRequestRef.current || !cloudLoaded || !checkAdminEdit()) {setCloudStatus('目前無法發佈，請確認登入及同步狀態。');return;}
    if(cloudUpdatedAt&&published512.current&&publishedRefs557.current&&!editedGalleryIdsRef.current.size&&!editedMemoryIdsRef.current.size&&sameTrip557(itineraryRef.current,published512.current)&&stableJson557(cloudPhotoIds)===stableJson557(publishedRefs557.current.galleries)&&stableJson557(cloudMemoryRefs)===stableJson557(publishedRefs557.current.memories)){
      try{if(draftRaw558.current.key!==aiDraftKey||localStorage.getItem(aiDraftKey)!==draftRaw558.current.raw)throw Error('另一視窗已修改本機草稿');}catch(e){setCloudStatus('未發佈：'+String(e));return;}
      aiDraftDirtyRef.current=false;unpublishedEditsRef.current=false;setCloudStatus('沒有需要發佈的已儲存修改；未儲存的即時預覽不會發佈或通知。');return;
    }
    let intended:ItineraryData;
    try{
      if(draftRaw558.current.key!==aiDraftKey||localStorage.getItem(aiDraftKey)!==draftRaw558.current.raw)throw Error('另一視窗已修改本機草稿');
      const changed=!published512.current||!sameTrip557(itineraryRef.current,published512.current);
      intended=changed&&draftRaw558.current.raw!==null?verifyDraft558(localStorage,aiDraftKey,cloudUpdatedAt,itineraryRef.current,draftRaw558.current.raw):checkedTrip557(itineraryRef.current);
      if(changed&&published512.current&&draftRaw558.current.raw===null)throw Error('目前修改未儲存至本機，請先儲存');
      if(hasMedia558(mediaDraft558.current)){
        const local=parseMedia558(JSON.parse(draftRaw558.current.raw||'null')?.media);
        if(stableJson557(local)!==stableJson557(mediaDraft558.current))throw Error('本機媒體草稿不一致');
      }
    }catch(e){setCloudStatus('無法發佈：'+String(e));return;}
    const pending=intended.days.flatMap(savedRows557).filter(r=>r.route?.durationMinutes==null).length;
    if (!window.confirm('發佈後家人將看到已儲存的行程及相片。尚未確認儲存的即時預覽不會發佈。'+(pending?`\n尚有 ${pending} 段交通未儲存分鐘；可先返回「儲存交通安排」，或以待確認狀態發佈。`:'')+'\n確定發佈？'))return;
    publishLock557.current=true;
    setCloudBusy(true);
    const publishStarted=Date.now();let uploadedCount=0;
    if(uploadVersion555.current!==cloudUpdatedAt){uploadedPhotoRefs555.current.clear();uploadVersion555.current=cloudUpdatedAt;}
    const confirmedPhotoData:Record<string,string>={};
    setCloudStatus('正在準備已修改的行程及照片…');
    const uploadNewPhoto=async(dataUrl:string,kind:string)=>{
      const prior=uploadedPhotoRefs555.current.get(dataUrl);if(prior)return prior;
      setCloudStatus(`正在上傳新增${kind}（第 ${uploadedCount+1} 張）…`);
      const result=await cloudWrite<{fileId:string}>('uploadPhoto',{dataUrl},adminToken);
      if(!/^[a-zA-Z0-9_-]{10,120}$/.test(result?.fileId||''))throw Error('雲端未確認照片檔案 ID');
      uploadedPhotoRefs555.current.set(dataUrl,result.fileId);uploadedCount++;
      return result.fileId;
    };
    try {
      const activeStopIds = new Set(intended.days.flatMap(day => day.stops.map(stop => stop.id)));
      const remote: Record<string,string[]> = {};
      const itineraryOnly511=!!publishedRefs557.current&&!editedGalleryIdsRef.current.size&&!editedMemoryIdsRef.current.size&&!hasMedia558(mediaDraft558.current)&&
        stableJson557(cloudPhotoIds)===stableJson557(publishedRefs557.current.galleries)&&stableJson557(cloudMemoryRefs)===stableJson557(publishedRefs557.current.memories)&&
        Object.entries(photoGalleries).every(([id,photos])=>!activeStopIds.has(id)||!photos.length||!!cloudPhotoIds[id]?.length);
      if(itineraryOnly511)setCloudStatus('僅發佈行程 JSON・沿用現有照片及回憶參照…');
      // Retain existing cloud refs unless the admin explicitly edited this gallery.
      // A partially cached photo list must NEVER delete Drive references on publish.
      for (const [stopId, refs] of Object.entries(cloudPhotoIds)) {
        if (activeStopIds.has(stopId) && !editedGalleryIdsRef.current.has(stopId)) remote[stopId] = [...refs];
      }
      for (const [stopId, photos] of (itineraryOnly511?[]:Object.entries(photoGalleries))) {
        if (!activeStopIds.has(stopId) || (!editedGalleryIdsRef.current.has(stopId) && cloudPhotoIds[stopId])) continue;
        if (!photos.length) {delete remote[stopId]; continue;}
        remote[stopId] = [];
        for (const dataUrl of photos) {
          // Reuse unchanged cloud files; don't duplicate every photo on each publish.
          let photoId = (cloudPhotoIds[stopId] || []).find(id => cloudPhotoData[id] === dataUrl);
          // A copied event may reuse an image already uploaded under another stop.
          if (!photoId) photoId = Object.keys(cloudPhotoData).find(id => cloudPhotoData[id] === dataUrl);
          if (!photoId) {
            if (!dataUrl.startsWith('data:image/')) throw new Error('相片需要重新上傳，請使用上傳照片功能。');
            photoId=await uploadNewPhoto(dataUrl,'行程照片');
          }
          remote[stopId].push(photoId);
          confirmedPhotoData[photoId]=dataUrl;
        }
      }
      // Memory photo references are independent from reference/planning galleries.
      // Preserve unchanged remote IDs, including photos not yet loaded on this phone.
      const memoryRemote: Record<string,{id:string;caption:string}[]> = {};
      for (const [stopId, refs] of Object.entries(cloudMemoryRefs)) {
        if (activeStopIds.has(stopId) && !editedMemoryIdsRef.current.has(stopId)) memoryRemote[stopId] = [...refs];
      }
      for (const stopId of editedMemoryIdsRef.current) {
        if (!activeStopIds.has(stopId)) continue;
        memoryRemote[stopId] = [];
        for (const photo of (memoryGalleries[stopId] || [])) {
          let fileId = photo.id && photo.id.length >= 10 && photo.id.length <= 120 ? photo.id : '';
          if (!fileId && photo.src) fileId = Object.keys(cloudPhotoData).find(id => cloudPhotoData[id] === photo.src) || '';
          if (!fileId) {
            if (!photo.src.startsWith('data:image/')) throw new Error('回憶照片尚未準備好，請重新選擇照片。');
            fileId=await uploadNewPhoto(photo.src,'回憶照片');
          }
          memoryRemote[stopId].push({id:fileId,caption:photo.caption.slice(0,240)});
          if(photo.src.startsWith('data:image/'))confirmedPhotoData[fileId]=photo.src;
        }
      }
      setCloudStatus(`新增照片上傳完成（${uploadedCount} 張）；正在提交行程及照片參照…`);
      const result = await cloudWrite<{updatedAt:string;pushQueued?:boolean;verified?:boolean}>('publish', {itinerary:intended, galleries:remote, memoryGalleries:memoryRemote, expectedUpdatedAt:cloudUpdatedAt, notifyFamily}, adminToken);
      if(typeof result?.updatedAt!=='string'||!result.updatedAt)throw Error('雲端未提供發佈版本；已保留草稿，請先檢查雲端。');
      // The guarded backend reads the exact Drive bytes back while holding its write lock.
      // Older deployments do not supply this verified receipt, so keep the full client read-back.
      if(result.verified!==true){
        setCloudStatus('雲端已接收；正在回讀核對實際發佈資料…');
        const readBack=await cloudRead<CloudSnapshot|null>({action:'snapshot'});
        verifySnapshot557(readBack,result.updatedAt,intended,remote,memoryRemote);
      }
      setCloudUpdatedAt(result.updatedAt); setCloudPhotoIds(remote); setCloudMemoryRefs(memoryRemote);
      latestCloudVersionRef.current = result.updatedAt;
      resetHistory512(intended);publishedRefs557.current={galleries:remote,memories:memoryRemote};itineraryRef.current=intended;setItinerary(intended);unpublishedEditsRef.current = false;
      aiDraftDirtyRef.current=false;try{if(localStorage.getItem(aiDraftKey)===draftRaw558.current.raw){localStorage.removeItem(aiDraftKey);draftRaw558.current={key:aiDraftKey,raw:null};const stages=stageKeys558(mediaDraft558.current);mediaDraft558.current=emptyMedia558();for(const k of stages)void deleteStage558(k).catch(()=>{});}}catch{}
      editedGalleryIdsRef.current.clear();
      editedMemoryIdsRef.current.clear();
      try { localStorage.removeItem(pendingMemoryKey); } catch { /* Private mode */ }
      // Never infer a Drive ID from the index of a partially downloaded gallery.
      // Only the exact data associated with an edited/confirmed reference is added.
      const nextData={...cloudPhotoData,...photoCacheRef.current,...confirmedPhotoData};
      const changedData=Object.entries(confirmedPhotoData).filter(([id,photo])=>photoCacheRef.current[id]!==photo);
      photoCacheRef.current=nextData;
      setCloudPhotoData(nextData);
      void savePublishedSnapshot({version:1,updatedAt:result.updatedAt,itinerary:intended,galleries:remote,memoryGalleries:memoryRemote}).catch(()=>{});
      for(const [id,photo] of changedData)void saveCachedPhoto(id,photo).catch(()=>{});
      uploadedPhotoRefs555.current.clear();
      setCloudStatus(`發佈及雲端回讀核對成功！本次新增上傳 ${uploadedCount} 張，耗時 ${Math.round((Date.now()-publishStarted)/1000)} 秒。家人開啟 App 後會自動更新。` + (notifyFamily ? (result.pushQueued ? ' 已提交推播通知。' : ' 通知未能提交，可稍後在通知設定測試。') : ''));
    } catch (error) { setCloudStatus(error instanceof Error ? error.message : '發佈失敗'); }
    finally { publishLock557.current=false;setCloudBusy(false); }
  };

  const withMediaSave558=async(run:()=>Promise<void>)=>{
    if(!checkAdminEdit())throw Error('目前無法儲存照片；請確認登入及同步狀態');
    mediaBusy558.current=true;setMediaWorking558(true);
    try{await run();}catch(e){setCloudStatus('照片儲存失敗：'+String(e));throw e;}
    finally{mediaBusy558.current=false;setMediaWorking558(false);}
  };
  const commitMedia558=(next:MediaDraft558)=>{
    if(cloudConfigured)requireAdminSession(adminToken);
    const oldKeys=stageKeys558(mediaDraft558.current);
    if(!persistDraft557(itineraryRef.current,{past:past512.current,future:future512.current},next))throw Error('媒體草稿索引未儲存');
    const retained=stageKeys558(next);for(const k of oldKeys)if(!retained.has(k))void deleteStage558(k).catch(()=>{});
    unpublishedEditsRef.current=true;
  };
  const handleSaveMemories = async (stopId: string, items: MemoryPhoto[]) => withMediaSave558(async()=>{
    if(items.length>12)throw Error('每個活動最多 12 張回憶照片');
    if(!cloudConfigured){await writeMemories(stopId,items);}
    else{
      const id=await stageMedia558({kind:'memory',items});
      try{commitMedia558({...mediaDraft558.current,memories:{...mediaDraft558.current.memories,[stopId]:id}});}
      catch(e){void deleteStage558(id).catch(()=>{});throw e;}
    }
    editedMemoryIdsRef.current.add(stopId);unpublishedEditsRef.current=true;setMemoryGalleries(old=>({...old,[stopId]:items}));
    setCloudStatus('回憶照片儲存成功・尚未發佈。');
  });
  const handleSaveGallery = async (stopId: string, photos: string[]) => withMediaSave558(async()=>{
    if(photos.length>8)throw Error('每個活動最多 8 張照片');
    if(!cloudConfigured){await writeGallery(stopId,photos);}
    else{
      const id=await stageMedia558({kind:'gallery',items:photos});
      try{commitMedia558({...mediaDraft558.current,galleries:{...mediaDraft558.current.galleries,[stopId]:id}});}
      catch(e){void deleteStage558(id).catch(()=>{});throw e;}
    }
    editedGalleryIdsRef.current.add(stopId);unpublishedEditsRef.current=true;setPhotoGalleries(old=>({...old,[stopId]:photos}));
    setCloudStatus('照片儲存成功・尚未發佈。');
  });
  const handleCopyEventPhotos = (sourceId: string, newId: string) => {
    const originals=photoGalleries[sourceId]||[],refs=cloudPhotoIds[sourceId]||[],memoryItems=memoryGalleries[sourceId]||[],memoryRefs=cloudMemoryRefs[sourceId]||[];
    if(!originals.length&&!refs.length&&!memoryItems.length&&!memoryRefs.length)return;
    void withMediaSave558(async()=>{
      const next=structuredClone(mediaDraft558.current),created:string[]=[];
      try{
        if(cloudConfigured){
          if(next.galleries[sourceId])next.galleries[newId]=next.galleries[sourceId];
          else if(refs.length&&!editedGalleryIdsRef.current.has(sourceId))next.galleryRefs[newId]=[...refs];
          else if(originals.length){const k=await stageMedia558({kind:'gallery',items:originals});created.push(k);next.galleries[newId]=k;}
          if(next.memories[sourceId])next.memories[newId]=next.memories[sourceId];
          else if(memoryRefs.length&&!editedMemoryIdsRef.current.has(sourceId))next.memoryRefs[newId]=memoryRefs.map(x=>({...x}));
          else if(memoryItems.length){const k=await stageMedia558({kind:'memory',items:memoryItems});created.push(k);next.memories[newId]=k;}
          commitMedia558(next);
        }else{if(originals.length)await writeGallery(newId,originals);if(memoryItems.length)await writeMemories(newId,memoryItems);}
        if(next.galleryRefs[newId])setCloudPhotoIds(old=>({...old,[newId]:next.galleryRefs[newId]}));
        if(next.memoryRefs[newId])setCloudMemoryRefs(old=>({...old,[newId]:next.memoryRefs[newId]}));
        if(next.galleries[newId]||!cloudConfigured)editedGalleryIdsRef.current.add(newId);
        if(next.memories[newId]||!cloudConfigured)editedMemoryIdsRef.current.add(newId);
        if(originals.length)setPhotoGalleries(old=>({...old,[newId]:[...originals]}));
        if(memoryItems.length)setMemoryGalleries(old=>({...old,[newId]:memoryItems.map(x=>({...x}))}));
        unpublishedEditsRef.current=true;setCloudStatus('活動及複製的媒體資料已儲存・尚未發佈。');
      }catch(e){for(const k of created)if(!stageKeys558(mediaDraft558.current).has(k))void deleteStage558(k).catch(()=>{});throw e;}
    }).catch(e=>setCloudStatus('活動已儲存，但複製媒體失敗：'+String(e)));
  };

  const handleApplyItinerary = (nextData: ItineraryData, backupGalleryRefs?: Record<string,string[]>, backupMemoryRefs?: Record<string,{id:string;caption:string}[]>) => {
    if (!checkAdminEdit()||cloudBusy||cloudRequestRef.current) { setCloudStatus('目前無法匯入行程，請確認管理員及同步狀態。'); return false; }
    const media=structuredClone(mediaDraft558.current);
    for(const [id,refs] of Object.entries(backupGalleryRefs??{}))if(!cloudPhotoIds[id]?.length&&refs.length)media.galleryRefs[id]=refs;
    for(const [id,refs] of Object.entries(backupMemoryRefs??{}))if(!cloudMemoryRefs[id]?.length&&refs.length)media.memoryRefs[id]=refs;
    if(!persistDraft557(nextData,undefined,media))return false;
    unpublishedEditsRef.current = true;
    if (backupGalleryRefs) {
      // Restore references for events with no current media; never replace working
      // local photos or mappings supplied by the currently published snapshot.
      const additions: Record<string,string[]> = {};
      for (const [id, refs] of Object.entries(backupGalleryRefs)) {
        if (!cloudPhotoIds[id]?.length && refs.length) additions[id] = refs;
      }
      if (Object.keys(additions).length) {
        setCloudPhotoIds(current => ({...current, ...additions}));
        void (async () => {
          const additionalPhotos: Record<string,string> = {};
          for (const id of [...new Set(Object.values(additions).flat())]) {
            if (photoCacheRef.current[id]) continue;
            try {additionalPhotos[id] = await loadCloudPhoto(id);void saveCachedPhoto(id,additionalPhotos[id]).catch(()=>{});}
            catch { /* Keep original photos if references cannot be restored. */ }
          }
          const nextPhotos = {...photoCacheRef.current, ...additionalPhotos};
          photoCacheRef.current = nextPhotos;
          setCloudPhotoData(nextPhotos);
          setPhotoGalleries(current => {
            const merged = {...current};
            for (const [stopId, refs] of Object.entries(additions)) {
              if (!merged[stopId]?.length) merged[stopId] = refs.map(id => nextPhotos[id]).filter(Boolean);
            }
            return merged;
          });
        })();
      }
    }
    if (backupMemoryRefs) {
      const additions:Record<string,{id:string;caption:string}[]> = {};
      for (const [id,refs] of Object.entries(backupMemoryRefs)) {
        if (!cloudMemoryRefs[id]?.length && refs.length) additions[id] = refs;
      }
      if (Object.keys(additions).length) {
        setCloudMemoryRefs(current=>({...current,...additions}));
        // References are kept even if binary photo downloads are not yet available.
        setMemoryGalleries(current=>{
          const merged={...current};
          for(const [id,refs] of Object.entries(additions)) if(!merged[id]?.length) merged[id] = refs.map(r=>({id:r.id,src:photoCacheRef.current[r.id]||'',caption:r.caption}));
          return merged;
        });
      }
    }
    itineraryRef.current=nextData;aiDraftDirtyRef.current=true;setItinerary(nextData);
    setDayDirection(1);
    setSelectedDayIndex(0);
    setViewMode('timeline');
    setCloudStatus('儲存成功・匯入行程已確認・尚未發佈。');
    if (window.location.hash.startsWith('#trip=')) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
    return true;
  };

  // Motion trial: horizontal day swipe uses the same day selection and history as a day tab.
  const motionSwipeRef = React.useRef<{x:number;y:number}|null>(null);
  const motionSuppressClickUntil = React.useRef(0);
  const motionDaySwipe = (deltaX: number, deltaY: number) => {
    if (Math.abs(deltaX) < 85 || Math.abs(deltaX) < Math.abs(deltaY)*1.6) return;
    if (selectedStopRef.current || isEditOpen || isShareOpen) return;
    motionSuppressClickUntil.current=Date.now()+500;
    const next = selectedDayIndex + (deltaX < 0 ? 1 : -1);
    if (next < 0 || next >= itinerary.days.length) return;
    // DaySelector normally pushes this history on day-tab clicks; swipes must do the same.
    window.history.pushState({waybookNav:true,day:next,layer:'day'},'',window.location.href);
    handleSelectDay(next);
  };
  const dismissNotice=()=>{clearUpdateLink();setNoticeId('');setNoticeUpdate(null);setNoticeError('');setNoticeArrival('');};
  const goNotice=(change:PushChange)=>{
    if(noticeBlocked)return;
    const actualIndex=change.eventId&&change.type!=='deleted'?itinerary.days.findIndex(d=>d.stops.some(st=>st.id===change.eventId)):-1;
    const fallbackIndex=itinerary.days.findIndex(d=>d.date===change.dayDate);
    const index=actualIndex>=0?actualIndex:fallbackIndex>=0?fallbackIndex:Math.max(0,itinerary.days.findIndex(d=>d.dayNumber===change.dayNumber));
    const day=itinerary.days[index];if(!day){dismissNotice();return;}
    const eventId=actualIndex>=0?change.eventId:'';
    const group=day.optionalGroups?.find(g=>g.eventIds.includes(eventId));
    // Reveal a previously unselected option in the original plan, without editing confirmations.
    if(group?.selectedEventId&&group.selectedEventId!==eventId){setJourneyView('plan');setPlanPreview({});}
    else{setJourneyView('actual');setRoutePreview({});}
    setViewMode('timeline');handleSelectDay(index);
    window.history.replaceState({waybookNav:true,day:index,layer:'day'},'',window.location.href);
    setNoticeArrival('');setNoticeTarget({change,stopId:eventId,dayIndex:index,key:Date.now()});
    clearUpdateLink();setNoticeId('');setNoticeError('');
    if(noticeUpdate?.total===1)setNoticeUpdate(null); // Keep multi-event summary for the remaining updates.
  };
  useEffect(()=>{if(noticeUpdate?.items.length===1&&noticeUpdate.total===1&&!noticeBlocked)goNotice(noticeUpdate.items[0]);},[noticeUpdate,noticeBlocked]);
  useEffect(()=>{
    if(!noticeTarget)return;
    if(selectedDayIndex!==noticeTarget.dayIndex||viewMode!=='timeline'){setNoticeTarget(null);return;}
    const target=noticeTarget;let cancelled=false;let animation:Animation|undefined;let timer=0;
    const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const findCard=()=>Array.from(document.querySelectorAll<HTMLElement>('[data-waybook-stop-id]')).find(el=>el.dataset.waybookStopId===target.stopId);
    const findRoute=()=>Array.from(document.querySelectorAll<HTMLElement>('[data-waybook-route-to]')).find(el=>{try{return JSON.parse(el.dataset.waybookRouteTo||'[]').includes(target.stopId);}catch{return false;}});
    const run=()=>{
      if(cancelled)return;
      const card=findCard(),element=target.change.type==='route'?(findRoute()||card):card;
      if(!element){window.scrollTo({top:0,behavior:reduced?'auto':'smooth'});setContentNotice(true);setNoticeArrival(target.change.type==='deleted'?'有一項行程已移除。':target.change.type==='day'?'當日行程已更新。':'此活動已變更或移除，已前往相關日期。');setNoticeTarget(null);return;}
      element.scrollIntoView({block:'center',behavior:reduced?'auto':'smooth'});
      if(target.change.type==='memory'||target.change.type==='video'){
        timer=window.setTimeout(()=>{if(cancelled||selectedStopRef.current){setNoticeTarget(null);return;}const c=findCard(),st=itinerary.days[target.dayIndex]?.stops.find(x=>x.id===target.stopId);if(c&&st){setNotificationSection(target.change.type==='memory'?'memory':'video');openPostcard(st,c.getBoundingClientRect());}else setNoticeArrival('此活動已變更，請查看最新行程。');setNoticeTarget(null);},reduced?50:450);
      }else{
        const gold={outline:'2px solid rgba(195,164,93,0.95)',outlineOffset:'3px'};
        animation=element.animate(reduced?[gold,gold]:[gold,{...gold,offset:.8},{...gold,outline:'2px solid rgba(195,164,93,0)'}],{duration:5000,easing:'ease-out'});
        setNoticeArrival(pushChangeLabel[target.change.type]||'行程已更新');
        timer=window.setTimeout(()=>{setNoticeTarget(null);setNoticeArrival('');},5000);
      }
    };
    // Let the existing day transition finish before measuring the event card.
    timer=window.setTimeout(run,reduced?60:450);
    return()=>{cancelled=true;clearTimeout(timer);animation?.cancel();};
  },[noticeTarget,selectedDayIndex,viewMode]);
  const activeDay = itinerary.days[selectedDayIndex] ?? itinerary.days[0];
  const selectAiDate=(date:string)=>{const i=itineraryRef.current.days.findIndex(d=>d.date===date);if(i>=0){handleSelectDay(i);setRoutePreview({});setPlanPreview({});}};
  const updateManualTrip=(data:ItineraryData,skipAutoDate?:string)=>{
    if(!checkAdminEdit()||cloudBusy||cloudRequestRef.current){setCloudStatus('未儲存：請確認管理員登入或稍候同步完成。');return false;}
    const ids=data.days.flatMap(d=>d.stops.map(st=>st.id));const validation=validateItineraryData(data);if(new Set(ids).size!==ids.length||!validation.ok){window.alert(validation.ok?'活動 ID 重複，未套用。':validation.error);return false;}
    const timingKey=(d:ItineraryDay)=>JSON.stringify([d.stops.map(s=>[s.id,s.time,s.schedule,s.selectedFoodOptionId,s.foodOptions?.map(o=>[o.id,o.routes])]),d.optionalGroups,d.travelRoutes,d.pendingRouteModes]);
    const recovered=recoverConnections(itineraryRef.current,data,[...past512.current].reverse().concat(published512.current?[published512.current]:[]));
    const next={...recovered,days:recovered.days.map(d=>{const prior=itineraryRef.current.days.find(x=>x.date===d.date);return d.date!==skipAutoDate&&(aiAutoByDate[d.date]||d.stops[0]?.schedule?.departure)&&(!prior||timingKey(prior)!==timingKey(d))?scheduleManualDay(d).day:d;})};
    if(stableJson557(itineraryRef.current)===stableJson557(next)){setCloudStatus('沒有新的已儲存修改；即時交通預覽不會發佈。');return true;}
    if(!persistDraft557(next))return false;
    unpublishedEditsRef.current=true;aiDraftDirtyRef.current=true;itineraryRef.current=next;setItinerary(next);
    const selected=selectedStopRef.current;if(selected){const updated=next.days.flatMap(d=>d.stops).find(x=>x.id===selected.id);if(updated){selectedStopRef.current=updated;setSelectedStop(updated);}}
    return true;
  };
  const useHistory512=(action:'undo'|'redo'|'restore'|'recover')=>{
    if(!checkAdminEdit()||cloudBusy||cloudRequestRef.current||aiOpen)return;
    const current=itineraryRef.current,base=published512.current;
    let target:ItineraryData|undefined;
    if(action==='recover'){
      if(!base)return;target=recoverConnections(current,current,[base],true);
      if(JSON.stringify(target)===JSON.stringify(current)){setCloudStatus('沒有可安全恢復的原有交通。');return;}
      if(!window.confirm('恢復與上次發佈版本相符的缺失交通？不覆蓋現有交通。'))return;
    }else if(action==='restore'){
      if(!base||!window.confirm('還原上次發佈的行程？未發佈行程修改將撤銷；照片及回憶資料不會刪除。'))return;target=base;
    }else target=(action==='undo'?past512:future512).current.at(-1);
    if(!target||!validateItineraryData(target).ok)return;
    const ids=new Set(target.days.flatMap(d=>d.stops.map(s=>s.id)));
    if([...editedGalleryIdsRef.current,...editedMemoryIdsRef.current].some(id=>!ids.has(id))){window.alert('此操作會隱藏有未發佈照片或回憶的活動。請先備份及處理這些活動的媒體。');return;}
    const atBaseline=!!base&&sameTrip557(target,base);
    const history=nextHistory558(current,target,{past:past512.current,future:future512.current},action);
    // Always persist undo/redo even when the target equals the published baseline.
    if(!persistDraft557(target,history))return;
    bumpHistory512(n=>n+1);aiDraftDirtyRef.current=!atBaseline;unpublishedEditsRef.current=!atBaseline||!!editedGalleryIdsRef.current.size||!!editedMemoryIdsRef.current.size||(!!publishedRefs557.current&&(stableJson557(cloudPhotoIds)!==stableJson557(publishedRefs557.current.galleries)||stableJson557(cloudMemoryRefs)!==stableJson557(publishedRefs557.current.memories)));itineraryRef.current=target;setItinerary(target);
    setRoutePreview({});setPlanPreview({});setAiMounted(false);setSelectedStop(null);selectedStopRef.current=null;
    setCloudStatus(atBaseline?'儲存成功・已還原上次發佈的行程；復原／重做記錄已保存。':'儲存成功・復原／重做記錄已保存・尚未發佈。');
  };
  const applyManualDay=(before:ItineraryDay,after:ItineraryDay,skipAuto=false)=>{
    if(!canUseAi||!checkAdminEdit()||before.date!==after.date)throw Error('請先登入管理員');
    const latest=itineraryRef.current;if(JSON.stringify(latest.days.find(d=>d.date===before.date))!==JSON.stringify(before))throw Error('行程已變更，請重新確認');
    if(!updateManualTrip({...latest,days:latest.days.map(d=>d.date===before.date?after:d)},skipAuto?before.date:undefined))throw Error('目前無法儲存，請稍後重試');
    setCloudStatus('儲存成功・本機資料已確認・尚未發佈。請核實待確認交通。');
  };
  // The confirmation is one transaction: calculate against a candidate day, then commit it once.
  // A partial routing failure never loses the new event/location, and never invents a duration.
  const saveAndCalculate559=async (before:ItineraryDay,candidate:ItineraryDay,stopId:string,i:Mode,o:Mode,optionId?:string)=>{
    if(routeSaveBusy559.current||!checkAdminEdit())throw Error('已有交通儲存作業或登入未就緒，請稍後重試');
    const sameBefore=()=>JSON.stringify(itineraryRef.current.days.find(d=>d.date===before.date))===JSON.stringify(before)&&checkAdminEdit();
    if(!sameBefore())throw Error('行程已變更，請重新確認');
    routeSaveBusy559.current=true;setRouteSaving559(true);setCloudStatus('正在計算交通並準備儲存行程…');
    try{
      const result=await previewSavedLocation556(candidate,stopId,i,o,sameBefore,optionId);
      if(!sameBefore()||result.cancelled)throw Error('行程或登入已變更，未套用這次計算');
      const committed=commitCalculated559(candidate,result.calculated);
      applyManualDay(before,committed.day);
      setCloudStatus(`儲存成功・地點與 ${committed.count}/${result.total} 段交通已確認寫入行程 JSON・尚未發佈。${result.failures.length?' 未能計算 '+result.failures.length+' 段，仍待確認：'+result.failures.join('；'):''}`);
    }catch(e){setCloudStatus('未完成儲存：'+String(e));throw e;}
    finally{routeSaveBusy559.current=false;setRouteSaving559(false);}
  };
  const saveNewFood559=(before:ItineraryDay,candidate:ItineraryDay,mealId:string,optionId:string,i:Mode,o:Mode)=>saveAndCalculate559(before,candidate,mealId,i,o,optionId);
  const saveAndPreviewLocation556=(day:ItineraryDay,stopId:string,p:Place,q:string,i:Mode,o:Mode)=>saveAndCalculate559(day,saveManualPlace(day,stopId,p,q,i,o),stopId,i,o);
  const applyAiDay=(before:ItineraryDay,after:ItineraryDay,enableAuto=true)=>{
    if(!canUseAi||cloudBusy||cloudRequestRef.current||!checkAdminEdit()||before.date!==after.date)return false;
    const latest=itineraryRef.current;
    const current=latest.days.find(d=>d.date===before.date);
    if(!current||JSON.stringify(current)!==JSON.stringify(before))return false;
    const fixed=before.stops.filter(st=>st.schedule?.fixedStart);
    if(fixed.some(st=>!after.stops.some(n=>n.id===st.id&&n.time===st.time&&n.schedule?.fixedStart)))return false;
    const next={...latest,days:latest.days.map(d=>d.date===before.date?after:d)};
    const ids=next.days.flatMap(d=>d.stops.map(st=>st.id));
    if(new Set(ids).size!==ids.length||!validateItineraryData(next).ok)return false;
    if(!persistDraft557(next))return false;
    unpublishedEditsRef.current=true;aiDraftDirtyRef.current=true;itineraryRef.current=next;
    setItinerary(next);setAiAutoByDate(old=>({...old,[after.date]:enableAuto}));selectAiDate(after.date);
    setCloudStatus('儲存成功・AI 行程草稿已確認・尚未發佈給家人。');
    return true;
  };
  // A read-only projection of the saved plan: do not modify persisted confirmations.
  const baseDisplayDay = activeDay && journeyView==='plan' ? {...activeDay,optionalGroups:activeDay.optionalGroups?.map(g=>({...g,selectedEventId:null}))} : activeDay;
  const foodPreviewKey=JSON.stringify([journeyView,activeDay?.date]);
  const displayedPreview = journeyView==='plan'?planPreview:routePreview;
  const foodChoices=foodViewPreview[foodPreviewKey]??{};
  const previewOptions=Object.entries(foodChoices).flatMap(([stopId,optionId])=>{const option=baseDisplayDay?.stops.find(s=>s.id===stopId)?.foodOptions?.find(o=>o.id===optionId);return option?[{stopId,option}]:[];});
  const displayDay=baseDisplayDay?previewOptions.reduce((d,p)=>selectPreviewFood(d,p.stopId,p.option.id),baseDisplayDay):baseDisplayDay;
  const effectiveDisplayDay=displayDay?previewDay(displayDay,displayedPreview):undefined;
  const clearFoodPreview=(stopId?:string)=>setFoodViewPreview(old=>{const next={...old};if(stopId){const day={...next[foodPreviewKey]};delete day[stopId];next[foodPreviewKey]=day;}else delete next[foodPreviewKey];return next;});
  const showFoodPreview=(id:string|null)=>{
    if(!selectedStop)return;
    if(id===null){clearFoodPreview(selectedStop.id);return;}
    if(!activeDay?.stops.some(s=>s.id===selectedStop.id&&s.foodOptions?.some(o=>o.id===id)))return;
    setFoodViewPreview(old=>({...old,[foodPreviewKey]:{...old[foodPreviewKey],[selectedStop.id]:id}}));
    setViewMode('route');
  };
  const previewChoice = (ids:[string,string],id:string|null) => {
    if(!displayDay || (id!==null&&!ids.includes(id)) || displayDay.optionalGroups?.find(g=>g.eventIds[0]===ids[0])?.selectedEventId) return;
    const key=groupKey(displayDay,ids);
    (journeyView==='plan'?setPlanPreview:setRoutePreview)(old=>{const next={...old}; if(id)next[key]=id;else delete next[key];return next;});
  };
  const confirmChoice = (ids:[string,string],id:string|null) => {
    if(journeyView==='plan' || !checkAdminEdit() || !activeDay || (id!==null&&!ids.includes(id))) return;
    if(!window.confirm(id?'確認實際前往此行程？請發佈以同步給家人。':'解除已確認行程？請發佈以同步給家人。')) return;
    const key=groupKey(activeDay,ids);
    setRoutePreview(old=>{const next={...old};delete next[key];return next;});
    if(!updateManualTrip({...itineraryRef.current,days:itineraryRef.current.days.map((day,i)=>i===selectedDayIndex?{...day,optionalGroups:day.optionalGroups?.map(g=>g.eventIds[0]===ids[0]&&g.eventIds[1]===ids[1]?{...g,selectedEventId:id}:g)}:day)}))window.alert('未儲存備選活動，請重試。');
  };


  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-[#EDEBE6] sm:py-6 sm:px-4">
        <PaperGrainOverlay />
        <MapsActivityBubble />

        {adminNotice && <div role="alert" className="fixed top-2 left-1/2 -translate-x-1/2 z-[100] w-[min(92vw,460px)] rounded-xl bg-[#F4F2ED] shadow-lg ring-1 ring-black/10 p-3 text-xs text-[#5E5A52] flex items-start gap-2"><span className="flex-1">{adminNotice}</span><button type="button" aria-label="關閉提醒" onClick={()=>setAdminNotice('')}>✕</button></div>}
        {photoStorageError && <div className="p-3 bg-amber-100 text-amber-900 text-xs text-center">{photoStorageError}</div>}
        {quotaExceeded && (
          <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
            <span>
              Google Maps Platform quota reached. If you are the app owner, visit{' '}
              <a
                href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
                target="_blank"
                rel="noopener noreferrer"
                className="underline font-semibold text-amber-950 hover:text-amber-800"
              >
                maps developer site
              </a>{' '}
              for instructions to update your account.
            </span>
          </div>
        )}

        <div inert={aiOpen&&canUseAi} className="mx-auto w-full max-w-[480px] min-h-screen sm:min-h-[calc(100vh-3rem)] bg-[#EDEBE6] sm:rounded-[36px] sm:shadow-[0_14px_48px_rgba(26,26,26,0.09)] sm:ring-1 sm:ring-black/[0.07] flex flex-col">
          {!isOnline && (
            <div className="mx-4 mt-4 rounded-2xl bg-[#1F3FB0] px-3.5 py-2.5 text-xs font-medium text-white flex items-center gap-2">
              <WifiOff className="w-3.5 h-3.5 text-white/85 shrink-0" />
              <span>離線模式 — 目前顯示已儲存的行程資料。</span>
            </div>
          )}

          <main className="flex-1 px-4 pt-4 pb-10">
            <TripHeader
              trip={itinerary.trip}
              totalDays={itinerary.days.length}
              selectedDayDate={activeDay?.date}
              weather={weather}
              weatherLoading={weatherLoading}
              weatherError={weatherError}
              isOnline={isOnline}
              showAdminControls={isAdmin}
              soundEnabled={soundEnabled}
              onToggleSound={toggleSound}
              onOpenShareImport={() => setIsShareOpen(true)}
            />

            <ViewerIdentity />
            <AppUpdateBanner blocked={aiOpen || !!selectedStop || isEditOpen || isShareOpen || cloudBusy || mediaWorking558 || routeSaving559 || unpublishedEditsRef.current} canUpdate={()=>!aiOpen && !selectedStopRef.current && !isEditOpen && !isShareOpen && !cloudBusy && !mediaBusy558.current && !restoreBusy558.current && !routeSaveBusy559.current && !unpublishedEditsRef.current}/>
            {!isAdmin && contentNotice && <div role="status" className="mb-2 flex items-center justify-between gap-2 rounded-xl bg-[#F4F2ED] px-3 py-2 text-xs text-[#1F3FB0]">旅程資料已有更新。<button type="button" className="px-2 py-1" onClick={()=>setContentNotice(false)}>關閉</button></div>}
            {(noticeId||noticeError||noticeUpdate||noticeArrival)&&<section role="status" className="mb-3 rounded-xl bg-[#F4F2ED] ring-1 ring-black/10 p-3 text-xs text-[#5E5A52] space-y-2">
              <div className="flex items-center justify-between gap-2"><strong className="text-[#1A1A1A] text-sm">最新旅程動態</strong><button type="button" onClick={dismissNotice} aria-label="關閉更新通知">✕</button></div>
              {noticeArrival&&<p className="text-[#97702C]">{noticeArrival}</p>}
              {noticeBlocked?<p>請先完成或發佈修改、登出管理員並關閉活動詳情，再查看通知。</p>:noticeLoading?<p className="flex items-center gap-2" aria-live="polite"><span aria-hidden="true" className="inline-block h-3.5 w-3.5 shrink-0 animate-spin rounded-full border-2 border-current border-r-transparent motion-reduce:animate-none"/>正在同步最新旅程…</p>:noticeError?<><p>{noticeError}</p>{noticeId&&<button type="button" className="rounded-full bg-white px-3 py-2 text-[#1F3FB0]" onClick={()=>{setNoticeError('');setNoticeRetry(x=>x+1);}}>重試</button>}</>:noticeUpdate?<>
                <p>{noticeUpdate.total>noticeUpdate.items.length?`共 ${noticeUpdate.total} 項更新，顯示前 ${noticeUpdate.items.length} 項。`:`${noticeUpdate.total} 項旅程更新`}</p>
                {noticeUpdate.items.map((c,i)=>{const day=itinerary.days.find(d=>d.stops.some(st=>st.id===c.eventId))||itinerary.days.find(d=>d.date===c.dayDate);const st=day?.stops.find(st=>st.id===c.eventId);return <button key={i} type="button" onClick={()=>goNotice(c)} className="w-full rounded-lg bg-white/70 px-3 py-2 text-left"><span className="font-medium text-[#1A1A1A]">Day {day?.dayNumber||c.dayNumber} · {st?.title||day?.title||'旅程'}</span><span className="block mt-1">{pushChangeLabel[c.type]||'旅程已更新'}　›</span></button>;})}
              </>:noticeId?<p>{isOnline?'正在等待最新旅程…':'請連接網路後查看通知。'}</p>:null}
            </section>}
            <CloudPanel adminToken={isAdmin?adminToken:''} expiresAt={adminExpiresAt} onLogout={logoutAdmin} connected={cloudConfigured} isAdmin={!!adminToken&&isAdmin} status={cloudStatus} updatedAt={cloudUpdatedAt} busy={cloudBusy||mediaWorking558||routeSaving559} onLogin={loginAdmin} onLoad={pullCloud} onPublish={publishCloud} />
            <div data-sound-scope="days">
            <DaySelector
              days={itinerary.days}
              selectedDayIndex={selectedDayIndex}
              direction={dayDirection}
              onSelectDay={handleSelectDay}
            />
            </div>

            {isAdmin && <div className="flex justify-end mt-2 mb-2">
              <button type="button" disabled={cloudBusy||mediaWorking558||draftConflictVisible557||!!handoffError5110||!!(cloudConfigured&&aiDraftRestoreToken.current!==adminToken)} onClick={() => setIsEditOpen(v => !v)} className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold text-[#1F3FB0] bg-[#F4F2ED] ring-1 ring-black/10">
                <Pencil className="w-3.5 h-3.5" /> {isEditOpen ? '關閉編輯' : '編輯行程'}
              </button>
            </div>}
            {isAdmin && isEditOpen && canUseAi&&activeDay&&<DepartureSettings513 key={JSON.stringify(activeDay)} day={activeDay} onApply={(d,enabled)=>{try{applyManualDay(activeDay,d,true);setAiAutoByDate(old=>({...old,[d.date]:enabled}));}catch(e){window.alert(String(e));}}}/>}
            {isAdmin && isEditOpen && canUseAi&&activeDay&&<div className="rounded-xl bg-white p-3 text-xs space-y-2"><label className="flex items-center gap-2"><input type="checkbox" checked={!!aiAutoByDate[activeDay.date]||!!activeDay.stops[0]?.schedule?.departure} disabled={!!activeDay.stops[0]?.schedule?.departure} onChange={e=>{if(!checkAdminEdit())return;const enabled=e.target.checked;setAiAutoByDate(old=>({...old,[activeDay.date]:enabled}));if(enabled)applyManualDay(activeDay,scheduleManualDay(activeDay).day);}}/>啟用停留時間自動排程</label>{(aiAutoByDate[activeDay.date]||activeDay.stops[0]?.schedule?.departure)&&scheduleManualDay(activeDay).warnings.map((w,i)=><p key={i} className="text-amber-800">{w}</p>)}{<PendingRouteReview511 key={JSON.stringify(activeDay)} day={activeDay} currentDay={effectiveDisplayDay} onSave={next=>{try{applyManualDay(activeDay,next);return true;}catch(e){setCloudStatus(String(e));return false;}}}/>}</div>}
            {isAdmin && isEditOpen && <div className="rounded-xl bg-white p-3 text-xs space-y-2" data-history-revision={historyTick512}><div className="font-semibold">行程復原 · {unpublishedEditsRef.current?'尚未發佈':'已發佈'}</div><div className="flex flex-wrap gap-2"><button type="button" className="underline disabled:opacity-40" disabled={!past512.current.length||cloudBusy} onClick={()=>useHistory512('undo')}>↶ 復原</button><button type="button" className="underline disabled:opacity-40" disabled={!future512.current.length||cloudBusy} onClick={()=>useHistory512('redo')}>↷ 重做</button><button type="button" className="underline disabled:opacity-40" disabled={!published512.current||cloudBusy} onClick={()=>useHistory512('recover')}>恢復原有交通</button><button type="button" className="underline disabled:opacity-40" disabled={!published512.current||cloudBusy} onClick={()=>useHistory512('restore')}>還原至上次發佈版本</button></div><p>復原／重做會儲存至本機，重新開啟後可繼續（最多 30 步，依儲存空間保留；發佈成功後重設）。目前可復原 {past512.current.length} 步、重做 {future512.current.length} 步。僅復原行程，不刪除照片或回憶。</p></div>}
             {isAdmin&&handoffError5110&&<div role="alert" className="rounded-xl bg-white p-3 text-xs space-y-2"><p>{handoffError5110}</p><button type="button" className="underline" onClick={()=>{aiDraftRestoreToken.current='';handoffFailed5110.current=false;setHandoffError5110('');setHandoffRetry5110(n=>n+1);}}>重新確認雲端行程</button></div>}
             {isAdmin&&archiveKey5110&&!draftConflictVisible557&&<button type="button" className="text-xs underline mb-2" onClick={()=>void downloadConflict557(archiveKey5110)}>下載已保留的舊草稿</button>}
            {isAdmin&&draftConflictVisible557&&<div role="alert" className="rounded-xl bg-white p-3 text-xs space-y-2"><p>此裝置有較舊的草稿，與最新雲端版本不同。</p><button type="button" className="underline mr-3" onClick={archiveConflict5110}>保留舊草稿並使用最新行程</button><button type="button" className="underline mr-3" onClick={()=>void downloadConflict557()}>下載舊草稿備份</button><button type="button" className="underline" onClick={discardConflict557}>捨棄舊草稿</button></div>}
            {isAdmin&&isEditOpen&&activeDay&&<SavedRoutes557 key={activeDay.date} day={activeDay} onSave={next=>{try{if(itineraryRef.current.days.find(d=>d.date===activeDay.date)!==activeDay)throw Error('行程已變更');return updateManualTrip({...itineraryRef.current,days:itineraryRef.current.days.map(d=>d.date===activeDay.date?next:d)});}catch(e){setCloudStatus(String(e));return false;}}}/>}
            {isAdmin && isEditOpen && <ItineraryEditor data={itinerary} dayIndex={selectedDayIndex} onChange={data=>{if(itineraryRef.current!==itinerary){setCloudStatus('行程已變更，請重試。');return false;}return updateManualTrip(data);}}
               renderLocalTiming={(stop,day,update)=><TimingLocalEditor key={stop.id} stop={stop} day={day} active={!!aiAutoByDate[day.date]||!!day.stops[0]?.schedule?.departure} onChange={update}/>}
               renderLocalMaps={canUseAi?(stop,day)=>!stop.foodOptions?.length?<details className="rounded-xl bg-[#F4F2ED] p-2"><summary className="cursor-pointer text-xs font-semibold">Google Maps 地點與交通</summary><MapsLocalPanel key={JSON.stringify([stop.id,stop.mapQuery,day.stops,day.travelRoutes])} production day={day} stop={stop} onSaveProduction={(p,q,_n,i,o)=>saveAndPreviewLocation556(day,stop.id,p,q,i,o)}/></details>:null:undefined} onCopyEventPhotos={handleCopyEventPhotos} onEstimateRoutes={async stops => { if (!adminToken) throw new Error('請先以管理員身分登入'); return withMapsActivity('route',()=>cloudWrite<RoutePlanResponse>('routePlan', {stops}, adminToken)); }}
               photoEventIds={[...new Set([...Object.keys(cloudPhotoIds).filter(id => cloudPhotoIds[id]?.length), ...Object.keys(photoGalleries).filter(id => photoGalleries[id]?.length), ...Object.keys(cloudMemoryRefs).filter(id=>cloudMemoryRefs[id]?.length), ...Object.keys(memoryGalleries).filter(id=>memoryGalleries[id]?.length)])]}
               onPhoto={async (id, photo) => { try { await handleSaveGallery(id, [photo, ...(photoGalleries[id] ?? []).slice(1)]); return true; } catch { return false; } }} onClose={() => setIsEditOpen(false)} />}
            {(journeyView==='plan'||itinerary.days.some(day=>day.optionalGroups?.some(g=>g.selectedEventId)))&&<div className="mt-3 mb-2 flex justify-end"><label className="sr-only" htmlFor="journey-view">行程顯示模式</label><select id="journey-view" value={journeyView} onChange={e=>{setJourneyView(e.target.value==='plan'?'plan':'actual');setPlanPreview({});}} className="rounded-full bg-[#F4F2ED] ring-1 ring-black/10 px-3 py-2 text-xs text-[#5E5A52]"><option value="actual">實際旅程</option><option value="plan">原始行程</option></select></div>}
            {previewOptions.length>0&&<div className="mb-2 flex items-center gap-2 rounded-xl bg-[#E8ECFA] px-3 py-2 text-xs text-[#1F3FB0]" role="status"><span className="min-w-0 flex-1">餐廳預覽 · {previewOptions.map(p=>p.option.name).join("、")}（未確認）</span><button type="button" className="shrink-0 min-h-9 underline" onClick={()=>clearFoodPreview()}>取消預覽</button></div>}
            <ViewToggle mode={viewMode} onChange={setViewMode} />

            <div className="mt-5" style={{perspective:'1100px',touchAction:'pan-y pinch-zoom'}}
              onClickCapture={e=>{if(Date.now()<motionSuppressClickUntil.current){e.preventDefault();e.stopPropagation();}}}
              onTouchStartCapture={e=>{
                motionSuppressClickUntil.current=0;
                const el=e.target as HTMLElement;
                // Card buttons and cover images participate in day swipes; native controls and viewers do not.
                if(e.touches.length!==1 || e.touches[0].clientX<35 || el.closest('a,input,textarea,select,video,[contenteditable="true"],[role="slider"],[data-waybook-video-viewer],[data-waybook-event-viewer],[data-waybook-memory-photo-viewer],[role="dialog"],.overflow-x-auto')) {motionSwipeRef.current=null;return;}
                motionSwipeRef.current={x:e.touches[0].clientX,y:e.touches[0].clientY};
              }}
              onTouchEndCapture={e=>{
                const start=motionSwipeRef.current;motionSwipeRef.current=null;
                if(!start||e.changedTouches.length!==1)return;
                motionDaySwipe(e.changedTouches[0].clientX-start.x,e.changedTouches[0].clientY-start.y);
              }}
              onTouchCancelCapture={()=>{motionSwipeRef.current=null;}}>
              <AnimatePresence mode="wait" initial={false}>
                {activeDay && viewMode === 'timeline' && (
                  <motion.div
                    key={`timeline-${selectedDayIndex}-${activeDay.dayNumber}`}
                    initial={{ opacity: 0, x: dayDirection * 30, rotateY: dayDirection * -26, scale: 0.97 }}
                    animate={{ opacity: 1, x: 0, rotateY: 0, scale: 1 }}
                    exit={{ opacity: 0, x: dayDirection * -26, rotateY: dayDirection * 24, scale: 0.97 }}
                    transition={{ duration: 0.33, ease: TACTILE_EASE }}
                  >
                    {activeDay.stops.length === 0 ? (
                      <div className="rounded-3xl bg-[#F4F2ED] p-8 text-center shadow-sm ring-1 ring-black/[0.06]">
                        <p className="text-sm font-medium text-[#1A1A1A]">本日尚無行程站點</p>
                        <p className="mt-1 text-xs text-[#5E5A52]">
                          點擊上方 Share / Import 可生成或匯入行程。
                        </p>
                      </div>
                    ) : (
                      <BranchTimeline day={displayDay!} photos={photoGalleries} onSelect={openPostcard} preview={displayedPreview} onPreview={previewChoice} onConfirm={isAdmin&&journeyView==='actual'?confirmChoice:undefined}/>
                    )}
                    <DailyScrapbook key={activeDay.date} day={activeDay} memories={memoryGalleries} onSelect={openPostcard}/>
                  </motion.div>
                )}

                {activeDay && viewMode === 'route' && (
                  <motion.div
                    key={`route-${selectedDayIndex}-${activeDay.dayNumber}`}
                    initial={{ opacity: 0, x: dayDirection * 30, rotateY: dayDirection * -26, scale: 0.97 }}
                    animate={{ opacity: 1, x: 0, rotateY: 0, scale: 1 }}
                    exit={{ opacity: 0, x: dayDirection * -26, rotateY: dayDirection * 24, scale: 0.97 }}
                    transition={{ duration: 0.33, ease: TACTILE_EASE }}
                  >
                    {activeDay.optionalGroups?.length ? <BranchTimeline day={displayDay!} route preview={displayedPreview} onPreview={previewChoice} onConfirm={isAdmin&&journeyView==='actual'?confirmChoice:undefined}/> : <DayRouteView day={displayDay!} />}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </main>
        </div>

        <StopDetailSheet
          production
          localFoodAdder={canUseAi&&journeyView==='actual'&&selectedStop?.category==='Food'&&!selectedStop.schedule?.fixedStart?(()=>{const d=itinerary.days.find(d=>d.stops.some(s=>s.id===selectedStop.id));const st=d?.stops.find(s=>s.id===selectedStop.id);return d&&st?<details key={st.id} className="mt-3 rounded-xl bg-[#F4F2ED] p-2"><summary className="cursor-pointer text-sm font-semibold text-[#1F3FB0]">＋ 新增餐廳</summary><MapsLocalPanel key={JSON.stringify([st.id,d.stops,d.travelRoutes])} production food day={d} stop={st} onSaveProduction={async(p,q,n,i,o)=>{const id=crypto.randomUUID();const candidate=addManualFood(d,st.id,p,n,q,i,o,id);await saveNewFood559(d,candidate,st.id,id,i,o);}}/></details>:null;})():undefined}
          foodDay={effectiveDisplayDay?.stops.some(s=>s.id===selectedStop?.id)?effectiveDisplayDay:itinerary.days.find(d=>d.stops.some(s=>s.id===selectedStop?.id))}
          foodPreview={canUseAi&&journeyView==='actual'&&!!selectedStop}
          foodPreviewId={selectedStop?foodChoices[selectedStop.id]??null:null}
          onPreviewFood={selectedStop?.foodOptions?.length?showFoodPreview:undefined}
          onSelectFood={isAdmin&&journeyView==='actual' ? async (optionId)=>{
            if(!selectedStop||!checkAdminEdit()||aiFoodBusyRef.current)return;
            const stopId=selectedStop.id;
            const original=itineraryRef.current.days.find(d=>d.stops.some(s=>s.id===stopId));if(!original)return;
            aiFoodBusyRef.current=true;
            try {
              let next:ItineraryDay;let warnings:string[]=[];let usedAiPending=false;
              try{next=selectFoodOption(original,stopId,optionId);warnings=foodWarnings(next,stopId);}
              catch(error){
                const affected=Object.keys(original.pendingRouteModes??{}).some(k=>{try{return (JSON.parse(k) as string[]).includes(stopId);}catch{return false;}});
                if(!canUseAi)throw error;
                if(!affected){warnings=['餐廳交通尚未核實；請先在編輯行程設定交通或重新計算。'];}
                if(!window.confirm('部分交通待確認，是否查詢已選餐廳的相關路線？'))return;
                const result=await retrySelectedFood(original,stopId,optionId);
                const timed=scheduleDay(result.day);
                if(timed.warnings.some(w=>w.includes('固定時間衝突')))throw Error(timed.warnings.join('；'));
                const safe=productionCommit(original,timed.day);
                next=safe.day;usedAiPending=true;
                warnings=[...warnings,...result.failures,...(safe.pending?['部分交通資料仍待確認；所選餐廳可保存。']:[])];
              }
              if(!checkAdminEdit()||JSON.stringify(itineraryRef.current.days.find(d=>d.date===original.date))!==JSON.stringify(original))throw Error('行程已變更，請重新確認');
              if(!window.confirm(["確認餐廳？請發佈以同步給家人。",...warnings].join('\n')))return;
              if(!checkAdminEdit())return;
              if(usedAiPending){if(!applyAiDay(original,next))throw Error('行程已變更，請重新確認');}
              else{const updatedTrip={...itineraryRef.current,days:itineraryRef.current.days.map(d=>d.date===original.date?next:d)};if(!updateManualTrip(updatedTrip))throw Error('未儲存餐廳選擇，請重試');}
              if(selectedStopRef.current?.id===stopId){const updated=next.stops.find(s=>s.id===stopId)!;selectedStopRef.current=updated;setSelectedStop(updated);}
            }catch(e){window.alert(e instanceof Error?e.message:String(e));}finally{aiFoodBusyRef.current=false;}
          }:undefined}
          stop={selectedStop}
          gallery={selectedStop ? (photoGalleries[selectedStop.id] ?? []) : []}
          memoryPhotos={selectedStop ? (memoryGalleries[selectedStop.id] ?? []) : []}
          onSaveMemories={handleSaveMemories}
          onSaveGallery={handleSaveGallery}
          onGalleryTick={() => {
            void playUiSound('slide', soundEnabled);
          }}
          onMemorySound={(kind: UiSoundKind) => { void playUiSound(kind, soundEnabled); }}
          readOnly={!isAdmin}
          notificationSection={notificationSection}
          sourceRect={selectedSourceRef.current}
          onClose={closePostcard}
        />


        {canUseAi&&activeDay&&<>
          {!isEditOpen&&!isShareOpen&&!selectedStop&&!cloudBusy&&<button type="button" ref={aiBubble} aria-hidden={aiOpen} tabIndex={aiOpen?-1:0} aria-label="開啟 AI 行程助手" onClick={()=>{if(!checkAdminEdit())return;const r=aiBubble.current?.getBoundingClientRect();if(r)setAiOrigin(`${r.left+r.width/2}px ${r.top+r.height/2}px`);if(!aiMounted){setAiMounted(true);requestAnimationFrame(()=>requestAnimationFrame(()=>setAiOpen(true)));}else setAiOpen(true);}} className="fixed z-40 bottom-[max(1rem,env(safe-area-inset-bottom))] right-4 sm:right-[max(1rem,calc((100vw-480px)/2+1rem))] rounded-full bg-[#1F3FB0] text-white font-semibold px-5 py-3 shadow-lg">✦ AI 助手</button>}
          {aiMounted&&<div className="fixed inset-0 z-[110] bg-[#F5F3EF] motion-reduce:!transition-none" style={{clipPath:`circle(${aiOpen?'150vmax':'3vmax'} at ${aiOrigin})`,opacity:aiOpen?1:0.65,visibility:aiOpen?'visible':'hidden',pointerEvents:aiOpen?'auto':'none',transition:aiOpen?'clip-path 650ms cubic-bezier(.35,0,.2,1), opacity 350ms ease':'clip-path 520ms cubic-bezier(.4,0,.2,1), opacity 450ms ease, visibility 0s 520ms'}} role="dialog" aria-hidden={!aiOpen} inert={!aiOpen} aria-modal={aiOpen} aria-label="AI 行程助手">
            <AiLocalPanel key={adminAccount+':'+itinerary.trip.startDate+':'+itinerary.trip.title} production day={activeDay} tripDays={itinerary.days} tripKey={'production:'+itinerary.trip.startDate+':'+itinerary.trip.title+(adminAccount==='primary'?'':':'+adminAccount)} auto={!!aiAutoByDate[activeDay.date]||!!activeDay.stops[0]?.schedule?.departure} autoByDate={Object.fromEntries(itinerary.days.map(d=>[d.date,!!aiAutoByDate[d.date]||!!d.stops[0]?.schedule?.departure]))} onSelectDate={selectAiDate} onClose={()=>setAiOpen(false)} onViewItinerary={(date,id)=>{selectAiDate(date);setJourneyView('actual');setViewMode('timeline');setAiOpen(false);setAiHighlight(id??null);}} onApply={applyAiDay}/>
          </div>}
        </>}
        <ShareImportSheet
          isOpen={isAdmin && isShareOpen && !mediaWorking558}
          currentTrip={itinerary}
          onClose={() => setIsShareOpen(false)}
          onApplyItinerary={handleApplyItinerary}
          cloudGalleryReferences={cloudPhotoIds}
          cloudMemoryReferences={cloudMemoryRefs}
          galleryEventIds={Object.keys(photoGalleries).filter(id => photoGalleries[id]?.length)}
          readOnly={!isAdmin}
        />
      </div>
    </MotionConfig>
  );
}
