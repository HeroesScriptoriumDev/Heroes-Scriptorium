/* Standalone command center. Does not modify messaging.js, friends.js or profile_en.js.
   API contracts adapted from those files; presence.js is loaded unchanged.
   Backend-required features intentionally have no fabricated endpoints. */
(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const token = localStorage.getItem("token");
  let userId = null;
  try {
    const part = token.split(".")[1].replace(/-/g,"+").replace(/_/g,"/");
    userId = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(part), c => c.charCodeAt(0)))).user?.id ?? null;
  } catch {}
  const key = "hs.command.v1." + (userId ?? "unknown");
  const readPrefs = () => {try {return JSON.parse(localStorage.getItem(key)) || {}} catch {return {}}};
  const prefs = readPrefs();
  const pins = new Set(Array.isArray(prefs.pins) ? prefs.pins.map(String) : []);
  const archives = new Set(Array.isArray(prefs.archives) ? prefs.archives.map(String) : []);
  const drafts = new Map();
  const state = {view:"inbox",filter:"all",threads:[],friends:[],requests:[],active:null,recipients:[],newThread:null,loading:false,posting:false,composing:false,threadVersion:0,searchVersion:0,recipientVersion:0,lastMessages:null};
  const same = (a,b) => String(a) === String(b);
  const el = (tag, cls, value) => { const n=document.createElement(tag); if(cls)n.className=cls; if(value!=null)n.textContent=value; return n; };
  const btn = (label, handler, cls="") => {const n=el("button",cls,label);n.type="button";n.addEventListener("click",handler);return n;};
  const nameOf = u => u.display_name || u.username || "Unknown adventurer";
  const threadName = t => t.is_group ? t.name || "Group Thread" : t.other_display_name || t.other_username || "Unknown";
  const unread = t => Math.max(0,Number(t.unread_count)||0);
  const dateText = v => {const d=new Date(v);return v && !isNaN(d) ? d.toLocaleString([], {month:"short",day:"numeric",hour:"numeric",minute:"2-digit"}) : "";};
  const threadViews = new Set(["inbox","direct","group","pinned","archived"]);
  const features = {
    announcements:["Announcements","Official platform and campaign notices are not exposed by the supplied messaging API."],
    invitations:["Party invitations","Accepting or declining invitations needs invitation records and authorized endpoints."],
    applications:["Campaign applications","Application workflows and status updates require dedicated endpoints."],
    notifications:["Notifications","Unread messages and friend requests work now; unified alerts, mentions and reminders require a notifications API."],
    resources:["Shared resources","Uploading and retrieving files requires authenticated storage and resource permissions."],
    campaign:["Campaign channels","Campaign-specific channels, member rosters, announcements and DM-only access require campaign-thread associations and server-side authorization."]
  };
  let toastTimer;
  function toast(message){$("toast").textContent=message;$("toast").hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$("toast").hidden=true,4500);}
  window.showToast=toast; // Used by existing presence.js
  async function api(path,method="GET",body,auth="token"){
    if(!token)throw Error("Sign in to Heroes Scriptorium first.");
    const headers={Accept:"application/json",...(auth==="bearer"?{Authorization:"Bearer "+token}:{token})};
    if(body!==undefined)headers["Content-Type"]="application/json";
    const controller=new AbortController(); const timeout=setTimeout(()=>controller.abort(),10000);
    try{
      const r=await fetch("/api"+path,{method,headers,signal:controller.signal,...(body===undefined?{}:{body:JSON.stringify(body)})});
      const data=await r.json().catch(()=>({}));
      if(!r.ok)throw Error(data.error || "Request failed (HTTP "+r.status+").");
      return data;
    }finally{clearTimeout(timeout);}
  }
  const empty=(target,message)=>target.replaceChildren(el("p","list-empty",message));
  const savePrefs=()=>{try{localStorage.setItem(key,JSON.stringify({pins:[...pins],archives:[...archives]}));}catch{toast("Could not save local preferences.");}};
  const showPanel=id=>{for(const panel of ["emptyPanel","conversation","composePanel","socialPanel","featurePanel"])$(panel).hidden=panel!==id;};
  function mobileWorkspace(){ $("command").classList.add("workspace-open");$("command").classList.remove("nav-open");$("navToggle").setAttribute("aria-expanded","false");}
  function mobileList(){ $("command").classList.remove("workspace-open"); }
  function setDetails(open){$("command").classList.toggle("details-open",open);$("command").classList.toggle("details-hidden",!open);$("detailsToggle").setAttribute("aria-expanded",String(open));$("desktopDetailsToggle").setAttribute("aria-expanded",String(open));}
  function clearActive(){
    if(state.active && !$("conversation").hidden)drafts.set(String(state.active.id),$("reply").value);
    state.active=null;state.threadVersion++;state.lastMessages=null;
    $("detailIdentity").replaceChildren(el("div","avatar large","✦"),el("h3","","Communications"),el("p","","Select a conversation."));
    $("detailTools").textContent="Pin or archive a selected conversation.";
  }
  function updateCounts(){
    $("inboxCount").textContent=state.threads.reduce((n,t)=>n+(!archives.has(String(t.id))?unread(t):0),0)||"";
    $("friendCount").textContent=state.friends.length||"";
    $("requestCount").textContent=state.requests.length||"";
  }
  function setView(view, campaignName){
    if(state.posting){toast("Please wait for your message to finish sending.");return;}
    clearActive();state.composing=false;state.view=view;state.filter="all";state.searchVersion++;
    $("listSearch").value="";$("roleField").hidden=view!=="discover";$("threadFilters").hidden=!threadViews.has(view);
    document.querySelectorAll(".nav-item").forEach(n=>{const active=n.dataset.view===view && (view!=="campaign"||n.dataset.campaign===campaignName);n.classList.toggle("active",active);if(active)n.setAttribute("aria-current","page");else n.removeAttribute("aria-current");});
    document.querySelectorAll("[data-filter]").forEach(n=>n.classList.toggle("active",n.dataset.filter==="all"));
    const labels={inbox:"Inbox",direct:"Direct messages",group:"Group messages",pinned:"Pinned",archived:"Archived",friends:"Friends",requests:"Friend requests",discover:"Find adventurers"};
    $("listTitle").textContent=campaignName||labels[view]||features[view]?.[0]||view;
    $("listSubtitle").textContent=threadViews.has(view)?"Your correspondence":view==="discover"?"Search by name or role":view==="friends"?"Your adventuring allies":view==="requests"?"Incoming friend requests":"Campaign communications";
    $("listSearch").placeholder=view==="discover"?"Search adventurers…":threadViews.has(view)?"Search conversations…":"Filter people…";
    $("listSearch").hidden=!!features[view];$("refresh").hidden=!!features[view];
    $("command").classList.remove("nav-open");$("navToggle").setAttribute("aria-expanded","false");mobileList();
    if(threadViews.has(view)){showPanel("emptyPanel");renderThreads();refreshThreads();}
    else if(features[view]){empty($("items"),"This section is not connected yet.");$("featureTitle").textContent=campaignName||features[view][0];$("featureDescription").textContent=features[view][1];showPanel("featurePanel");mobileWorkspace();}
    else{showPanel("socialPanel");$("socialTitle").textContent=labels[view];$("socialDescription").textContent=view==="requests"?"Accept or decline incoming requests.": "Select a person to send a message or view their profile.";if(view==="discover")empty($("items"),"Enter at least two characters.");else refreshSocial();}
  }
  function renderThreads(){
    if(!threadViews.has(state.view))return;
    const q=$("listSearch").value.toLowerCase();
    const list=state.threads.filter(t=>{
      const id=String(t.id);
      if(state.view==="archived"?!archives.has(id):archives.has(id))return false;
      if(state.view==="direct"&&t.is_group || state.view==="group"&&!t.is_group || state.view==="pinned"&&!pins.has(id))return false;
      if(state.filter==="unread"&&!unread(t) || state.filter==="pinned"&&!pins.has(id))return false;
      return (threadName(t)+" "+(t.last_message||"")).toLowerCase().includes(q);
    }).sort((a,b)=>Number(pins.has(String(b.id)))-Number(pins.has(String(a.id))) || (new Date(b.last_message_at||0)-new Date(a.last_message_at||0)));
    const wrap=$("items");wrap.replaceChildren();
    if(!list.length){empty(wrap,"No conversations match this view.");return;}
    for(const t of list){
      const row=btn("",()=>openThread(t),"thread"+(state.active&&same(state.active.id,t.id)?" active":""));
      const avatar=el("span","avatar",t.is_group?"♟":threadName(t).slice(0,1).toUpperCase());
      const info=el("span","thread-info");info.append(el("strong","",(pins.has(String(t.id))?"★ ":"")+threadName(t)),el("small","",t.last_message||"No messages yet."));
      const meta=el("span","thread-meta",dateText(t.last_message_at));if(unread(t)){meta.append(el("br"),el("span","unread",unread(t)));}
      row.append(avatar,info,meta);if(state.active&&same(state.active.id,t.id))row.setAttribute("aria-current","true");wrap.append(row);
    }
  }
  let refreshBusy=false;
  async function refreshThreads(silent=false){
    if(refreshBusy)return;refreshBusy=true;
    try{const d=await api("/messages/threads");state.threads=Array.isArray(d.threads)?d.threads:[];updateCounts();renderThreads();}
    catch(e){if(!silent){if(!state.threads.length&&threadViews.has(state.view))empty($("items"),e.message);toast(e.message);}}
    finally{refreshBusy=false;}
  }
  async function markRead(id){try{await api("/messages/threads/"+encodeURIComponent(id)+"/read","PATCH");for(const t of state.threads)if(same(t.id,id))t.unread_count=0;updateCounts();renderThreads();}catch(e){console.warn("Read receipt:",e.message);}}
  async function openThread(t, force=false){
    if(state.posting&&!force){toast("Please wait for your message to finish sending.");return;}
    clearActive();state.composing=false;state.active=t;state.lastMessages=null;state.threadVersion++;
    if(!threadViews.has(state.view)){state.view="inbox";$("listTitle").textContent="Inbox";$("listSubtitle").textContent="Your correspondence";$("listSearch").hidden=false;$("refresh").hidden=false;$("threadFilters").hidden=false;$("roleField").hidden=true;$("listSearch").value="";$("listSearch").placeholder="Search conversations…";state.filter="all";document.querySelectorAll(".nav-item").forEach(n=>{const active=n.dataset.view==="inbox";n.classList.toggle("active",active);if(active)n.setAttribute("aria-current","page");else n.removeAttribute("aria-current");});document.querySelectorAll("[data-filter]").forEach(n=>n.classList.toggle("active",n.dataset.filter==="all"));}
    $("threadTitle").textContent=threadName(t);$("threadSub").textContent=t.is_group?"Group conversation":"Private correspondence";
    $("reply").value=drafts.get(String(t.id))||"";empty($("messageHistory"),"Loading messages…");showPanel("conversation");mobileWorkspace();renderThreads();updateDetails();await loadMessages(true);
  }
  function updateDetails(){
    const t=state.active;if(!t)return;
    const id=String(t.id);
    $("pinThread").textContent=pins.has(id)?"★ Unpin":"☆ Pin";$("archiveThread").textContent=archives.has(id)?"Restore":"Archive";
    $("detailIdentity").replaceChildren(el("div","avatar large",t.is_group?"♟":threadName(t).charAt(0)),el("h3","",threadName(t)),el("p","",t.is_group?"Group conversation":"Direct message"));
    $("detailTools").textContent=(pins.has(id)?"Pinned · ":"")+(archives.has(id)?"Archived":"Active conversation");
  }
  let historyBusy=false;
  async function loadMessages(initial=false){
    const t=state.active;if(!t)return;
    if(historyBusy&&!initial)return;
    const version=state.threadVersion;historyBusy=true;
    try{
      const d=await api("/messages/threads/"+encodeURIComponent(t.id));
      if(version!==state.threadVersion)return;
      const msgs=Array.isArray(d.messages)?d.messages:[];const sig=JSON.stringify(msgs);
      if(sig!==state.lastMessages){
        const wrap=$("messageHistory"),nearBottom=wrap.scrollHeight-wrap.scrollTop-wrap.clientHeight<90,oldScroll=wrap.scrollTop;
        wrap.replaceChildren();let lastDate="";
        for(const m of msgs){
          const dt=new Date(m.created_at),day=isNaN(dt)?"":dt.toLocaleDateString();
          if(day!==lastDate){wrap.append(el("div","date-divider",day));lastDate=day;}
          const own=userId!==null&&same(m.sender_id,userId),name=own?"You":m.sender_display_name||m.sender_username||"Unknown";
          const row=el("div","message"+(own?" own":""));const body=el("div");body.append(el("div","bubble",m.content||""),el("small","",name+" · "+dateText(m.created_at)));row.append(el("span","avatar",name[0]),body);wrap.append(row);
        }
        if(!msgs.length)empty(wrap,"No messages yet. Send the first one.");
        state.lastMessages=sig;wrap.scrollTop=initial||nearBottom?wrap.scrollHeight:oldScroll;
      }
      if(document.visibilityState==="visible" && version===state.threadVersion)await markRead(t.id);
    }catch(e){if(version===state.threadVersion&&initial)empty($("messageHistory"),e.message);else console.warn("Message polling:",e.message);}
    finally{historyBusy=false;}
  }
  async function sendReply(e){
    e.preventDefault();const t=state.active,content=$("reply").value.trim();if(!t||!content||state.posting)return;
    state.posting=true;$("sendReply").disabled=true;
    try{await api("/messages/threads/"+encodeURIComponent(t.id),"POST",{content});if($("reply").value.trim()===content)$("reply").value="";drafts.delete(String(t.id));await loadMessages(true);await refreshThreads(true);}
    catch(err){toast(err.message);}
    finally{state.posting=false;$("sendReply").disabled=false;$("reply").focus();}
  }
  function compose(person){
    if(state.posting)return;
    clearActive();state.composing=true;state.recipients=person?[person]:[];state.newThread=null;state.recipientVersion++;
    $("recipientSearch").value="";$("recipientResults").replaceChildren();$("groupName").value="";$("newContent").value="";renderRecipients();showPanel("composePanel");mobileWorkspace();$("recipientSearch").focus();
  }
  function renderRecipients(){
    const wrap=$("recipients");wrap.replaceChildren();
    for(const u of state.recipients){const chip=el("span","chip",nameOf(u));const remove=btn("×",()=>{if(state.posting||state.newThread)return;state.recipients=state.recipients.filter(x=>!same(x.id,u.id));renderRecipients();});remove.setAttribute("aria-label","Remove "+nameOf(u));remove.disabled=!!state.newThread||state.posting;chip.append(remove);wrap.append(chip);}
    $("groupField").hidden=state.recipients.length<2;$("recipientSearch").disabled=!!state.newThread||state.posting;$("groupName").disabled=!!state.newThread||state.posting;
    $("sendNew").disabled=state.posting||!state.recipients.length||!$("newContent").value.trim();
  }
  let recipientTimer;
  function recipientSearch(){
    clearTimeout(recipientTimer);const version=++state.recipientVersion,q=$("recipientSearch").value.trim();const wrap=$("recipientResults");wrap.replaceChildren();if(q.length<2)return;
    recipientTimer=setTimeout(async()=>{try{const d=await api("/search/users?q="+encodeURIComponent(q)+"&limit=8");if(version!==state.recipientVersion||!state.composing)return;
      for(const u of d.users||[]){if(same(u.id,userId)||state.recipients.some(x=>same(x.id,u.id)))continue;wrap.append(btn(nameOf(u)+"  @"+(u.username||""),()=>{if(state.posting||state.newThread)return;if(state.recipients.some(x=>same(x.id,u.id)))return;state.recipients.push(u);state.recipientVersion++;$("recipientSearch").value="";wrap.replaceChildren();renderRecipients();},"recipient"));}
      if(!wrap.children.length)empty(wrap,"No matching recipients.");
    }catch(e){if(version===state.recipientVersion)empty(wrap,e.message);}},300);
  }
  async function sendNew(e){
    e.preventDefault();const content=$("newContent").value.trim();if(!content||!state.recipients.length||state.posting)return;
    state.posting=true;renderRecipients();$("cancelCompose").disabled=true;
    try{
      const group=state.recipients.length>1, name=$("groupName").value.trim()||"Group Thread";
      if(!state.newThread){const d=await api("/messages/threads","POST",group?{name,member_ids:state.recipients.map(u=>u.id)}:{recipient_id:state.recipients[0].id});if(d.thread_id==null)throw Error("Server did not return a thread ID.");state.newThread={id:d.thread_id,is_group:group,name,other_display_name:nameOf(state.recipients[0])};}
      await api("/messages/threads/"+encodeURIComponent(state.newThread.id),"POST",{content});
      const created=state.newThread;state.newThread=null;await refreshThreads(true);await openThread(state.threads.find(t=>same(t.id,created.id))||created,true);
    }catch(err){toast(err.message+(state.newThread?" — conversation created; retry sending the message.":""));}
    finally{state.posting=false;$("cancelCompose").disabled=false;renderRecipients();}
  }
  function statusOf(u){return ["online","away","busy"].includes(u.online_status)?u.online_status:"offline";}
  function renderAllies(){const wrap=$("onlineAllies");wrap.replaceChildren();for(const u of state.friends.filter(u=>u.online_status==="online")){const row=el("div","online-person");row.append(el("span","status-dot online"),btn(nameOf(u),()=>compose(u)));wrap.append(row);}if(!wrap.children.length)wrap.append(el("p","","No online friends."));}
  const profileLink=u=>{const link=el("a","control","Profile");link.href="public_profile_en.html?id="+encodeURIComponent(u.id);return link;};
  function personCard(u,actions){const card=el("article","person");const main=el("div","person-main"),info=el("div");info.append(el("strong","",nameOf(u)),el("div","",u.username?"@"+u.username:""));const status=el("small","",statusOf(u));info.append(status);main.append(el("span","avatar",nameOf(u)[0]),info);card.append(main,actions);return card;}
  async function friendAction(u,action,method="POST",confirmText=""){
    if(confirmText&&!confirm(confirmText))return;
    try{await api("/friends/"+(action?action+"/":"")+encodeURIComponent(u.id),method);toast("Friend status updated.");await refreshSocial();if(state.view==="discover")await discover();}
    catch(e){toast(e.message);}
  }
  function socialActions(u,view,status){
    const actions=el("div","person-actions");
    const blocked=status==="blocked_by_me"||status==="blocked_by_them";
    if(view!=="requests"&&!blocked)actions.append(btn("Message",()=>compose(u)));
    actions.append(profileLink(u));
    const add=(label,path,method,confirmation)=>actions.append(btn(label,()=>friendAction(u,path,method,confirmation)));
    if(view==="requests"||status==="pending_received"){add("Accept","accept","PATCH");add("Decline","decline","PATCH");}
    else if(view==="friends"||status==="accepted"){add("Remove","","DELETE","Remove "+nameOf(u)+" from friends?");add("Block","block","POST","Block "+nameOf(u)+"?");}
    else if(status==="pending_sent")add("Cancel request","cancel","DELETE");
    else if(status==="blocked_by_me")add("Unblock","unblock","POST");
    else if(status===null){add("Add friend","request","POST");add("Block","block","POST","Block "+nameOf(u)+"?");}
    else if(status==="blocked_by_them")actions.append(el("small","","Unavailable"));
    return actions;
  }
  function renderSocial(){
    if(!["friends","requests"].includes(state.view))return;
    const view=state.view,q=$("listSearch").value.trim().toLowerCase(),items=(view==="friends"?state.friends:state.requests).filter(u=>nameOf(u).toLowerCase().includes(q)||(u.username||"").toLowerCase().includes(q));
    const wrap=$("items");wrap.replaceChildren();for(const u of items)wrap.append(personCard(u,socialActions(u,view)));
    if(!items.length)empty(wrap,view==="friends"?"No matching friends.":"No pending requests.");
  }
  async function refreshSocial(silent=false){
    const result=await Promise.allSettled([api("/friends"),api("/friends/requests")]);
    if(result[0].status==="fulfilled")state.friends=result[0].value.friends||[];
    if(result[1].status==="fulfilled")state.requests=result[1].value.requests||[];
    updateCounts();renderAllies();renderSocial();
    const index=state.view==="friends"?0:state.view==="requests"?1:-1;
    if(index>=0&&result[index].status==="rejected"&&!silent)empty($("items"),result[index].reason.message);
  }
  let searchTimer;
  async function discover(){
    const version=++state.searchVersion,q=$("listSearch").value.trim(),role=$("roleFilter").value,wrap=$("items");
    if(q.length<2){empty(wrap,"Enter at least two characters.");return;}
    empty(wrap,"Searching…");
    try{
      const d=await api("/search/users?q="+encodeURIComponent(q)+"&role="+encodeURIComponent(role));
      if(version!==state.searchVersion||state.view!=="discover")return;wrap.replaceChildren();
      for(const u of d.users||[]){if(same(u.id,userId))continue;
        const placeholder=el("div","person-actions","Loading friend status…"),card=personCard(u,placeholder);wrap.append(card);
        api("/friends/status/"+encodeURIComponent(u.id)).then(r=>{if(card.isConnected)placeholder.replaceWith(socialActions(u,"discover",r.status||null));}).catch(()=>{if(card.isConnected)placeholder.replaceChildren(el("small","","Friend status unavailable."),profileLink(u));});
      }
      if(!wrap.children.length)empty(wrap,"No adventurers found.");
    }catch(e){if(version===state.searchVersion&&state.view==="discover")empty(wrap,e.message);}
  }
  async function loadCampaigns(){
    const nav=$("campaignNav");
    // Existing Tavern /player/campaigns contract uses Bearer authorization.
    try{const d=await api("/player/campaigns","GET",undefined,"bearer");const campaigns=Array.isArray(d)?d:d.campaigns||[];nav.replaceChildren();
      for(const c of campaigns){const name=c.name||c.campaign_name||"Campaign",b=btn("♜  "+name,()=>setView("campaign",name),"nav-item");b.dataset.view="campaign";b.dataset.campaign=name;nav.append(b);}
      if(!campaigns.length)nav.append(el("small","list-empty","No campaigns."));
    }catch{nav.append(el("small","list-empty","Campaign list unavailable."));}
  }
  document.querySelectorAll(".nav-item[data-view]").forEach(b=>b.addEventListener("click",()=>setView(b.dataset.view)));
  document.querySelectorAll("[data-filter]").forEach(b=>b.addEventListener("click",()=>{state.filter=b.dataset.filter;document.querySelectorAll("[data-filter]").forEach(n=>n.classList.toggle("active",n===b));renderThreads();}));
  $("listSearch").addEventListener("input",()=>{if(state.view==="discover"){clearTimeout(searchTimer);state.searchVersion++;searchTimer=setTimeout(discover,350);}else if(threadViews.has(state.view))renderThreads();else renderSocial();});
  $("roleFilter").addEventListener("change",discover);
  $("newMessage").addEventListener("click",()=>compose());$("emptyCompose").addEventListener("click",()=>compose());
  $("cancelCompose").addEventListener("click",()=>{if(!state.posting){state.composing=false;state.recipientVersion++;showPanel("emptyPanel");mobileList();}});
  $("recipientSearch").addEventListener("input",recipientSearch);$("newContent").addEventListener("input",renderRecipients);
  $("newForm").addEventListener("submit",sendNew);$("replyForm").addEventListener("submit",sendReply);
  $("reply").addEventListener("keydown",e=>{if((e.ctrlKey||e.metaKey)&&e.key==="Enter"){e.preventDefault();$("replyForm").requestSubmit();}});
  $("pinThread").addEventListener("click",()=>{if(!state.active)return;const id=String(state.active.id);pins.has(id)?pins.delete(id):pins.add(id);savePrefs();updateDetails();renderThreads();});
  $("archiveThread").addEventListener("click",()=>{if(!state.active)return;const id=String(state.active.id);archives.has(id)?archives.delete(id):archives.add(id);savePrefs();updateCounts();updateDetails();renderThreads();});
  $("refresh").addEventListener("click",()=>{if(threadViews.has(state.view))refreshThreads();else if(state.view==="discover")discover();else refreshSocial();});
  $("navToggle").addEventListener("click",()=>{const open=$("command").classList.toggle("nav-open");$("navToggle").setAttribute("aria-expanded",String(open));});
  $("listToggle").addEventListener("click",()=>{mobileList();$("command").classList.remove("nav-open");});
  $("detailsToggle")?.addEventListener("click", () =>
  setDetails(!$("command").classList.contains("details-open"))
);

$("closeDetails")?.addEventListener("click", () =>
  setDetails(false)
);

$("desktopDetailsToggle")?.addEventListener("click", () =>
  setDetails($("command").classList.contains("details-hidden"))
);
  document.addEventListener("keydown",e=>{if(e.key==="Escape"){$("command").classList.remove("nav-open");$("navToggle").setAttribute("aria-expanded","false");setDetails(false);}});
  if(!token){$("notice").hidden=false;$("notice").textContent="Sign in to Heroes Scriptorium to load your messages and friends.";empty($("items"),"No authenticated session.");}
  else{refreshThreads();refreshSocial(true);loadCampaigns();
    // Existing messaging polls every 8s; friends refresh every 30s.
    setInterval(()=>{if(document.hidden)return;if(state.active&&!state.posting)loadMessages();refreshThreads(true);},8000);
    setInterval(()=>{if(!document.hidden)refreshSocial(true);},30000);
  }
})();

const returnSource = new URLSearchParams(window.location.search).get("from");
function returnToPreviousPage() {
  const source = new URLSearchParams(
    window.location.search
  ).get("from");

  window.location.href = source === "profile"
    ? "profile_en.html"
    : "tavern_en.html";
}

document.addEventListener("DOMContentLoaded", () => {
   const returnBtn = document.getElementById("returnBtn");

   if (returnBtn) {
      returnBtn.textContent = returnSource === "profile" ? "← Return to Profile" : "← Return to Tavern";
   }
});
