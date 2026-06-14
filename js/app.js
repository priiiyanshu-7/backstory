"use strict";
/* Flow Docs v2 — map-first handoff tool.
   Model: screens are reusable nodes; transitions are first-class edges
   (authored once, so "reached from" is derived); screens carry multiple
   category tags; named journeys can be filtered by category in the map.
   Storage: artifact shared storage when hosted in Claude, else localStorage. */

const ART=(typeof window!=="undefined"&&window.storage&&typeof window.storage.get==="function");
const HOSTED=(typeof location!=="undefined"&&(location.protocol==="http:"||location.protocol==="https:"));
let apiUp=null; // null=unknown, true=backend live, false=fell back to local
const mem={}; const lsKey=(k,s)=>"gd_ls:"+(s?"s:":"p:")+k;
function lsGet(k,sh){ try{const v=localStorage.getItem(lsKey(k,sh));return v==null?null:v;}catch(e){return mem[lsKey(k,sh)]!=null?mem[lsKey(k,sh)]:null;} }
function lsSet(k,s,sh){ try{localStorage.setItem(lsKey(k,sh),s);return true;}catch(e){mem[lsKey(k,sh)]=s;return true;} }
async function apiGet(k){ const r=await fetch("/api/store?op=get&key="+encodeURIComponent(k)); if(!r.ok) throw new Error("api"); const j=await r.json(); return j.value==null?null:j.value; }
async function apiSet(k,s){ const r=await fetch("/api/store",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({op:"set",key:k,value:s})}); if(!r.ok) throw new Error("api"); }
async function apiDel(k){ const r=await fetch("/api/store",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({op:"delete",key:k})}); if(!r.ok) throw new Error("api"); }
const useApi=()=>!ART&&HOSTED&&apiUp!==false;
const store={
  async get(k,sh){
    if(ART){ try{const r=await window.storage.get(k,sh);return r?r.value:null;}catch(e){return null;} }
    if(sh && useApi()){ try{const v=await apiGet(k); apiUp=true; return v;}catch(e){ apiUp=false; } }
    return lsGet(k,sh);
  },
  async set(k,v,sh){ const s=typeof v==="string"?v:JSON.stringify(v);
    if(ART){ try{await window.storage.set(k,s,sh);return true;}catch(e){return false;} }
    if(sh && useApi()){ try{ if(s==="") await apiDel(k); else await apiSet(k,s); apiUp=true; return true; }catch(e){ apiUp=false; } }
    return lsSet(k,s,sh);
  }
};
const SHARED=true,PRIVATE=false;
function storeMode(){ return ART?"artifact":(apiUp===true?"backend":"local"); }
const jget=async(k,s)=>{const v=await store.get(k,s);if(v==null)return null;try{return JSON.parse(v);}catch(e){return v;}};

const M={ view:"home", index:null, proj:null, comments:{}, people:[], me:{name:"",email:""}, prefs:{mode:"edit",lastProject:null},
  cur:null, mode:"edit", viewMode:"flow", search:"", drawerOpen:false, drawerTab:"spec", navOpen:false, filterCat:"all", filterStatus:"all", drag:null };

const CAT_COLORS=["#2F6BDE","#5C6E91","#3E8A8A","#5E8C6A","#9B6A9E","#4F86C6","#6E8B3D","#A85B7A","#5BA3A3","#7A6FB0"];
const TYPES={ action:{label:"User action",short:"User",color:"#2F6BDE",dash:"",ic:"M6 3l13 8-5.5 1.5L11 19z"}, system:{label:"System / async",short:"System",color:"#5C6E91",dash:"",ic:"M4 12a8 8 0 0 1 13.7-5.7 M18 4v4h-4 M20 12a8 8 0 0 1-13.7 5.7 M6 20v-4h4"}, error:{label:"Error / edge case",short:"Error",color:"#BC4A3C",dash:"",ic:"M12 4l9 15H3z M12 10v4 M12 16.6v.01"}, navigation:{label:"Back / navigation",short:"Back",color:"#8A887E",dash:"5 4",ic:"M14 6l-6 6 6 6"} };
function typeOf(t){ return TYPES[t]||TYPES.action; }
function typeIcon(t){ const ty=typeOf(t); return `<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="${ty.color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ty.ic.split(" M").map((p,i)=>`<path d="${i?"M"+p:p}"/>`).join("")}</svg>`; }
function catColor(catId){ const i=(M.proj.categories||[]).findIndex(c=>c.id===catId); return CAT_COLORS[(i<0?0:i)%CAT_COLORS.length]; }
const STATUS=[{id:"idea",label:"Idea",color:"#8C8A80",soft:"#F0EEE6"},{id:"design",label:"In design",color:"#5C6E91",soft:"#E8EBF2"},{id:"ready",label:"Ready for dev",color:"#B07D2E",soft:"#F6ECD6"},{id:"built",label:"Built",color:"#4F7D60",soft:"#E4EFE7"}];
function statusColor(id){const s=STATUS.find(x=>x.id===id);return s?s.color:"#B6B0A2";}
function statusSoft(id){const s=STATUS.find(x=>x.id===id);return s?s.soft:"#F1EFE8";}
function statusLabel(id){const s=STATUS.find(x=>x.id===id);return s?s.label:"";}

/* ---------- seed (v2) ---------- */
function seedProject(){
  const categories=[
    {id:"entry",name:"Entry Points"},{id:"onboarding",name:"Onboarding"},{id:"upload",name:"Upload"},
    {id:"validation",name:"Validation Errors"},{id:"parsing",name:"Parsing"},{id:"preview",name:"Preview"},
    {id:"import",name:"Import"},{id:"completion",name:"Completion"},{id:"cancel",name:"Cancel"},
    {id:"postimport",name:"Post-Import"},{id:"notifications",name:"Notifications"}];
  const sc=(id,name,tags,phase,purpose="",rules=[],cases=[],entries=[],figmaUrl=null)=>({id,name,tags,phase,status:"",purpose,rules,cases,entries,figmaUrl,pos:null});
  const screens={};
  [
    sc("S01","+ Button Sheet — Idle",["entry"],"Idle","Bottom sheet with three rows. Row 3 (Bulk Import) highlighted with a blue border.",["Never hide row 3, even when an import is running. The muted state lives in S02."],[],[{trigger:"tap + button"}],"https://www.figma.com/design/npvQX5MC3miq0wTx69BPYP/Demo?node-id=61-60641&t=VhCfgstVeO5Wyd70-1"),
    sc("S02","+ Button Sheet — Import Running",["entry"],"Parsing","Row 3 muted with a spinner. Still tappable — routes to the in-progress screen.",[],[],[{trigger:"tap + during import"}]),
    sc("S03","Profile Settings",["entry"],"Idle","'Bulk Import from Instagram' row highlighted blue.",[],[],[{trigger:"open profile settings"}]),
    sc("S04","Guide — Step 1 (Typical)",["onboarding"],"Idle","Template for steps 1–7 of the 9-step carousel.",["Primary CTA opens Instagram via PIP — never a web URL or in-app browser."],[]),
    sc("S05","Guide — Step 8 (Critical Warning)",["onboarding"],"Idle"),
    sc("S06","Guide — Step 9 (Wait)",["onboarding"],"Idle"),
    sc("S07","PIP Video Active",["onboarding"],"Idle"),
    sc("S08","File Upload — File Picker",["upload"],"Idle"),
    sc("S09","Upload — Large File Warning",["upload"],"Idle","",[],["Triggered when export ZIP exceeds the size threshold."]),
    sc("S10","Validation — file_too_large",["validation"],"Idle"),
    sc("S11","Validation — no_instagram_structure",["validation"],"Idle"),
    sc("S12","Validation — unrecognised_file_type",["validation"],"Idle"),
    sc("S13","Validation — file_corrupt",["validation"],"Idle"),
    sc("S14","Parsing — In Progress",["parsing"],"Parsing"),
    sc("S15","Parsing — Complete",["parsing"],"Parsing"),
    sc("S16","Preview — Default (Nothing Selected)",["preview"],"Preview"),
    sc("S17","Preview — Selections Made",["preview"],"Preview"),
    sc("S18","Import — In Progress",["import"],"Importing"),
    sc("S19","Import — Re-opened While Running",["import"],"Importing"),
    sc("S20","Completion — Full Success",["completion"],"Complete"),
    sc("S21","Completion — Partial Success",["completion"],"Complete"),
    sc("S22","Completion — Full Error",["completion"],"Complete"),
    sc("S23","Cancel — Confirmation Sheet",["cancel"],"Idle"),
    sc("S24","After Rollback — Saves + Toast",["cancel"],"Idle"),
    sc("S25","Vaults — 'Imported from IG'",["postimport"],"Idle"),
    sc("S26","Collection — Card View",["postimport"],"Idle"),
    sc("S27","Collection — List View",["postimport"],"Idle"),
    sc("S28","Notification — Parsing",["notifications"],"Parsing","",[],[],[{trigger:"push notification"}]),
    sc("S29","Notification — Importing",["notifications"],"Importing"),
    sc("S30","Notification — Complete",["notifications"],"Complete"),
    sc("S31","Notification — Error",["notifications"],"Complete"),
  ].forEach(s=>screens[s.id]=s);
  Object.keys(screens).forEach(id=>{ const n=+id.slice(1); screens[id].status = n<=9?"ready":(n<=17?"design":"idea"); });
  const T=[];
  const t=(from,to,trigger,type)=>T.push({id:"t"+T.length,from,to,trigger,type});
  t("S01","S04","tap Bulk Import row","action");
  t("S03","S04","tap IG row","action");
  t("S03","S18","import already running","system");
  t("S02","S14","tap running row","action");
  t("S28","S14","tap notification","action");
  t("S04","S07","Open Instagram","action");
  t("S04","S08","Upload export file","action");
  t("S08","S09","file > 50 MB","system");
  t("S08","S10","file_too_large","error");
  t("S08","S11","no_instagram_structure","error");
  t("S08","S12","unrecognised_file_type","error");
  t("S08","S13","file_corrupt","error");
  t("S08","S14","valid file → parse","system");
  t("S09","S14","proceed anyway","action");
  t("S14","S15","parse complete","system");
  t("S15","S16","show preview","system");
  t("S16","S17","make selection","action");
  t("S17","S18","Import selected","action");
  t("S18","S20","0 failures","system");
  t("S18","S21","partial success","system");
  t("S18","S22","all failed","error");
  t("S18","S19","re-open while running","navigation");
  t("S18","S23","tap Cancel","action");
  t("S23","S24","confirm rollback","system");
  t("S20","S25","view in Vaults","navigation");
  return { id:"glide-bulk-import",name:"Glide — Bulk Import",version:"v1.4",schema:2,categories,screens,
    order:Object.keys(screens),phases:["Idle","Parsing","Preview","Importing","Complete"],
    transitions:T,
    matrix:{cols:["+ Button","Notification card","Profile settings"],rows:{
      "Idle":["Active CTA","Not shown","Active CTA"],
      "Parsing":["Muted + spinner","Shown, indeterminate","Muted + spinner"],
      "Preview":["Muted + spinner","Shown, not dismissible","Muted + spinner"],
      "Importing":["Muted + spinner","Shown, determinate","Muted + spinner"],
      "Complete":["Active CTA","Shown, dismissible","Active CTA"]}},
    updatedAt:Date.now() };
}

/* ---------- demo: minimal WhatsApp, as a designer would hand it off ---------- */
function seedWhatsApp(){
  const categories=[
    {id:"onboarding",name:"Onboarding"},{id:"chats",name:"Chats"},{id:"conversation",name:"Conversation"},
    {id:"media",name:"Media & Attach"},{id:"calls",name:"Calls"},{id:"settings",name:"Settings"},{id:"system",name:"System & States"}];
  const sc=(id,name,tags,phase,status,purpose="",rules=[],cases=[],entries=[])=>({id,name,tags,phase,status,purpose,rules,cases,entries,figmaUrl:null,pos:null});
  const screens={};
  [
    sc("W01","Welcome / Splash",["onboarding"],"Registration","built","First launch. App logo, a one-line privacy promise, and a single 'Agree & Continue' button with inline links to Terms and Privacy Policy.",["Block progress until Terms are accepted.","If the device already has a valid session, skip everything and open Chats."],[],[{trigger:"app launch — first run"}]),
    sc("W02","Phone Number",["onboarding"],"Registration","built","Country-code picker plus phone field. Validates format before enabling Next.",["Disable Next until a plausible number is entered.","Pre-fill country code from SIM / locale."],["Invalid format → inline error beneath the field, Next stays disabled."]),
    sc("W03","OTP Verification",["onboarding"],"Registration","built","Six auto-advancing digit inputs. Auto-reads the SMS code where the platform allows it.",["Resend is disabled for 60s, shown as a live countdown.","Auto-submit the moment the 6th digit lands."],["Wrong code → fields shake and clear, error text appears.","Resend attempts exhausted → offer a 'Call me instead' fallback."]),
    sc("W04","Profile Setup",["onboarding"],"Registration","ready","Display name (required) and an optional photo. This is the identity other users see.",["Name is required, 1–25 characters."],[]),
    sc("W05","Permissions Primer",["onboarding"],"Registration","ready","An app-level explanation of why Contacts and Notifications are useful, shown BEFORE the OS permission dialogs.",["Always show this primer before the system prompt — never trigger the OS dialog cold.","If contacts are denied, the app must still work — fall back to manual number entry."],["Contacts denied → New Chat exposes a manual 'enter a number' row."]),
    sc("W06","Chats List",["chats"],"Online","ready","Home screen. Conversations sorted by latest activity, a search field, a new-chat FAB, and bottom tabs (Chats / Calls / Settings).",["Sort by last-message timestamp, descending; pinned chats float to the top.","Per-row unread badge, mirrored as a count on the Chats tab.","Swipe a row for quick archive / mute."],[],[{trigger:"app launch — registered"},{trigger:"tap a message notification"}]),
    sc("W07","Chats — Empty State",["chats"],"Online","design","Shown only when the user has zero conversations: a friendly illustration and 'Tap + to start chatting.'",[],[],[{trigger:"first run, no chats yet"}]),
    sc("W08","New Chat — Contact Picker",["chats"],"Online","design","Searchable list from the address book, split into 'Contacts on WhatsApp' and an invite section for everyone else.",["Show an Invite row for contacts not on the app.","Honour denied contacts permission with a manual-entry row."],[]),
    sc("W09","Conversation — Empty",["conversation"],"Online","design","A freshly opened chat with no messages. Composer is focused and the end-to-end-encryption notice sits centred above it.",[],[]),
    sc("W10","Conversation — Active",["conversation"],"Online","design","The message thread: sent/received bubbles, timestamps, delivery ticks, a header (avatar, name, voice + video call icons) and a composer with attach and mic.",["Ticks: sent = 1 grey, delivered = 2 grey, read = 2 blue (only if read receipts are on).","Composer swaps mic ↔ send depending on whether the field has text.","Insert day separators between calendar dates."],["Send fails → red exclamation on the bubble with tap-to-retry.","Contact is blocked → composer replaced with 'You can no longer message this contact.'"]),
    sc("W11","Attachment Sheet",["media"],"Online","idea","Bottom sheet over the conversation: Camera, Gallery, Document, Location, Contact.",[],[]),
    sc("W12","Image Preview & Send",["media"],"Online","idea","The chosen image full-screen with an optional caption field and a send button showing the recipient.",["Caption is optional.","Send returns to the conversation with the image already in the thread as 'uploading'."],[]),
    sc("W13","Voice Message — Recording",["media"],"Online","idea","Hold-to-record overlay: live waveform, elapsed time, and slide-to-cancel.",["Release to send; slide left to cancel.","Swipe up to lock hands-free recording."],["Mic permission denied → primer, then the system prompt."]),
    sc("W14","Contact Info",["conversation"],"Online","idea","The other person's profile: avatar, about line, shared media, mute, block, and the encryption detail.",[],[]),
    sc("W15","Calls Tab",["calls"],"Online","idea","A list of recent calls with missed / incoming / outgoing icons and a button to start a new call.",[],[]),
    sc("W16","Outgoing Call",["calls"],"Online","idea","Connecting → ringing → in-call, with mute, speaker, video-toggle and end controls.",[],["Callee unreachable → 'Tap to call back', no voicemail."]),
    sc("W17","Settings",["settings"],"Online","ready","Profile header at the top, then Account, Privacy, Chats, Notifications, Storage and Help.",[],[]),
    sc("W18","Search",["chats"],"Online","idea","Global search across chat names and message contents, grouped by Chats and Messages.",[],[]),
    sc("W19","Connecting / Offline Banner",["system"],"Offline","ready","NOT a standalone screen — a thin banner under the header on Chats and Conversation reading 'Connecting…' or 'Waiting for network'.",["Banner is non-blocking: let the user keep composing.","Queue outgoing messages and show a clock tick until they send.","Auto-dismiss the instant the connection returns."],[],[{trigger:"connection lost"}]),
  ].forEach(s=>screens[s.id]=s);
  const T=[]; const t=(from,to,trigger,type)=>T.push({id:"t"+T.length,from,to,trigger,type});
  t("W01","W02","first launch → register","system");
  t("W01","W06","already registered","system");
  t("W02","W03","tap Next → send code","action");
  t("W03","W04","code verified","system");
  t("W03","W02","edit number","navigation");
  t("W04","W05","tap Next","action");
  t("W05","W06","allow & continue","action");
  t("W06","W08","tap new-chat FAB","action");
  t("W06","W10","tap a conversation","action");
  t("W06","W15","tap Calls tab","navigation");
  t("W06","W17","tap Settings tab","navigation");
  t("W06","W18","tap search","action");
  t("W06","W19","connection lost","system");
  t("W07","W08","tap + to start","action");
  t("W08","W09","pick a contact","action");
  t("W09","W10","send first message","system");
  t("W10","W11","tap attach +","action");
  t("W11","W12","choose a photo","action");
  t("W12","W10","tap send","action");
  t("W10","W13","hold the mic","action");
  t("W13","W10","release → send","action");
  t("W10","W14","tap the header","action");
  t("W10","W19","connection lost","system");
  t("W14","W16","tap call","action");
  t("W15","W16","tap a call button","action");
  t("W18","W10","tap a result","action");
  t("W17","W14","open your profile","navigation");
  return { id:"whatsapp-mvp",name:"WhatsApp — MVP (Demo)",version:"v0.1",schema:2,categories,screens,
    order:Object.keys(screens),phases:["Registration","Online","Connecting","Offline"],
    transitions:T,
    matrix:{cols:["Chats list","Conversation","Composer"],rows:{
      "Online":["Live, sorted by recency","Bubbles + ticks update live","Mic / send ready"],
      "Connecting":["'Connecting…' banner shown","Banner under header, history visible","Typing allowed, sends queue"],
      "Offline":["'Waiting for network' banner","Read-only feel, queued sends","Compose allowed, clock ticks"]}},
    updatedAt:Date.now() };
}

/* ---------- migration v1 -> v2 ---------- */
function migrate(p){
  if(p.schema>=2) return p;
  p.categories=p.flows||p.categories||[];
  p.transitions=p.transitions||[];
  let n=0; const seen=new Set();
  const add=(from,to,trigger,type)=>{ const k=from+"|"+to+"|"+(trigger||""); if(seen.has(k))return; seen.add(k); p.transitions.push({id:"t"+(n++),from,to,trigger:trigger||"",type:type||"action"}); };
  Object.values(p.screens).forEach(s=>{
    s.tags = s.tags || (s.flowId?[s.flowId]:[]);
    s.entries=s.entries||[]; s.cases=s.cases||[]; s.status=s.status||""; if(s.pos===undefined) s.pos=null;
    (s.to||[]).forEach(l=>add(s.id,l.s,l.when,"action"));
    (s.from||[]).forEach(l=>{ if(l.s==="__entry") s.entries.push({trigger:l.when||"entry"}); else add(l.s,s.id,l.when,"action"); });
    delete s.from; delete s.to; delete s.flowId;
  });
  delete p.flows; p.schema=2; return p;
}

/* ---------- persistence ---------- */
let saveTimer=null,idxTimer=null;
function queueSaveProject(){ clearTimeout(saveTimer); saveTimer=setTimeout(()=>{M.proj.updatedAt=Date.now();store.set("gd:proj:"+M.proj.id,M.proj,SHARED);touchIndex();},500); }
async function saveProjectNow(){ clearTimeout(saveTimer); M.proj.updatedAt=Date.now(); await store.set("gd:proj:"+M.proj.id,M.proj,SHARED); touchIndex(); }
function touchIndex(){ const e=M.index.projects.find(p=>p.id===M.proj.id); if(e){e.name=M.proj.name;e.version=M.proj.version;e.updatedAt=M.proj.updatedAt;e.screens=Object.keys(M.proj.screens).length;e.cats=(M.proj.categories||[]).length;} clearTimeout(idxTimer); idxTimer=setTimeout(saveIndex,600); }
async function saveIndex(){ await store.set("gd:index",M.index,SHARED); }
async function saveComments(){ await store.set("gd:comments:"+M.proj.id,M.comments,SHARED); }
async function savePrefs(){ M.prefs.mode=M.mode; M.prefs.viewMode=M.viewMode; M.prefs.lastProject=M.proj?M.proj.id:null; await store.set("gd:prefs",M.prefs,PRIVATE); }
async function saveMe(){ await store.set("gd:me",M.me,PRIVATE); }
function savePeople(){ return store.set("gd:people:"+(M.proj&&M.proj.id),M.people,SHARED); }

/* ---------- boot ---------- */
async function boot(){
  let index=await jget("gd:index",SHARED);
  if(!index||!index.projects||!index.projects.length){
    const seed=seedProject(); await store.set("gd:proj:"+seed.id,seed,SHARED);
    index={projects:[{id:seed.id,name:seed.name,version:seed.version,updatedAt:seed.updatedAt,screens:Object.keys(seed.screens).length,cats:seed.categories.length}]};
    await store.set("gd:index",index,SHARED);
  }
  M.index=index;
  if(M.index.projects && !M.index.projects.find(p=>p.id==="whatsapp-mvp")){
    const wa=seedWhatsApp(); await store.set("gd:proj:"+wa.id,wa,SHARED);
    M.index.projects.unshift({id:wa.id,name:wa.name,version:wa.version,updatedAt:wa.updatedAt,screens:Object.keys(wa.screens).length,cats:wa.categories.length});
    await store.set("gd:index",M.index,SHARED);
  }
  M.me=(await jget("gd:me",PRIVATE))||{name:"",email:""}; if(M.me.email==null) M.me.email="";
  M.prefs=(await jget("gd:prefs",PRIVATE))||{mode:"edit",lastProject:null};
  M.mode=M.prefs.mode||"edit"; M.viewMode=M.prefs.viewMode||"flow";
  document.getElementById("bootScreen").style.display="none";
  document.getElementById("app").style.display="flex";
  wireGlobal();
  const hp=new URLSearchParams(location.hash.slice(1)); const pid=hp.get("p"), sid=hp.get("s"), asEmail=hp.get("as");
  if(asEmail){ M.me.email=asEmail.trim(); await saveMe(); }
  if(pid && M.index.projects.find(p=>p.id===pid)){ await openProject(pid); if(sid && M.proj.screens[sid]) openScreen(sid); }
  else enterHome();
}
async function loadProject(pid){
  let p=await jget("gd:proj:"+pid,SHARED);
  if(!p){ p=seedProject(); p.id=pid; }
  M.proj=migrate(p);
  if(!M.proj.order) M.proj.order=Object.keys(M.proj.screens);
  if(!M.proj.transitions) M.proj.transitions=[];
  M.comments=(await jget("gd:comments:"+pid,SHARED))||{};
  M.people=(await jget("gd:people:"+pid,SHARED))||[];
  M.cur=M.proj.order[0]||null; M.drawerOpen=false; M.filterCat="all";
  await saveProjectNow(); savePrefs();
}

/* ---------- helpers ---------- */
const esc=s=>(s==null?"":String(s)).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
/* ---- access / roles (honor-system soft permissions) ---- */
function myRole(){ const email=((M.me&&M.me.email)||"").trim().toLowerCase(); const list=M.people||[];
  if(email){ const e=list.find(p=>(p.email||"").toLowerCase()===email); if(e) return e.role==="viewer"?"viewer":"editor"; }
  return list.length?"viewer":"editor"; } // empty roster = open access (preserves old behavior)
function canEdit(){ return myRole()==="editor"; }
function ensureOwnerEditor(){ const email=((M.me&&M.me.email)||"").trim(); if(!email) return; M.people=M.people||[];
  if(!M.people.some(p=>(p.email||"").toLowerCase()===email.toLowerCase())) M.people.push({email,name:M.me.name||"",role:"editor"}); }
const isEdit=()=>M.mode==="edit" && canEdit();
const initials=n=>(n||"?").trim().split(/\s+/).slice(0,2).map(w=>w[0]).join("").toUpperCase()||"?";
const catName=id=>{const c=(M.proj.categories||[]).find(c=>c.id===id);return c?c.name:"";};
const trunc=(s,n)=>{s=s||"";return s.length>n?s.slice(0,n-1)+"…":s;};
function screenTags(s){ return (s.tags||[]); }
function transFrom(id){ return M.proj.transitions.filter(t=>t.from===id); }
function transTo(id){ return M.proj.transitions.filter(t=>t.to===id); }
function unresolvedCount(id){ return (M.comments[id]||[]).filter(c=>!c.resolved).length; }
function nextScreenCode(){ let n=1; while(M.proj.screens["S"+String(n).padStart(2,"0")]) n++; return "S"+String(n).padStart(2,"0"); }
function toast(m){ const t=document.getElementById("toast"); t.textContent=m; t.classList.add("show"); setTimeout(()=>t.classList.remove("show"),1900); }
function timeAgo(ts){ if(!ts)return""; const s=(Date.now()-ts)/1000; if(s<60)return"just now"; if(s<3600)return Math.floor(s/60)+"m ago"; if(s<86400)return Math.floor(s/3600)+"h ago"; if(s<604800)return Math.floor(s/86400)+"d ago"; return new Date(ts).toLocaleDateString(undefined,{month:"short",day:"numeric"}); }
function buildEmbed(url){ if(!url)return null; try{const u=new URL(url); if(u.hostname.endsWith("figma.com")){u.hostname="embed.figma.com";u.searchParams.set("embed-host","flow-docs");u.searchParams.delete("t");return u.toString();}}catch(e){} return "https://www.figma.com/embed?embed_host=flow-docs&hide-ui=1&url="+encodeURIComponent(url); }
function filteredIds(){
  const q=M.search.trim().toLowerCase();
  return M.proj.order.filter(id=>{ const s=M.proj.screens[id]; if(!s) return false;
    if(M.filterCat!=="all" && !(s.tags||[]).includes(M.filterCat)) return false;
    if(!q) return true;
    const trig=M.proj.transitions.filter(t=>t.from===id||t.to===id).map(t=>t.trigger).join(" ");
    const tagNames=(s.tags||[]).map(catName).join(" ");
    const hay=(id+" "+s.name+" "+(s.purpose||"")+" "+(s.rules||[]).join(" ")+" "+(s.cases||[]).join(" ")+" "+tagNames+" "+trig).toLowerCase();
    return hay.includes(q); });
}

/* =========================== HOME =========================== */
async function enterHome(){
  M.view="home";
  document.getElementById("homeView").style.display="flex";
  document.getElementById("wsView").style.display="none";
  document.getElementById("meNameHome").textContent=M.me.name||"Set name";
  document.getElementById("meAvHome").textContent=initials(M.me.name);
  const root=document.getElementById("homeInner");
  const note=ART?"Saving to this shared workspace — anyone with the link sees the same docs and comments.":"Running locally — saving to this browser only. To share with devs + collect comments, host it or open it as a Claude artifact link.";
  root.innerHTML=`
    <div class="hero">
      <div class="hero-logo"><svg viewBox="0 0 24 24" width="52" height="52" fill="none"><g stroke="currentColor" stroke-width="1.1" opacity="0.45"><path d="M5 8L12 5L19 9M5 8L9 18M19 9L15 18M9 18L15 18M12 5L9 18"/></g><g fill="currentColor"><circle cx="5" cy="8" r="1.6"/><circle cx="19" cy="9" r="1.6"/><circle cx="9" cy="18" r="1.6"/><circle cx="15" cy="18" r="1.6"/></g><circle cx="12" cy="5" r="2.9" fill="var(--blue)"/><circle cx="12" cy="5" r="1.05" fill="#fff"/></svg></div>
      <div><div class="hero-name">Backstory</div><div class="hero-tag">Screens, connected. Map a flow, link the screens, and hand devs a doc they can actually follow.</div></div>
      <button class="about-link" id="aboutBtn">About</button>
    </div>
    <h1>Projects</h1><div class="sub">Pick up where you left off, or start a new map.</div>
    <div class="env-note"><b>${ART?"Shared mode":"Local mode"}.</b> ${note}</div><div class="grid" id="pGrid"></div>`;
  const projs=M.index.projects;
  await Promise.all(projs.map(async p=>{ if(p.screens==null){ const f=await jget("gd:proj:"+p.id,SHARED); if(f){p.screens=Object.keys(f.screens||{}).length;p.cats=(f.categories||f.flows||[]).length;p.updatedAt=p.updatedAt||f.updatedAt;} } }));
  document.getElementById("pGrid").innerHTML=projs.map(p=>`<div class="pcard" data-open="${p.id}">
      <div class="pc-menu"><button data-ren="${p.id}">Rename</button><button data-dup="${p.id}">Duplicate</button><button data-delp="${p.id}">Delete</button></div>
      <span class="pc-ver">${esc(p.version||"")}</span><div class="pc-name">${esc(p.name)}</div>
      <div class="pc-stats"><span><b>${p.screens!=null?p.screens:"—"}</b> screens</span><span><b>${p.cats!=null?p.cats:"—"}</b> categories</span></div>
      <div class="pc-foot">Edited ${timeAgo(p.updatedAt)||"—"}</div></div>`).join("")
    +`<div class="pcard new" id="newCard"><span class="plus">＋</span><span>Create project</span></div>`;
  const g=document.getElementById("pGrid");
  g.querySelectorAll("[data-open]").forEach(el=>el.onclick=e=>{if(e.target.closest(".pc-menu"))return;openProject(el.dataset.open);});
  g.querySelector("#newCard").onclick=newProject;
  g.querySelectorAll("[data-ren]").forEach(b=>b.onclick=e=>{e.stopPropagation();renameProject(b.dataset.ren);});
  g.querySelectorAll("[data-dup]").forEach(b=>b.onclick=e=>{e.stopPropagation();duplicateProject(b.dataset.dup);});
  g.querySelectorAll("[data-delp]").forEach(b=>b.onclick=e=>{e.stopPropagation();deleteProject(b.dataset.delp);});
  document.getElementById("meChipHome").onclick=()=>openNameModal(()=>enterHome());
  const ab=document.getElementById("aboutBtn"); if(ab) ab.onclick=openAboutModal;
  setHash();
}
async function openProject(pid){ await loadProject(pid); M.view="workspace"; M._fit=true;
  document.getElementById("homeView").style.display="none"; document.getElementById("wsView").style.display="flex"; renderAll(); setHash(); }

/* =========================== WORKSPACE =========================== */
function renderAll(){ renderTopbar(); renderMain(); renderDrawer(); }
function renderTopbar(){
  document.getElementById("projSel").innerHTML=M.index.projects.map(p=>`<option value="${p.id}" ${p.id===M.proj.id?"selected":""}>${esc(p.name)}</option>`).join("");
  document.getElementById("verBadge").textContent=M.proj.version||"";
  const editor=canEdit();
  const mt=document.getElementById("modeToggle");
  mt.style.display=editor?"":"none";
  mt.setAttribute("aria-checked",isEdit()?"true":"false");
  const rb=document.getElementById("roleBadge"); if(rb) rb.style.display=editor?"none":"";
  document.querySelectorAll("#viewSeg button").forEach(b=>b.classList.toggle("on",b.dataset.view===M.viewMode));
  const vb=document.getElementById("viewBanner");
  if(editor){ vb.innerHTML=`You're in <b>View</b> mode — explore the map, open screens, leave comments. Switch to Edit to change the doc.`; vb.style.display=isEdit()?"none":"block"; }
  else { vb.innerHTML=`You've been shared this as a <b>Viewer</b> — explore the map, open screens and leave comments. Ask an editor for edit access.`; vb.style.display="block"; }
  document.getElementById("meName").textContent=M.me.name||"Set name";
  document.getElementById("meAv").textContent=initials(M.me.name);
}
function renderMain(){ renderMainTools(); renderMainContent(); }
function renderMainContent(){ const wrap=document.getElementById("mainscroll"); const flow=M.viewMode==="flow"; wrap.classList.toggle("flowbg",flow); wrap.classList.toggle("flow",flow); if(flow) renderMap(); else renderList(); }
function renderMainTools(){
  const cats=M.proj.categories||[]; const flow=M.viewMode==="flow"; const shown=filteredIds();
  document.getElementById("maintools").innerHTML=`
    <div class="tool-left">
      <div class="search"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4-4"/></svg><input id="searchInp" placeholder="Search screens, triggers…" value="${esc(M.search)}"><button class="search-x" id="searchClear" aria-label="Clear search" style="${M.search?"":"display:none"}">×</button></div>
      <select id="catFilter" aria-label="Filter by category"><option value="all">All categories</option>${cats.map(c=>`<option value="${c.id}" ${M.filterCat===c.id?"selected":""}>${esc(c.name)}</option>`).join("")}</select>
      <span class="rescount" id="resCount">${shown.length} of ${M.proj.order.length}</span>
    </div>
    <div class="spacer"></div>
    ${isEdit()?`<div class="tool-right">
      <button class="tbtn accent" id="addScreenMain">＋ Screen</button>
      ${flow?`<button class="tbtn" id="relayout" title="Re-run the auto layout">Auto-arrange</button>`:""}
      <button class="tbtn" id="manageCatBtn">Categories</button>
    </div>`:""}`;
  const si=document.getElementById("searchInp");
  si.addEventListener("input",e=>{M.search=e.target.value;const rc=document.getElementById("resCount");if(rc)rc.textContent=filteredIds().length+" of "+M.proj.order.length;const x=document.getElementById("searchClear");if(x)x.style.display=M.search?"":"none";renderMainContent();});
  si.addEventListener("keydown",e=>{if(e.key==="Escape"){M.search="";renderMain();}});
  const sx=document.getElementById("searchClear"); if(sx) sx.onclick=()=>{M.search="";renderMain();};
  document.getElementById("catFilter").onchange=e=>{M.filterCat=e.target.value;renderMain();};
  const ad=document.getElementById("addScreenMain"); if(ad) ad.onclick=()=>addScreen();
  const rl=document.getElementById("relayout"); if(rl) rl.onclick=()=>{ filteredIds().forEach(id=>M.proj.screens[id].pos=null); applyAutoLayout(); M._fit=true; saveProjectNow(); renderMap(); };
  const mc=document.getElementById("manageCatBtn"); if(mc) mc.onclick=openCategoryManager;
}
function renderList(){
  const wrap=document.getElementById("mainscroll"); const ids=filteredIds();
  if(!ids.length){ wrap.innerHTML=`<div class="map-empty"><div style="font-size:28px">▤</div><div>No screens ${M.search||M.filterCat!=="all"||M.filterStatus!=="all"?"match this filter":"yet"}.</div>${isEdit()&&!M.search&&M.filterCat==="all"&&M.filterStatus==="all"?'<button class="tbtn accent" id="lFirst">Add the first screen</button>':""}</div>`; const lf=wrap.querySelector("#lFirst"); if(lf)lf.onclick=()=>addScreen(); return; }
  const rows=ids.map(id=>{ const s=M.proj.screens[id]; const inC=transTo(id).length+((s.entries||[]).length); const outC=transFrom(id).length; const uc=unresolvedCount(id);
    const chips=(s.tags||[]).map(t=>`<span class="ltag" style="color:${catColor(t)};background:${catColor(t)}1A">${esc(catName(t)||t)}</span>`).join("")||'<span class="lmuted">—</span>';
    const links=(inC||outC)?`${inC?`<span class="llink" title="incoming">↘ ${inC}</span>`:""}${outC?`<span class="llink" title="outgoing">↗ ${outC}</span>`:""}`:'<span class="lmuted">—</span>';
    return `<tr data-go="${id}" class="${id===M.cur&&M.drawerOpen?"on":""}">
      <td class="lid">${esc(id)}</td>
      <td class="lname">${esc(s.name)}${s.figmaUrl?' <span class="lk" title="Has Figma frame"></span>':""}</td>
      <td>${chips}</td>
      <td class="lc">${links}</td>
      <td class="lc">${uc?`<span class="cm">${uc}</span>`:'<span class="lmuted">—</span>'}</td></tr>`; }).join("");
  wrap.innerHTML=`<div class="listwrap"><table class="ltable"><thead><tr><th scope="col">ID</th><th scope="col">Screen</th><th scope="col">Categories</th><th scope="col">Links</th><th scope="col" aria-label="Comments">💬</th></tr></thead><tbody>${rows}</tbody></table></div>`;
  wrap.querySelectorAll("[data-go]").forEach(el=>el.onclick=()=>openScreen(el.dataset.go));
}

/* ---- layout ---- */
const NW=170,NH=54;
const C_SURF="#FFFFFF",C_LINE="rgba(20,20,18,0.10)",C_LINES="rgba(20,20,18,0.18)",C_FAINT="#A1A1AA";
function applyAutoLayout(onlyMissing){
  const ids=filteredIds(); if(!ids.length) return;
  const set=new Set(ids);
  const edges=M.proj.transitions.filter(t=>set.has(t.from)&&set.has(t.to)&&t.from!==t.to);
  const adj={},indeg={}; ids.forEach(id=>{adj[id]=[];indeg[id]=0;});
  edges.forEach(e=>{adj[e.from].push(e.to);indeg[e.to]++;});
  // Kahn topological order; nodes left in cycles are appended afterwards
  const indeg2=Object.assign({},indeg); const order=[]; const q=ids.filter(id=>indeg2[id]===0);
  while(q.length){ const u=q.shift(); order.push(u); adj[u].forEach(v=>{ if(--indeg2[v]===0) q.push(v); }); }
  const placed=new Set(order); ids.forEach(id=>{ if(!placed.has(id)) order.push(id); });
  // longest-path layering in that order — single pass, so cycles can't inflate it
  const layer={}; ids.forEach(id=>layer[id]=0);
  order.forEach(u=>{ adj[u].forEach(v=>{ if(layer[v]<layer[u]+1) layer[v]=layer[u]+1; }); });
  const cols={}; ids.forEach(id=>{(cols[layer[id]]=cols[layer[id]]||[]).push(id);});
  const COLW=290,ROWH=108,X0=56,Y0=48;
  Object.keys(cols).map(Number).sort((a,b)=>a-b).forEach(d=>cols[d].forEach((id,r)=>{ const s=M.proj.screens[id]; if(onlyMissing&&s.pos)return; s.pos={x:X0+d*COLW,y:Y0+r*ROWH}; }));
}
function ensurePositions(){ const ids=filteredIds(); if(ids.some(id=>!M.proj.screens[id].pos)) applyAutoLayout(true); }

let view={k:1,x:0,y:0};
function applyView(){ const vp=document.getElementById("vp"); if(vp) vp.setAttribute("transform",`translate(${view.x},${view.y}) scale(${view.k})`); const zl=document.getElementById("zLevel"); if(zl) zl.textContent=Math.round(view.k*100)+"%"; }
function clampK(k){ return Math.min(2.5,Math.max(0.25,k)); }
function zoomBy(f,cx,cy){ const sc=document.getElementById("mainscroll"); const r=sc.getBoundingClientRect(); if(cx==null){cx=r.width/2;cy=r.height/2;} const nk=clampK(view.k*f); const wx=(cx-view.x)/view.k, wy=(cy-view.y)/view.k; view.x=cx-wx*nk; view.y=cy-wy*nk; view.k=nk; applyView(); }
function fitView(){ const ids=filteredIds(); const sc=document.getElementById("mainscroll"); if(!ids.length||!sc) return; const r=sc.getBoundingClientRect();
  let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9; ids.forEach(id=>{const p=M.proj.screens[id].pos; if(!p)return; x0=Math.min(x0,p.x);y0=Math.min(y0,p.y);x1=Math.max(x1,p.x+NW);y1=Math.max(y1,p.y+NH);});
  const bw=Math.max(1,x1-x0), bh=Math.max(1,y1-y0), pad=64;
  const k=clampK(Math.min((r.width-pad*2)/bw,(r.height-pad*2)/bh,1.1));
  view.k=k; view.x=(r.width-bw*k)/2 - x0*k; view.y=(r.height-bh*k)/2 - y0*k; applyView(); }
function screenToWorld(clientX,clientY){ const sc=document.getElementById("mapsvg").getBoundingClientRect(); return {x:(clientX-sc.left-view.x)/view.k, y:(clientY-sc.top-view.y)/view.k}; }

function renderMap(){
  ensurePositions();
  const ids=filteredIds(); const ed=isEdit();
  const wrap=document.getElementById("mainscroll");
  if(!ids.length){ wrap.classList.remove("flow"); wrap.innerHTML=`<div class="map-empty"><div style="font-size:28px">◇</div><div>No screens ${M.search||M.filterCat!=="all"||M.filterStatus!=="all"?"match this filter":"yet"}.</div>${ed&&!M.search&&M.filterCat==="all"&&M.filterStatus==="all"?'<button class="tbtn accent" id="meFirst">Add the first screen</button>':""}</div>`; const mf=wrap.querySelector("#meFirst"); if(mf)mf.onclick=()=>addScreen(); return; }
  wrap.classList.add("flow");
  const set=new Set(ids);
  const center=id=>{const p=M.proj.screens[id].pos;return {x:p.x,y:p.y,cx:p.x+NW/2,cy:p.y+NH/2,rx:p.x+NW,ly:p.y+NH/2};};
  let edges="",labels="";
  M.proj.transitions.forEach(t=>{ if(!set.has(t.from)||!set.has(t.to)||t.from===t.to) return;
    const a=center(t.from),b=center(t.to); const ty=typeOf(t.type);
    const sx=a.rx,sy=a.ly, txx=b.x,tyy=b.ly;
    let d; if(txx>=sx){ const dx=Math.min(70,Math.max(30,(txx-sx)/2+15)); d=`M${sx},${sy} C${sx+dx},${sy} ${txx-dx},${tyy} ${txx},${tyy}`; }
    else { d=`M${sx},${sy} C${sx+60},${sy+50} ${txx-60},${tyy+50} ${txx},${tyy}`; }
    edges+=`<path d="${d}" fill="none" stroke="${ty.color}" stroke-width="1.5" ${ty.dash?`stroke-dasharray="${ty.dash}"`:""} marker-end="url(#ah)" opacity="0.85"/>`;
    if(ed) edges+=`<path d="${d}" fill="none" stroke="transparent" stroke-width="16" pointer-events="stroke" class="hitedge" data-edge="${t.id}" style="cursor:pointer"/>`;
    if(t.trigger){ const fwd=txx>=sx; const mx=(sx+txx)/2, my=(sy+tyy)/2 + (fwd?0:44); const lab=trunc(t.trigger,20); const w=lab.length*6.2+16;
      labels+=`<g class="edgelab" data-edge="${t.id}" style="cursor:${ed?'pointer':'default'}"><rect x="${mx-w/2}" y="${my-10}" width="${w}" height="18" rx="6" fill="${C_SURF}" stroke="${ty.color}" stroke-opacity="0.55" stroke-width="1"/><text class="elabel" x="${mx}" y="${my+2.5}" text-anchor="middle">${esc(lab)}</text></g>`; }
  });
  let nodes="";
  ids.forEach(id=>{ const s=M.proj.screens[id]; const p=s.pos; const sel=(id===M.cur&&M.drawerOpen);
    const col=(s.tags&&s.tags[0])?catColor(s.tags[0]):C_FAINT; const uc=unresolvedCount(id);
    const entry=(s.entries&&s.entries.length);
    nodes+=`<g class="node-rect" data-node="${id}" transform="translate(${p.x},${p.y})">
      ${entry?`<path d="M-26,${NH/2} L-6,${NH/2}" fill="none" stroke="#A1A1AA" stroke-width="1.4" marker-end="url(#ah)"/><circle cx="-30" cy="${NH/2}" r="4" fill="#A1A1AA"/>`:""}
      <rect width="${NW}" height="${NH}" rx="9" fill="${sel?'#DEE9FB':C_SURF}" stroke="${sel?'#2F6BDE':C_LINES}" stroke-width="${sel?1.6:0.8}"/>
      <rect width="4" height="${NH}" rx="2" fill="${col}"/>
      <text class="nid" x="14" y="21">${esc(id)}</text>
      ${s.figmaUrl?`<circle cx="${NW-14}" cy="16" r="3.5" fill="#2F6BDE"/>`:""}
      <text class="nlabel" x="14" y="38">${esc(trunc(s.name,22))}</text>
      ${uc?`<g><circle cx="${NW-15}" cy="${NH-15}" r="9" fill="#2F6BDE"/><text x="${NW-15}" y="${NH-11}" text-anchor="middle" font-size="10" font-weight="700" fill="#fff">${uc}</text></g>`:""}
      ${ed?`<circle class="chandle" data-handle="${id}" cx="${NW}" cy="${NH/2}" r="5.5" fill="#2F6BDE" stroke="#fff" stroke-width="1.5"/>`:""}
    </g>`;
  });
  const legendRows=Object.keys(TYPES).map(k=>`<div class="ml-row"><i style="border-top-color:${TYPES[k].color}${TYPES[k].dash?";border-top-style:dashed":""}"></i>${TYPES[k].label}</div>`).join("");
  wrap.innerHTML=`<svg id="mapsvg" width="100%" height="100%">
    <defs><marker id="ah" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M2 1L8 5L2 9" fill="none" stroke="context-stroke" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></marker></defs>
    <rect id="panbg" x="0" y="0" width="100%" height="100%" fill="transparent"/>
    <g id="vp">${edges}${nodes}${labels}</g></svg>
    <div class="zoombar"><button id="zOut" aria-label="Zoom out">−</button><span class="zlevel" id="zLevel">100%</span><button id="zIn" aria-label="Zoom in">+</button><button class="zfit" id="zFit" aria-label="Fit to screen">Fit</button></div>
    <div class="maplegend" id="maplegend"><div class="ml-toggle" id="mlToggle"><span class="ml-title">Link types</span><span style="font-size:13px">▾</span></div><div class="ml-body">${legendRows}</div></div>`;
  if(M._fit){ M._fit=false; fitView(); } else applyView();
  wireMap();
}
function wireMap(){
  const svg=document.getElementById("mapsvg"); if(!svg) return;
  const wrap=document.getElementById("mainscroll");
  // pan on empty canvas
  const panbg=document.getElementById("panbg");
  panbg.addEventListener("pointerdown",e=>{ e.preventDefault(); wrap.classList.add("grabbing");
    const sx=e.clientX,sy=e.clientY, ox=view.x,oy=view.y;
    const move=ev=>{ view.x=ox+(ev.clientX-sx); view.y=oy+(ev.clientY-sy); applyView(); };
    const up=()=>{ window.removeEventListener("pointermove",move); window.removeEventListener("pointerup",up); wrap.classList.remove("grabbing"); };
    window.addEventListener("pointermove",move); window.addEventListener("pointerup",up); });
  // wheel: ⌘/ctrl = zoom to cursor, otherwise pan
  svg.addEventListener("wheel",e=>{ e.preventDefault(); const r=svg.getBoundingClientRect();
    if(e.ctrlKey||e.metaKey){ zoomBy(e.deltaY<0?1.12:0.89, e.clientX-r.left, e.clientY-r.top); }
    else { view.x-=e.deltaX; view.y-=e.deltaY; applyView(); } },{passive:false});
  document.getElementById("zIn").onclick=()=>zoomBy(1.2);
  document.getElementById("zOut").onclick=()=>zoomBy(1/1.2);
  document.getElementById("zFit").onclick=()=>fitView();
  const mlt=document.getElementById("mlToggle"); if(mlt) mlt.onclick=()=>document.getElementById("maplegend").classList.toggle("collapsed");
  // nodes
  svg.querySelectorAll("[data-node]").forEach(g=>{
    const id=g.dataset.node;
    g.addEventListener("pointerdown",e=>{
      if(e.target.classList&&e.target.classList.contains("chandle")) return;
      e.preventDefault(); e.stopPropagation();
      const w0=screenToWorld(e.clientX,e.clientY); const p=M.proj.screens[id].pos;
      const drag={offx:w0.x-p.x,offy:w0.y-p.y,moved:false,sx:e.clientX,sy:e.clientY};
      const move=ev=>{
        if(!drag.moved && (Math.abs(ev.clientX-drag.sx)>3||Math.abs(ev.clientY-drag.sy)>3)) drag.moved=true;
        if(isEdit()&&drag.moved){ const w=screenToWorld(ev.clientX,ev.clientY); const x=Math.max(0,w.x-drag.offx),y=Math.max(0,w.y-drag.offy); M.proj.screens[id].pos={x,y}; g.setAttribute("transform",`translate(${x},${y})`); }
      };
      const up=()=>{ window.removeEventListener("pointermove",move); window.removeEventListener("pointerup",up);
        if(drag.moved && isEdit()){ queueSaveProject(); renderMap(); } else { openScreen(id); } };
      window.addEventListener("pointermove",move); window.addEventListener("pointerup",up);
    });
  });
  svg.querySelectorAll("[data-handle]").forEach(h=>h.addEventListener("pointerdown",e=>{e.stopPropagation();startConnect(h.dataset.handle,e);}));
  if(isEdit()) svg.querySelectorAll("[data-edge]").forEach(g=>g.addEventListener("click",e=>{e.stopPropagation();openEdgePopover(g.dataset.edge,e.clientX,e.clientY);}));
  svg.addEventListener("dblclick",e=>{ if(!isEdit())return; if(e.target.closest&&e.target.closest("[data-node]"))return; const w=screenToWorld(e.clientX,e.clientY); addScreen({x:Math.max(10,w.x-NW/2),y:Math.max(10,w.y-NH/2)}); });
}
const SVGNS="http://www.w3.org/2000/svg";
function nodeAt(x,y,exclude){ const ids=filteredIds(); for(let i=ids.length-1;i>=0;i--){ const id=ids[i]; if(id===exclude)continue; const p=M.proj.screens[id].pos; if(x>=p.x&&x<=p.x+NW&&y>=p.y&&y<=p.y+NH) return id; } return null; }
function startConnect(fromId,e){
  const vp=document.getElementById("vp");
  const p=M.proj.screens[fromId].pos; const hx=p.x+NW, hy=p.y+NH/2;
  const temp=document.createElementNS(SVGNS,"path"); temp.setAttribute("fill","none"); temp.setAttribute("stroke","#2F6BDE"); temp.setAttribute("stroke-width","1.6"); temp.setAttribute("stroke-dasharray","4 3"); vp.appendChild(temp);
  const move=ev=>{ const w=screenToWorld(ev.clientX,ev.clientY); temp.setAttribute("d",`M${hx},${hy} L${w.x},${w.y}`); };
  const up=ev=>{ window.removeEventListener("pointermove",move); window.removeEventListener("pointerup",up); temp.remove();
    const w=screenToWorld(ev.clientX,ev.clientY); const target=nodeAt(w.x,w.y,fromId);
    if(target){ const t={id:"t"+Date.now().toString(36),from:fromId,to:target,trigger:"",type:"action"}; M.proj.transitions.push(t); saveProjectNow(); renderMap(); if(specContainer&&document.body.contains(specContainer))renderSpec(); openEdgePopover(t.id,ev.clientX,ev.clientY); }
  };
  window.addEventListener("pointermove",move); window.addEventListener("pointerup",up);
}
function openEdgePopover(tid,cx,cy){
  closeEdgePopover(); const t=tById(tid); if(!t) return;
  const pop=document.createElement("div"); pop.className="edgepop"; pop.id="edgePop";
  pop.innerHTML=`<input id="epTrig" placeholder="trigger — e.g. tap 'Open Instagram'" value="${esc(t.trigger||"")}">
    <select id="epType">${Object.keys(TYPES).map(k=>`<option value="${k}" ${k===t.type?"selected":""}>${TYPES[k].label}</option>`).join("")}</select>
    <select id="epTo">${M.proj.order.filter(x=>x!==t.from).map(x=>`<option value="${x}" ${x===t.to?"selected":""}>→ ${x} · ${esc(trunc(M.proj.screens[x].name,16))}</option>`).join("")}</select>
    <div class="ep-foot"><button id="epDel">Delete link</button><button id="epDone" class="primary">Done</button></div>`;
  document.body.appendChild(pop);
  pop.style.left=Math.max(8,Math.min(cx,window.innerWidth-258))+"px";
  pop.style.top=Math.max(8,Math.min(cy,window.innerHeight-190))+"px";
  const trig=pop.querySelector("#epTrig"); trig.focus();
  trig.addEventListener("input",()=>{t.trigger=trig.value;queueSaveProject();scheduleMap();});
  pop.querySelector("#epType").onchange=ev=>{t.type=ev.target.value;saveProjectNow();renderMap();if(specContainer&&document.body.contains(specContainer))renderSpec();};
  pop.querySelector("#epTo").onchange=ev=>{t.to=ev.target.value;saveProjectNow();renderMap();if(specContainer&&document.body.contains(specContainer))renderSpec();};
  pop.querySelector("#epDel").onclick=()=>{M.proj.transitions=M.proj.transitions.filter(x=>x.id!==tid);saveProjectNow();closeEdgePopover();renderMap();if(specContainer&&document.body.contains(specContainer))renderSpec();};
  pop.querySelector("#epDone").onclick=closeEdgePopover;
  setTimeout(()=>document.addEventListener("pointerdown",edgeOutside),0);
}
function edgeOutside(e){ const pop=document.getElementById("edgePop"); if(pop&&!pop.contains(e.target)) closeEdgePopover(); }
function closeEdgePopover(){ const pop=document.getElementById("edgePop"); if(pop)pop.remove(); document.removeEventListener("pointerdown",edgeOutside); }
function viewCenterPos(){ const sc=document.getElementById("mainscroll"); if(!sc) return {x:60,y:60}; const r=sc.getBoundingClientRect(); return {x:Math.max(10,(r.width/2-view.x)/view.k-NW/2),y:Math.max(10,(r.height/2-view.y)/view.k-NH/2)}; }

let specContainer=null, fullOpen=false;
/* =========================== DRAWER (spec + comments) =========================== */
function setHash(){ try{ if(M.view==="workspace"&&M.proj) history.replaceState(null,"","#p="+M.proj.id+(M.drawerOpen&&M.cur?("&s="+M.cur):"")); else history.replaceState(null,"",location.pathname+location.search); }catch(e){} }
function openScreen(id){ if(!M.proj.screens[id])return; M.cur=id; M.drawerOpen=true; M.drawerTab="spec"; M.navOpen=false; renderMain(); renderDrawer(); setHash(); }
function closeDrawer(){ M.drawerOpen=false; renderMain(); renderDrawer(); setHash(); }
function renderDrawer(){
  const grid=document.getElementById("bodyGrid"); grid.classList.toggle("drawer-open",M.drawerOpen);
  const d=document.getElementById("drawer");
  if(!M.drawerOpen||!M.cur||!M.proj.screens[M.cur]){ d.innerHTML=""; grid.style.gridTemplateColumns=""; return; }
  const w=Math.min(900,Math.max(360,(M.prefs&&M.prefs.drawerW)||560));
  grid.style.gridTemplateColumns=`1fr ${w}px`;
  d.innerHTML=`<div class="dr-resize" id="drResize" role="separator" aria-orientation="vertical" aria-label="Resize panel" tabindex="0"></div><div class="dr-head"><div class="dr-tabs"><button data-tab="spec" class="${M.drawerTab==="spec"?"on":""}">Spec</button><button data-tab="comments" class="${M.drawerTab==="comments"?"on":""}">Comments${unresolvedCount(M.cur)?` · ${unresolvedCount(M.cur)}`:""}</button></div><button class="x exp" id="drExpand" title="Open full view" aria-label="Open full view">⤢</button><button class="x" id="drClose" aria-label="Close panel">×</button></div><div class="dr-body" id="drBody"></div>`;
  d.querySelectorAll("[data-tab]").forEach(b=>b.onclick=()=>{M.drawerTab=b.dataset.tab;renderDrawer();});
  document.getElementById("drClose").onclick=closeDrawer;
  document.getElementById("drExpand").onclick=openFullSpec;
  wireResize(grid);
  if(M.drawerTab==="spec"){ specContainer=document.getElementById("drBody"); renderSpec(); } else renderCommentsTab();
}
function wireResize(grid){
  const rz=document.getElementById("drResize"); if(!rz) return;
  const setW=w=>{ w=Math.min(900,Math.max(360,w)); grid.style.gridTemplateColumns=`1fr ${w}px`; M.prefs.drawerW=Math.round(w); };
  rz.addEventListener("pointerdown",e=>{ e.preventDefault(); grid.style.transition="none";
    const move=ev=>setW(window.innerWidth-ev.clientX);
    const up=()=>{ window.removeEventListener("pointermove",move); window.removeEventListener("pointerup",up); grid.style.transition=""; savePrefs(); };
    window.addEventListener("pointermove",move); window.addEventListener("pointerup",up); });
  rz.addEventListener("keydown",e=>{ if(e.key==="ArrowLeft"){setW(((M.prefs.drawerW)||560)+24);savePrefs();} if(e.key==="ArrowRight"){setW(((M.prefs.drawerW)||560)-24);savePrefs();} });
}
function openFullSpec(){
  if(!M.cur||!M.proj.screens[M.cur]) return;
  fullOpen=true;
  openModal(`<div class="mf-head"><span class="pill">${esc(M.cur)}</span><b>${esc(M.proj.screens[M.cur].name)}</b><button class="x" data-close style="margin-left:auto;font-size:18px;border:none;background:none;color:var(--muted)">×</button></div><div id="fullBody" class="spec-full"></div>`,
    ()=>{ specContainer=document.getElementById("fullBody"); renderSpec(); }, "modal-wide");
}

function renderSpec(){
  const body=specContainer||document.getElementById("drBody"); if(!body) return;
  const s=M.proj.screens[M.cur]; if(!s) return; const ed=isEdit();
  const phases=M.proj.phases||[];
  const phaseSel=ed?`<select class="sel-inline" id="phaseSel">${phases.map(p=>`<option ${p===s.phase?"selected":""}>${esc(p)}</option>`).join("")}<option value="__none" ${!phases.includes(s.phase)?"selected":""}>— phase —</option></select>`:(s.phase?`<span class="pill phase">${esc(s.phase)}</span>`:"");
  const figLink=s.figmaUrl?`<a class="fig-link" id="figTop" href="${esc(s.figmaUrl)}" target="_blank" rel="noopener" title="Open this frame in Figma">View in Figma ↗</a>`:"";
  const tags=(s.tags||[]).map(tid=>`<span class="tag" style="background:${catColor(tid)}">${esc(catName(tid)||tid)}${ed?`<span class="tx" data-untag="${tid}">×</span>`:""}</span>`).join("");
  const addTag=ed?`<button class="tag-add" id="tagAdd">＋ tag</button>`:"";
  const embedSrc=buildEmbed(s.figmaUrl);
  const figma=embedSrc?`<iframe src="${esc(embedSrc)}" allowfullscreen loading="lazy"></iframe>`:`<div class="ph"><b>No Figma frame linked</b><small>${ed?"Paste a frame link below":"No design linked yet"}</small></div>`;
  const figCtl=ed?`<div class="url-edit"><input id="figmaInp" value="${esc(s.figmaUrl||"")}" placeholder="Paste Figma frame link…"><button class="tbtn" id="figmaSet">Set</button>${s.figmaUrl?`<button class="tbtn" id="figOpen">↗</button>`:""}</div>`:(s.figmaUrl?`<div class="url-edit"><button class="tbtn" style="width:100%" id="figOpen">Open frame in Figma ↗</button></div>`:"");
  const figHint=s.figmaUrl?`<div class="embed-hint">Login wall? The frame embeds only if the Figma file is set to <b>Anyone with the link → can view</b>.</div>`:"";

  const purpose=ed?`<textarea class="field-edit" id="purposeEdit" placeholder="What does the user see and do here?">${esc(s.purpose)}</textarea>`:(s.purpose?`<div class="field">${esc(s.purpose)}</div>`:`<div class="field empty">No context yet.</div>`);
  const listSec=(arr,cls,key,ph)=>{ let h=arr&&arr.length?`<ul class="lst ${cls}">${arr.map((r,i)=>`<li><span class="dotm"></span><span>${esc(r)}</span>${ed?`<button class="rx" data-del="${key}:${i}">×</button>`:""}</li>`).join("")}</ul>`:`<div class="field empty">None.</div>`; if(ed)h+=`<div class="row-add"><input data-addinp="${key}" placeholder="${ph}"><button class="tbtn" data-addbtn="${key}">Add</button></div>`; return h; };

  // links — incoming (reached from) and outgoing (goes to), both editable as real screen links
  const tin=transTo(M.cur), tout=transFrom(M.cur);
  const scOpts=cur=>M.proj.order.filter(x=>x!==M.cur).map(x=>`<option value="${x}" ${x===cur?"selected":""}>${x} · ${esc(trunc(M.proj.screens[x].name,16))}</option>`).join("");
  const tyOpts=cur=>Object.keys(TYPES).map(k=>`<option value="${k}" ${k===cur?"selected":""}>${TYPES[k].label}</option>`).join("");
  const editRow=(t,dir)=>{ const cur=dir==="in"?t.from:t.to; const selAttr=dir==="in"?`data-fsel="${t.id}"`:`data-tsel="${t.id}"`; const ty=typeOf(t.type);
    return `<div class="trans-edit" style="--tc:${ty.color}"><div class="te-main"><span class="ty-ic">${typeIcon(t.type)}</span><select aria-label="${dir==="in"?"Source":"Target"} screen" ${selAttr}>${scOpts(cur)}</select><select aria-label="Link type" data-tytype="${t.id}">${tyOpts(t.type)}</select><button class="icon-del" data-deltrans="${t.id}" aria-label="Remove link">×</button></div><input class="tw" data-tytrig="${t.id}" value="${esc(t.trigger||"")}" placeholder="${dir==="in"?"what triggers this?":"trigger — e.g. tap 'Open Instagram'"}"></div>`; };
  const viewRow=(t,dir)=>{ const other=dir==="in"?t.from:t.to; const sc=M.proj.screens[other]; const ty=typeOf(t.type);
    return `<button class="trans" data-go="${other}" style="--tc:${ty.color}"><span class="tid">${esc(other)}</span><span class="tnm">${sc?esc(sc.name):"(missing)"}</span>${t.trigger?`<span class="ttr">${esc(t.trigger)}</span>`:""}<span class="tychip" style="color:${ty.color};background:${ty.color}1A">${typeIcon(t.type)}${ty.short}</span></button>`; };

  let reached="";
  if(ed){
    reached += tin.map(t=>editRow(t,"in")).join("");
    reached += (s.entries||[]).map((e,i)=>`<div class="trans-edit ext" style="--tc:var(--faint)"><div class="te-main"><span class="ty-ic"><svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="var(--muted)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12h13M11 6l6 6-6 6"/></svg></span><input class="tw" style="margin-top:0;flex:1" data-entrytrig="${i}" value="${esc(e.trigger||"")}" placeholder="external entry — e.g. deep link, push notification"><button class="icon-del" data-delentry="${i}" aria-label="Remove entry">×</button></div></div>`).join("");
    reached += `<div class="link-adds"><button class="mini-add" id="addInLink">＋ Link from a screen</button><button class="mini-add" id="addEntry">＋ External entry</button></div>`;
  } else {
    reached += (s.entries||[]).map(e=>`<div class="trans" style="--tc:var(--faint)"><span class="tid">↳</span><span class="tnm">External entry</span>${e.trigger?`<span class="ttr">${esc(e.trigger)}</span>`:""}<span class="tychip" style="color:var(--muted);background:var(--sunk)">entry</span></div>`).join("");
    reached += tin.map(t=>viewRow(t,"in")).join("");
    if(!tin.length && !(s.entries||[]).length) reached=`<div class="trans-empty">No incoming links yet.</div>`;
  }

  let goes="";
  if(ed){
    goes += tout.map(t=>editRow(t,"out")).join("");
    goes += `<button class="mini-add" id="addOutLink">＋ Link to a screen</button>`;
  } else {
    goes = tout.length? tout.map(t=>viewRow(t,"out")).join("") : `<div class="trans-empty">Terminal — no onward links.</div>`;
  }

  let matrix="";
  if(M.proj.matrix&&M.proj.matrix.cols&&M.proj.matrix.cols.length){
    const m=M.proj.matrix; const ph=M.proj.phases||Object.keys(m.rows||{});
    matrix=`<div class="label" style="margin-top:20px">State matrix</div><div class="matrix-wrap"><table class="matrix"><tr><th>Phase</th>${m.cols.map(c=>`<th>${esc(c)}</th>`).join("")}</tr>${ph.map(p=>`<tr class="${p===s.phase?"hl":""}"><td>${esc(p)}</td>${m.cols.map((c,ci)=>`<td>${esc((m.rows[p]||[])[ci]||"")}</td>`).join("")}</tr>`).join("")}</table></div>`;
  }

  body.innerHTML=`
    <div class="meta-row"><span class="pill">${esc(s.id)}</span>${phaseSel}${figLink}<button class="icon-del" id="copyLink" style="margin-left:auto" title="Copy a link to this screen">Copy link</button>${ed?`<button class="icon-del" id="delScreen" aria-label="Delete this screen">Delete</button>`:""}</div>
    <div class="meta-row" style="margin-top:-2px">${tags}${addTag}</div>
    <div class="dr-title" ${ed?'contenteditable="true" id="titleEdit"':""}>${esc(s.name)}</div>
    <div class="embed">${figma}</div>${figCtl}${figHint}
    <div class="label">Context</div>${purpose}
    <div class="label">Reached from</div>${reached}
    <div class="label">Goes to</div>${goes}
    <div class="label">Rules &amp; dev notes</div>${listSec(s.rules,"rules","rules","Add a rule…")}
    <div class="label">Edge cases</div>${listSec(s.cases,"cases","cases","Add an edge case…")}
    ${matrix}`;

  // wire
  body.querySelectorAll("[data-go]").forEach(el=>el.onclick=()=>openScreen(el.dataset.go));
  const fo=body.querySelector("#figOpen"); if(fo) fo.onclick=()=>window.open(s.figmaUrl,"_blank");
  const cl=body.querySelector("#copyLink"); if(cl) cl.onclick=()=>{ setHash(); const url=location.href; if(navigator.clipboard&&navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(()=>toast("Link to "+M.cur+" copied")).catch(()=>toast(url)); else toast(url); };
  if(ed){
    const t=body.querySelector("#titleEdit"); if(t){ t.addEventListener("blur",()=>{s.name=t.textContent.trim()||"Untitled";queueSaveProject();renderMain();}); t.addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();t.blur();}}); }
    const pe=body.querySelector("#purposeEdit"); if(pe) pe.addEventListener("input",()=>{s.purpose=pe.value;queueSaveProject();});
    const ph=body.querySelector("#phaseSel"); if(ph) ph.onchange=()=>{s.phase=ph.value==="__none"?"":ph.value;saveProjectNow();renderSpec();};
    const fs=body.querySelector("#figmaSet"),fi=body.querySelector("#figmaInp"); if(fs) fs.onclick=()=>{s.figmaUrl=fi.value.trim()||null;saveProjectNow();renderSpec();renderMain();};
    body.querySelectorAll("[data-untag]").forEach(b=>b.onclick=()=>{s.tags=(s.tags||[]).filter(x=>x!==b.dataset.untag);saveProjectNow();renderSpec();renderMain();});
    const ta=body.querySelector("#tagAdd"); if(ta) ta.onclick=()=>openTagPicker(s);
    const ds=body.querySelector("#delScreen"); if(ds) ds.onclick=()=>delScreen(s.id);
    body.querySelectorAll("[data-del]").forEach(b=>b.onclick=()=>{const[k,i]=b.dataset.del.split(":");s[k].splice(+i,1);saveProjectNow();renderSpec();});
    body.querySelectorAll("[data-addbtn]").forEach(b=>{const key=b.dataset.addbtn;const inp=body.querySelector(`[data-addinp="${key}"]`);const add=()=>{const v=inp.value.trim();if(!v)return;s[key]=s[key]||[];s[key].push(v);saveProjectNow();renderSpec();};b.onclick=add;inp.addEventListener("keydown",e=>{if(e.key==="Enter")add();});});
    body.querySelectorAll("[data-delentry]").forEach(b=>b.onclick=()=>{s.entries.splice(+b.dataset.delentry,1);saveProjectNow();renderSpec();renderMap();});
    body.querySelectorAll("[data-entrytrig]").forEach(inp=>inp.addEventListener("input",()=>{s.entries[+inp.dataset.entrytrig].trigger=inp.value;queueSaveProject();scheduleMap();}));
    const ae=body.querySelector("#addEntry"); if(ae) ae.onclick=()=>{s.entries=s.entries||[];s.entries.push({trigger:""});saveProjectNow();renderSpec();renderMap();const i=document.querySelector('[data-entrytrig="'+(s.entries.length-1)+'"]');if(i)i.focus();};
    const ail=body.querySelector("#addInLink"); if(ail) ail.onclick=()=>{const others=M.proj.order.filter(x=>x!==M.cur);if(!others.length){toast("Add another screen first");return;}M.proj.transitions.push({id:"t"+Date.now().toString(36),from:others[0],to:M.cur,trigger:"",type:"action"});saveProjectNow();renderSpec();renderMap();};
    const aol=body.querySelector("#addOutLink"); if(aol) aol.onclick=()=>{const others=M.proj.order.filter(x=>x!==M.cur);if(!others.length){toast("Add another screen first");return;}M.proj.transitions.push({id:"t"+Date.now().toString(36),from:M.cur,to:others[0],trigger:"",type:"action"});saveProjectNow();renderSpec();renderMap();};
    body.querySelectorAll("[data-fsel]").forEach(sel=>sel.onchange=()=>{tById(sel.dataset.fsel).from=sel.value;saveProjectNow();renderSpec();renderMap();});
    body.querySelectorAll("[data-tsel]").forEach(sel=>sel.onchange=()=>{tById(sel.dataset.tsel).to=sel.value;saveProjectNow();renderSpec();renderMap();});
    body.querySelectorAll("[data-tytype]").forEach(sel=>sel.onchange=()=>{tById(sel.dataset.tytype).type=sel.value;saveProjectNow();renderSpec();renderMap();});
    body.querySelectorAll("[data-tytrig]").forEach(inp=>inp.addEventListener("input",()=>{tById(inp.dataset.tytrig).trigger=inp.value;queueSaveProject();scheduleMap();}));
    body.querySelectorAll("[data-deltrans]").forEach(b=>b.onclick=()=>{M.proj.transitions=M.proj.transitions.filter(x=>x.id!==b.dataset.deltrans);saveProjectNow();renderSpec();renderMap();});
  }
}
function tById(id){ return M.proj.transitions.find(t=>t.id===id); }
let mapTimer=null; function scheduleMap(){ clearTimeout(mapTimer); mapTimer=setTimeout(renderMap,400); }

function openTagPicker(s){
  const avail=(M.proj.categories||[]).filter(c=>!(s.tags||[]).includes(c.id));
  openModal(`<h3>Add to category</h3>${avail.length?`<div class="cat-mgr">${avail.map(c=>`<div class="crow" data-pick="${c.id}" style="cursor:pointer"><span class="sw" style="background:${catColor(c.id)}"></span><span style="flex:1">${esc(c.name)}</span><span style="color:var(--muted);font-size:18px">＋</span></div>`).join("")}</div>`:`<p>This screen is already in every category. Create more in Manage categories.</p>`}<div class="acts"><button class="tbtn" data-close>Close</button></div>`,
   ()=>{ document.querySelectorAll("[data-pick]").forEach(el=>el.onclick=()=>{s.tags=s.tags||[];s.tags.push(el.dataset.pick);saveProjectNow();closeModal();renderSpec();renderMain();}); });
}

/* comments tab */
function renderCommentsTab(){
  const body=document.getElementById("drBody"); const id=M.cur;
  const list=(M.comments[id]||[]).slice().sort((a,b)=>a.ts-b.ts);
  const open=list.filter(x=>!x.resolved),done=list.filter(x=>x.resolved);
  const item=cm=>`<div class="cm ${cm.resolved?"resolved":""}"><div class="cm-top"><span class="av">${esc(initials(cm.author))}</span><span class="nm">${esc(cm.author)}</span><span class="tm">${timeAgo(cm.ts)}</span></div><div class="cm-body">${esc(cm.text)}</div><div class="cm-acts"><button data-resolve="${cm.id}">${cm.resolved?"Reopen":"Resolve"}</button>${cm.author===M.me.name?`<button data-delcm="${cm.id}">Delete</button>`:""}</div></div>`;
  const listHtml=list.length?`<div class="cm-list">${open.map(item).join("")}${done.length?`<div class="label">Resolved · ${done.length}</div>`+done.map(item).join(""):""}</div>`:`<div class="cm-empty">No comments on ${esc(id)} yet.<br>Devs: flag questions or gaps here.</div>`;
  body.innerHTML=`${listHtml}<div class="cm-compose"><textarea id="cmText" placeholder="Comment on ${esc(id)}…"></textarea><div class="row"><span class="who">as <b>${esc(M.me.name||"(set your name)")}</b></span><button class="tbtn primary" id="cmSend">Comment</button></div></div>`;
  body.querySelectorAll("[data-resolve]").forEach(b=>b.onclick=()=>{const cm=(M.comments[id]||[]).find(x=>x.id===b.dataset.resolve);if(cm){cm.resolved=!cm.resolved;saveComments();renderDrawer();renderMain();}});
  body.querySelectorAll("[data-delcm]").forEach(b=>b.onclick=()=>{M.comments[id]=(M.comments[id]||[]).filter(x=>x.id!==b.dataset.delcm);saveComments();renderDrawer();renderMain();});
  const send=()=>{const txt=document.getElementById("cmText").value.trim();if(!txt)return;if(!M.me.name){openNameModal(()=>send());return;}M.comments[id]=M.comments[id]||[];M.comments[id].push({id:"c"+Date.now()+Math.random().toString(36).slice(2,6),author:M.me.name,text:txt,ts:Date.now(),resolved:false});saveComments();renderDrawer();renderMain();};
  document.getElementById("cmSend").onclick=send;
  document.getElementById("cmText").addEventListener("keydown",e=>{if((e.metaKey||e.ctrlKey)&&e.key==="Enter")send();});
}

/* =========================== ACTIONS =========================== */
function addScreen(pos){ const id=nextScreenCode(); const firstTag=M.filterCat!=="all"?[M.filterCat]:[]; M.proj.screens[id]={id,name:"New screen",tags:firstTag,phase:(M.proj.phases&&M.proj.phases[0])||"",purpose:"",rules:[],cases:[],entries:[],figmaUrl:null,pos:pos||viewCenterPos()}; M.proj.order.push(id); saveProjectNow(); openScreen(id); toast(id+" added"); }
function delScreen(id){ if(!confirm("Delete "+id+"? Links to/from it are removed.")) return; delete M.proj.screens[id]; M.proj.order=M.proj.order.filter(x=>x!==id); M.proj.transitions=M.proj.transitions.filter(t=>t.from!==id&&t.to!==id); delete M.comments[id]; saveComments(); M.cur=M.proj.order[0]||null; M.drawerOpen=false; saveProjectNow(); renderMain(); renderDrawer(); }

function openCategoryManager(){
  const render=()=>{ const rows=(M.proj.categories||[]).map((c,i)=>{ const n=Object.values(M.proj.screens).filter(s=>(s.tags||[]).includes(c.id)).length;
    return `<div class="crow"><span class="sw" style="background:${catColor(c.id)}"></span><div class="ord"><button data-up="${i}" ${i===0?"disabled":""}>↑</button><button data-down="${i}" ${i===M.proj.categories.length-1?"disabled":""}>↓</button></div><input value="${esc(c.name)}" data-rename="${c.id}"><span class="cnt">${n} screen${n===1?"":"s"}</span><button class="del" data-del="${c.id}">Delete</button></div>`; }).join("");
    return `<h3>Manage categories</h3><p>Your own groupings. A screen can sit in several. Deleting a category just removes the tag — screens stay.</p><div class="cat-mgr">${rows||'<div class="cm-empty">No categories yet.</div>'}</div><div class="acts" style="justify-content:space-between"><button class="tbtn" id="addCatModal">＋ Add category</button><button class="tbtn primary" data-close>Done</button></div>`; };
  openModal(render(),wire);
  function wire(){ const root=document.getElementById("modalRoot");
    root.querySelectorAll("[data-rename]").forEach(inp=>inp.addEventListener("blur",()=>{const c=M.proj.categories.find(x=>x.id===inp.dataset.rename);if(c){c.name=inp.value.trim()||c.name;saveProjectNow();renderMain();}}));
    root.querySelectorAll("[data-del]").forEach(b=>b.onclick=()=>{const id=b.dataset.del;M.proj.categories=M.proj.categories.filter(x=>x.id!==id);Object.values(M.proj.screens).forEach(s=>{s.tags=(s.tags||[]).filter(x=>x!==id);});if(M.filterCat===id)M.filterCat="all";saveProjectNow();renderMain();reopen();});
    root.querySelectorAll("[data-up]").forEach(b=>b.onclick=()=>{const i=+b.dataset.up;[M.proj.categories[i-1],M.proj.categories[i]]=[M.proj.categories[i],M.proj.categories[i-1]];saveProjectNow();renderMain();reopen();});
    root.querySelectorAll("[data-down]").forEach(b=>b.onclick=()=>{const i=+b.dataset.down;[M.proj.categories[i+1],M.proj.categories[i]]=[M.proj.categories[i],M.proj.categories[i+1]];saveProjectNow();renderMain();reopen();});
    root.querySelector("#addCatModal").onclick=()=>{ askModal("New category","Category name","",name=>{ M.proj.categories.push({id:"c"+Date.now().toString(36),name:name}); saveProjectNow(); renderMain(); openCategoryManager(); }); };
  }
  function reopen(){ const m=document.querySelector(".modal"); if(m){m.innerHTML=render();m.querySelectorAll("[data-close]").forEach(b=>b.onclick=closeModal);wire();} }
}

/* projects */
function newProject(){
  openModal(`<h3>New project</h3><p>A fresh map. Add categories and screens once it opens.</p><label>Project name</label><input id="npName" placeholder="e.g. Glide — Vaults v2"><label>Version</label><input id="npVer" placeholder="v1.0"><div class="acts"><button class="tbtn" data-close>Cancel</button><button class="tbtn primary" id="npCreate">Create &amp; open</button></div>`,
   ()=>{ document.getElementById("npName").focus(); document.getElementById("npCreate").onclick=async()=>{ const name=document.getElementById("npName").value.trim()||"Untitled project"; const ver=document.getElementById("npVer").value.trim()||"v1.0"; const id="p"+Date.now().toString(36);
     const proj={id,name,version:ver,schema:2,categories:[{id:"main",name:"Main"}],screens:{},order:[],phases:["Default"],transitions:[],matrix:{cols:[],rows:{}},updatedAt:Date.now()};
     await store.set("gd:proj:"+id,proj,SHARED); M.index.projects.push({id,name,version:ver,updatedAt:proj.updatedAt,screens:0,cats:1}); await saveIndex(); closeModal(); await openProject(id); toast("Project created"); }; });
}
function renameProject(pid){ const e=M.index.projects.find(p=>p.id===pid); if(!e)return;
  openModal(`<h3>Rename project</h3><label>Name</label><input id="rpName" value="${esc(e.name)}"><label>Version</label><input id="rpVer" value="${esc(e.version||"")}"><div class="acts"><button class="tbtn" data-close>Cancel</button><button class="tbtn primary" id="rpSave">Save</button></div>`,
   ()=>{ document.getElementById("rpSave").onclick=async()=>{ const name=document.getElementById("rpName").value.trim()||e.name; const ver=document.getElementById("rpVer").value.trim(); e.name=name;e.version=ver; const f=await jget("gd:proj:"+pid,SHARED); if(f){f.name=name;f.version=ver;f.updatedAt=Date.now();e.updatedAt=f.updatedAt;await store.set("gd:proj:"+pid,f,SHARED);} await saveIndex(); closeModal(); enterHome(); }; });
}
async function duplicateProject(pid){ const f=await jget("gd:proj:"+pid,SHARED); if(!f)return; const id="p"+Date.now().toString(36); const c=JSON.parse(JSON.stringify(f)); c.id=id; c.name=f.name+" (copy)"; c.updatedAt=Date.now(); await store.set("gd:proj:"+id,c,SHARED); M.index.projects.push({id,name:c.name,version:c.version,updatedAt:c.updatedAt,screens:Object.keys(c.screens).length,cats:(c.categories||c.flows||[]).length}); await saveIndex(); enterHome(); toast("Duplicated"); }
async function deleteProject(pid){ const e=M.index.projects.find(p=>p.id===pid); if(!e)return; if(!confirm('Delete "'+e.name+'"? Removes its screens and comments.'))return; M.index.projects=M.index.projects.filter(p=>p.id!==pid); await saveIndex(); await store.set("gd:proj:"+pid,"",SHARED); await store.set("gd:comments:"+pid,"",SHARED); enterHome(); toast("Project deleted"); }

/* modals / topbar */
function openModal(inner,after,cls){ const r=document.getElementById("modalRoot"); r.innerHTML=`<div class="ov" id="ov"><div class="modal ${cls||""}">${inner}</div></div>`; r.querySelectorAll("[data-close]").forEach(b=>b.onclick=closeModal); document.getElementById("ov").addEventListener("mousedown",e=>{if(e.target.id==="ov")closeModal();}); if(after)after(); }
function askModal(title,placeholder,value,cb){
  openModal(`<h3>${esc(title)}</h3><input id="askInp" placeholder="${esc(placeholder||"")}" value="${esc(value||"")}" aria-label="${esc(title)}"><div class="acts"><button class="tbtn" data-close>Cancel</button><button class="tbtn primary" id="askOk">OK</button></div>`,
    ()=>{ const i=document.getElementById("askInp"); i.focus(); if(i.select)i.select();
      const go=()=>{ const v=i.value.trim(); closeModal(); if(v) cb(v); };
      document.getElementById("askOk").onclick=go;
      i.addEventListener("keydown",e=>{ if(e.key==="Enter"){e.preventDefault();go();} }); });
}
function closeModal(){ document.getElementById("modalRoot").innerHTML=""; if(fullOpen){ fullOpen=false; specContainer=document.getElementById("drBody"); renderMain(); renderDrawer(); } }
function openNameModal(then){ openModal(`<h3>Your name</h3><p>Shown on comments so the team knows who flagged what. Your email decides your share role (view / edit).</p><label>Display name</label><input id="meInp" value="${esc(M.me.name)}" placeholder="e.g. Parth"><label>Email <span style="color:var(--muted);font-weight:400">— for share access</span></label><input id="meMail" value="${esc(M.me.email||"")}" placeholder="you@team.com"><div class="acts"><button class="tbtn" data-close>Cancel</button><button class="tbtn primary" id="meSave">Save</button></div>`,
   ()=>{ const inp=document.getElementById("meInp"); inp.focus(); document.getElementById("meSave").onclick=()=>{M.me.name=inp.value.trim();M.me.email=document.getElementById("meMail").value.trim();saveMe();closeModal();if(M.view==="workspace"){renderTopbar();renderDrawer();renderMain();}if(then)then();}; }); }
function openAboutModal(){
  openModal(`<div class="mf-head" style="margin-bottom:10px"><span class="logo" style="color:var(--ink)"><svg viewBox="0 0 24 24" width="24" height="24" fill="none"><g stroke="currentColor" stroke-width="1.2" opacity="0.5"><path d="M5 8L12 5L19 9M5 8L9 18M19 9L15 18M9 18L15 18M12 5L9 18"/></g><g fill="currentColor"><circle cx="5" cy="8" r="1.7"/><circle cx="19" cy="9" r="1.7"/><circle cx="9" cy="18" r="1.7"/><circle cx="15" cy="18" r="1.7"/></g><circle cx="12" cy="5" r="3" fill="var(--blue)"/><circle cx="12" cy="5" r="1.1" fill="#fff"/></svg></span><b>Backstory</b></div>
    <div class="about-body">
      <p>Every screen has a <span class="star">backstory</span> — how you got here, what you can do, and where it leads next. In a handoff, that context is exactly what goes missing: a developer opens a frame with no idea how anyone reached it.</p>
      <p>So this is a wall of screens with the string still attached. Drop each screen as a node, draw the links that connect them, and every screen quietly remembers how it's reached and where it goes — so anyone can open one and see the whole journey around it.</p>
      <p style="color:var(--muted)">The name? Because the most useful question in any handoff is "wait — how do we even get to this screen?"</p>
    </div>
    <div class="acts"><button class="tbtn primary" data-close>Close</button></div>`);
}
function openShareModal(){
  const mode=storeMode();
  const base=location.origin+location.pathname;
  const link=esc(base+"#p="+M.proj.id);
  const shareable=(mode==="backend"||mode==="artifact");

  // To assign roles you must be identifiable — capture your email first.
  if(shareable && !((M.me.email||"").trim())){
    openModal(`<h3>Set your email to manage access</h3><p>Roles are assigned by email, so tell us who you are first. Saved on this device only.</p><label>Display name</label><input id="sName" value="${esc(M.me.name)}" placeholder="e.g. Parth"><label>Your email</label><input id="sMail" type="email" placeholder="you@team.com"><div class="acts"><button class="tbtn" data-close>Cancel</button><button class="tbtn primary" id="sSet">Continue</button></div>`,()=>{
      const mi=document.getElementById("sMail"); mi.focus();
      document.getElementById("sSet").onclick=async()=>{ const em=mi.value.trim(); if(!em){mi.focus();return;} M.me.name=document.getElementById("sName").value.trim()||M.me.name; M.me.email=em; await saveMe(); renderTopbar(); openShareModal(); };
    });
    return;
  }

  const roleOpts=cur=>`<option value="editor" ${cur==="editor"?"selected":""}>Editor</option><option value="viewer" ${cur!=="editor"?"selected":""}>Viewer</option>`;
  const myEmail=((M.me.email||"").trim()).toLowerCase();
  const peopleRows=(M.people||[]).map((p,i)=>{ const you=(p.email||"").toLowerCase()===myEmail;
    return `<div class="sp-row">
      <span class="sp-av">${esc(initials(p.name||p.email))}</span>
      <span class="sp-id"><b>${esc(p.name||(p.email||"").split("@")[0])}${you?" (you)":""}</b><small>${esc(p.email)}</small></span>
      <select data-prole="${i}" class="sp-role">${roleOpts(p.role)}</select>
      <button class="tbtn sp-copy" data-pmail="${i}" title="Email this person their invite link">Email</button>
      <button class="tbtn sp-copy" data-pinvite="${i}" title="Copy this person's invite link">Copy</button>
      <button class="icon-del" data-prem="${i}" aria-label="Remove ${esc(p.email)}">×</button>
    </div>`; }).join("");

  let b;
  if(shareable){
    const roster=(M.people||[]).length
      ? `<div class="sp-list">${peopleRows}</div>`
      : `<div class="share-box" style="margin:6px 0">No one invited yet — <b>anyone with the link can edit</b>. Add a person below to switch on view / edit roles.</div>`;
    b=`<div class="share-box">• Hosted with a <b>shared backend</b> — everyone sees the same map, screens and comments, live.<br>• Invite people by email and give each <b>Editor</b> or <b>Viewer</b> access, then send them their invite link.<br>• <b>Honor system:</b> roles lock the UI, but anyone with the raw link could still edit — this isn't a security boundary.</div>
      <label class="sp-label">People with access</label>${roster}
      <div class="sp-add"><input id="spEmail" type="email" placeholder="email to invite…"><input id="spName" placeholder="name (optional)"><select id="spRole">${roleOpts("viewer")}</select><button class="tbtn primary" id="spAdd">Add</button></div>
      <label class="sp-label">Project link</label>
      <input id="shareUrl" class="sp-linkinput" readonly value="${link}">
      <div class="acts"><button class="tbtn" id="shareCopy">Copy link</button><button class="tbtn" data-close>Done</button></div>`;
  } else {
    b=`<div class="share-box">• Right now this saves to <b>this browser only</b> — others won't see your edits or roles.<br>• To share with people and assign view / edit access, <b>host it</b> (the Django backend, or Vercel + KV — see the README). Once a backend is connected, this dialog manages people and roles.</div>
      <div class="acts"><button class="tbtn" data-close>Done</button></div>`;
  }

  openModal(`<h3>Share &amp; access</h3>${b}`,()=>{
    const c=document.getElementById("shareCopy"); if(c) c.onclick=()=>{const i=document.getElementById("shareUrl");i.select();navigator.clipboard&&navigator.clipboard.writeText(i.value);toast("Link copied");};
    const refresh=async()=>{ await savePeople(); renderTopbar(); renderMain(); renderDrawer(); openShareModal(); };
    const add=document.getElementById("spAdd");
    if(add) add.onclick=async()=>{
      const em=(document.getElementById("spEmail").value||"").trim(); if(!em){document.getElementById("spEmail").focus();return;}
      const nm=(document.getElementById("spName").value||"").trim();
      const role=document.getElementById("spRole").value;
      M.people=M.people||[];
      ensureOwnerEditor(); // keep yourself an editor once access becomes restricted
      const ex=M.people.find(p=>(p.email||"").toLowerCase()===em.toLowerCase());
      if(ex){ ex.role=role; if(nm) ex.name=nm; } else M.people.push({email:em,name:nm,role});
      await refresh();
    };
    document.querySelectorAll("[data-prole]").forEach(sel=>sel.onchange=async()=>{ M.people[+sel.dataset.prole].role=sel.value; await refresh(); });
    document.querySelectorAll("[data-prem]").forEach(btn=>btn.onclick=async()=>{ M.people.splice(+btn.dataset.prem,1); await refresh(); });
    document.querySelectorAll("[data-pinvite]").forEach(btn=>btn.onclick=()=>{ const p=M.people[+btn.dataset.pinvite]; const inv=base+"#p="+M.proj.id+"&as="+encodeURIComponent(p.email);
      if(navigator.clipboard&&navigator.clipboard.writeText) navigator.clipboard.writeText(inv).then(()=>toast("Invite link for "+(p.name||p.email)+" copied")).catch(()=>toast(inv)); else toast(inv); });
    document.querySelectorAll("[data-pmail]").forEach(btn=>btn.onclick=async()=>{
      const p=M.people[+btn.dataset.pmail]; const inv=base+"#p="+M.proj.id+"&as="+encodeURIComponent(p.email);
      const old=btn.textContent; btn.disabled=true; btn.textContent="Sending…";
      try{
        const r=await fetch("/api/invite",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({email:p.email,role:p.role,link:inv,project:M.proj.name,inviter:M.me.name||M.me.email})});
        const j=await r.json().catch(()=>({}));
        if(r.ok&&j.sent&&j.backend==="smtp") toast("Invite emailed to "+p.email);
        else if(r.ok&&j.sent) toast("No mail provider set — invite was logged to the server console. Use Copy instead.");
        else toast("Couldn't send email"+(j.error?": "+j.error:"")+" — use Copy.");
      }catch(e){ toast("Email needs the Django backend running — use Copy instead."); }
      btn.disabled=false; btn.textContent=old;
    });
  },"modal-share");
}
function exportMarkdown(){ const p=M.proj; let md=`# ${p.name}\n## Flow spec ${p.version||""}\n\n`;
  (p.categories||[]).forEach(c=>{ const ids=p.order.filter(id=>(p.screens[id].tags||[]).includes(c.id)); if(!ids.length)return; md+=`\n## ${c.name}\n\n`;
    ids.forEach(id=>{ const s=p.screens[id]; md+=`### ${id} · ${s.name}\n`; if(s.phase)md+=`*Phase: ${s.phase}*\n\n`; if(s.purpose)md+=`${s.purpose}\n\n`;
      const tin=transTo(id),tout=transFrom(id);
      if(s.entries&&s.entries.length) md+=`**Entry:** ${s.entries.map(e=>e.trigger).join("; ")}\n\n`;
      if(tin.length) md+=`**Reached from:** ${tin.map(t=>`${t.from} (${t.trigger||t.type})`).join(", ")}\n\n`;
      if(tout.length) md+=`**Goes to:** ${tout.map(t=>`${t.to} (${t.trigger||t.type})`).join(", ")}\n\n`;
      if(s.rules&&s.rules.length){md+=`**Rules & notes**\n`;s.rules.forEach(r=>md+=`- ${r}\n`);md+=`\n`;}
      if(s.cases&&s.cases.length){md+=`**Edge cases**\n`;s.cases.forEach(r=>md+=`- ${r}\n`);md+=`\n`;}
      if(s.figmaUrl)md+=`[Figma frame](${s.figmaUrl})\n\n`;
      const cm=(M.comments[id]||[]).filter(x=>!x.resolved); if(cm.length){md+=`**Open comments**\n`;cm.forEach(x=>md+=`- ${x.author}: ${x.text}\n`);md+=`\n`;} md+=`---\n\n`; }); });
  if(navigator.clipboard&&navigator.clipboard.writeText) navigator.clipboard.writeText(md).then(()=>toast("Markdown copied")).catch(()=>showMd(md)); else showMd(md);
  function showMd(t){ openModal(`<h3>Export — Markdown</h3><textarea style="height:300px;font-family:var(--mono);font-size:12px">${esc(t)}</textarea><div class="acts"><button class="tbtn primary" data-close>Close</button></div>`); }
}
function wireGlobal(){
  document.getElementById("projSel").onchange=e=>openProject(e.target.value);
  document.getElementById("modeToggle").onclick=()=>{ if(!canEdit()){toast("You have view-only access — ask an editor to invite you as an editor.");return;} M.mode=isEdit()?"view":"edit";savePrefs();renderAll();};
  document.querySelectorAll("#viewSeg button").forEach(b=>b.onclick=()=>{M.viewMode=b.dataset.view;if(M.viewMode==="flow")M._fit=true;savePrefs();renderTopbar();renderMain();});
  document.getElementById("shareBtn").onclick=openShareModal;
  document.getElementById("exportBtn").onclick=exportMarkdown;
  document.getElementById("meChip").onclick=()=>openNameModal();
  document.getElementById("brandBtn").onclick=()=>{M.drawerOpen=false;enterHome();};
}
boot();
