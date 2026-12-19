'use strict';

const S = window.HSSchedule;
const $ = id => document.getElementById(id);
const state = {
  view: new Date(new Date().getFullYear(),new Date().getMonth(),1),
  day:S.localDay(new Date()), filter:'all', selected:null,
  campaigns:[], events:[], upcoming:[], editId:null, busy:false, seq:0
};
const monthName = d => d.toLocaleDateString(undefined,{month:'long',year:'numeric'});
const dateFromKey = k => { const [y,m,d]=k.split('-').map(Number); return new Date(y,m-1,d); };
const node = (tag,cls,text) => {const x=document.createElement(tag);if(cls)x.className=cls;if(text!==undefined)x.textContent=text;return x;};
function button(text,cls,fn) {const b=node('button',cls,text);b.type='button';b.addEventListener('click',fn);return b;}
function status(text='',error=false) {$('message').textContent=text;$('message').classList.toggle('error',error);}
function gridStart() {const d=new Date(state.view);d.setDate(1-d.getDay());return d;}
const visible = e => state.filter==='all'||String(e.campaign_id)===state.filter;
const dmCampaigns = () => state.campaigns.filter(c=>c.role==='dm'&&c.status==='active');
const canChange = e => e.can_manage&&e.status==='scheduled'&&Date.parse(e.starts_at)>Date.now();
const allEvents = () => [...new Map([...state.upcoming,...state.events].map(e=>[e.id,e])).values()];
const eventById = id => allEvents().find(e=>String(e.id)===String(id));

async function refresh(quiet=false) {
  const seq=++state.seq;
  const from=gridStart(), to=new Date(from);to.setDate(to.getDate()+42);
  try {
    const [campaigns,events,upcoming]=await Promise.all([
      S.request('/my'),S.range(from,to),S.upcoming()
    ]);
    if(seq!==state.seq)return;
    const oldUpcoming=new Map(state.upcoming.map(e=>[e.id,e.updated_at]));
    const oldVisible=new Map(state.events.map(e=>[e.id,e.updated_at]));
    const loadedBefore=state.loaded;
    state.campaigns=(campaigns.campaigns||[]).filter(c=>c.status==='active');
    state.events=events;
    state.upcoming=upcoming;
    state.loaded=true;
    if(state.filter!=='all'&&!state.campaigns.some(c=>String(c.id)===state.filter))state.filter='all';
    if(state.selected&&!eventById(state.selected))state.selected=null;
    render();
    if(loadedBefore&&quiet&&(upcoming.some(e=>!oldUpcoming.has(e.id)||oldUpcoming.get(e.id)!==e.updated_at)||state.events.some(e=>oldVisible.has(e.id)&&oldVisible.get(e.id)!==e.updated_at)||[...oldUpcoming.keys()].some(id=>!upcoming.some(e=>e.id===id)))){
      status('Your campaign schedule has been updated.');
    } else if(!quiet || $('message').classList.contains('error'))status('');
  } catch(err) {
    if(seq!==state.seq)return;
    status(err.message+' — select Refresh in your browser to retry. Displayed data may be out of date.',true);
    if(!state.loaded){$('campaigns').textContent='Schedule unavailable.';$('upcoming').replaceChildren();$('grid').replaceChildren();$('details').textContent='Unable to load your schedule.';}
  }
}

function renderFilters(){
  const container=$('campaigns');container.replaceChildren();
  const choices=[{id:'all',campaign_name:'All campaigns',role:''},...state.campaigns];
  for(const c of choices){
    const b=button('', 'campaign-filter', ()=>{
      state.filter=String(c.id);state.selected=null;render();
    });
    b.setAttribute('aria-pressed',String(state.filter===String(c.id)));
    b.append(node('span','',c.campaign_name));
    if(c.role)b.append(node('span','campaign-role',c.role.toUpperCase()));
    container.append(b);
  }
  if(!state.campaigns.length)container.append(node('p','small','Join or create a campaign in the Tavern.'));
  $('create').disabled=!dmCampaigns().length;
  $('create').title=dmCampaigns().length?'Schedule an event for a campaign you own':'Only campaign DMs can schedule sessions.';
}

function selectDay(date,eventId=null){
  state.day=S.localDay(date);state.selected=eventId;
  renderGrid();renderDetails();
}
function selectEvent(e){
  const d=new Date(e.starts_at);
  if(d.getMonth()!==state.view.getMonth()||d.getFullYear()!==state.view.getFullYear()){
    state.view=new Date(d.getFullYear(),d.getMonth(),1);
    state.day=S.localDay(d);state.selected=e.id;render();refresh(true);
  }else selectDay(d,e.id);
}
function renderGrid(){
  $('month').textContent=monthName(state.view);
  const grid=$('grid');grid.replaceChildren();
  const start=gridStart();
  const byDay=new Map();
  for(const e of state.events.filter(visible)){
    const day=S.localDay(e.starts_at);if(!byDay.has(day))byDay.set(day,[]);byDay.get(day).push(e);
  }
  for(let i=0;i<42;i++){
    const d=new Date(start);d.setDate(start.getDate()+i);
    const day=S.localDay(d);
    const cell=node('div','day'+(d.getMonth()!==state.view.getMonth()?' outside':'')+(day===state.day?' selected':'')+(day===S.localDay(new Date())?' today':''));
    const dateBtn=button(String(d.getDate()),'day-number',()=>selectDay(d));
    dateBtn.setAttribute('aria-label',d.toLocaleDateString(undefined,{dateStyle:'full'}));
    dateBtn.setAttribute('aria-pressed',String(day===state.day));
    cell.append(dateBtn);
    const events=byDay.get(day)||[];
    for(const e of events.slice(0,3)){
      const chip=button('','event-chip '+S.type(e),()=>selectDay(d,e.id));
      chip.append(node('span','',S.displayTime(e.starts_at)),node('span','chip-title',' '+e.title));
      chip.setAttribute('aria-label',S.displayTime(e.starts_at)+' '+e.title+' — '+e.campaign_name+(e.status==='cancelled'?' (cancelled)':''));
      chip.title=e.campaign_name+' — '+e.title;
      cell.append(chip);
    }
    if(events.length>3)cell.append(button('+'+(events.length-3)+' more','event-chip',()=>selectDay(d)));
    grid.append(cell);
  }
}
function eventButton(e){
  const b=button('','event-list-item',()=>selectEvent(e));
  b.append(node('strong','',e.title),node('small','',e.campaign_name+' · '+S.displayDate(e.starts_at)+' · '+S.displayTime(e.starts_at)));
  return b;
}
function renderUpcoming(){
  const el=$('upcoming');el.replaceChildren();
  const list=state.upcoming.filter(visible).slice(0,8);
  if(!list.length)el.append(node('p','small','No upcoming sessions.'));
  list.forEach(e=>el.append(eventButton(e)));
}
function renderDetails(){
  const el=$('details');el.replaceChildren();
  const d=dateFromKey(state.day);
  $('detail-title').textContent=d.toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric'});
  const selected=state.selected?eventById(state.selected):null;
  const events=allEvents().filter(e=>S.localDay(e.starts_at)===state.day&&visible(e));
  if(selected&&visible(selected)){
    el.append(button('← All events this day','btn',()=>{state.selected=null;renderDetails();}));
    el.append(node('h3','',selected.title),node('p','',selected.campaign_name),node('p',S.type(selected),S.typeLabel(selected)));
    el.append(node('p','',S.displayDate(selected.starts_at)+' · '+S.displayTime(selected.starts_at)+' – '+S.displayDate(selected.ends_at)+' · '+S.displayTime(selected.ends_at)));
    el.append(node('p','description',selected.description||'No session notes.'));
    const card=node('div','details-card');
    card.append(node('h2','','Attendance'),node('p','',selected.going+' going · '+selected.maybe+' maybe · '+selected.declined+' declined'),node('p','small',selected.members+' active campaign members'));
    if(selected.status==='scheduled'&&Date.parse(selected.starts_at)>Date.now()){
      const rsvp=node('div','rsvp');
      for(const [response,label] of [['going','Going'],['maybe','Maybe'],['declined','Decline']]){
        const b=button(label,'btn',()=>mutate('/schedule/'+selected.id+'/rsvp','PUT',{response},'Attendance updated.'));
        b.setAttribute('aria-pressed',String(selected.my_rsvp===response));
        rsvp.append(b);
      }
      card.append(rsvp);
    }
    el.append(card);
    if(canChange(selected)){
      const actions=node('div','detail-actions');
      actions.append(button('Edit session','btn',()=>openEditor(selected)),button('Cancel session','btn danger',()=>{
        if(confirm('Cancel "'+selected.title+'"? All campaign members will see it marked as cancelled.'))mutate('/schedule/'+selected.id+'/cancel','PATCH',{},'Session cancelled.');
      }));
      el.append(actions);
    }
  }else{
    if(!events.length)el.append(node('p','small','No sessions scheduled for this day.'));
    events.forEach(e=>el.append(eventButton(e)));
    if(dmCampaigns().length)el.append(button('+ Schedule on this day','btn primary',()=>openEditor()));
  }
}
function render(){renderFilters();renderGrid();renderUpcoming();renderDetails();}
function changeMonth(offset){
  state.view=new Date(state.view.getFullYear(),state.view.getMonth()+offset,1);
  state.day=S.localDay(state.view);state.selected=null;state.events=[];render();refresh(true);
}

function openEditor(event=null){
  if(!dmCampaigns().length)return;
  state.editId=event?.id||null;
  $('editor-title').textContent=event?'Edit Session':'Schedule Session';
  $('save').textContent=event?'Save Changes':'Publish Session';
  $('editor-error').textContent='';
  $('campaign').replaceChildren();
  for(const c of dmCampaigns()){
    const opt=node('option','',c.campaign_name);opt.value=c.id;$('campaign').append(opt);
  }
  if(event)$('campaign').value=event.campaign_id;
  else if(dmCampaigns().some(c=>String(c.id)===state.filter))$('campaign').value=state.filter;
  $('campaign').disabled=!!event;
  $('title').value=event?.title||'';
  $('kind').value=event?.kind||'session';
  $('description').value=event?.description||'';
  const start=dateFromKey(state.day);start.setHours(19);
  if(start<=new Date()){start.setTime(Date.now()+3600000);start.setMinutes(0,0,0);if(start<=new Date())start.setHours(start.getHours()+1);}
  const end=new Date(+start+3*3600000);
  $('starts').value=S.localInput(event?.starts_at||start);
  $('ends').value=S.localInput(event?.ends_at||end);
  $('editor-note').textContent=event?'Changing the date or time resets existing RSVPs. All active campaign members will see the update.':'All active members of this campaign will see this event on their calendar.';
  $('editor').showModal();
}
async function mutate(path,method,body,msg){
  if(state.busy)return;
  state.busy=true;
  try{await S.request(path,{method,body:JSON.stringify(body)});await refresh();status(msg);}
  catch(err){status(err.message,true);}
  finally{state.busy=false;}
}
$('session-form').addEventListener('submit',async ev=>{
  ev.preventDefault();
  if(state.busy)return;
  const start=new Date($('starts').value),end=new Date($('ends').value);
  if(!Number.isFinite(+start)||!Number.isFinite(+end)||+start<=Date.now()||end<=start){
    $('editor-error').textContent='Choose a future start and an end time after the start.';return;
  }
  if(S.localInput(start)!==$('starts').value||S.localInput(end)!==$('ends').value){
    $('editor-error').textContent='That local time does not exist, possibly due to daylight saving time. Choose another time.';return;
  }
  const body={campaign_id:Number($('campaign').value),title:$('title').value,kind:$('kind').value,description:$('description').value,starts_at:start.toISOString(),ends_at:end.toISOString()};
  state.busy=true;$('save').disabled=true;
  try{
    const saved=await S.request(state.editId?'/schedule/'+state.editId:'/schedule',{method:state.editId?'PATCH':'POST',body:JSON.stringify(body)});
    $('editor').close();state.view=new Date(start.getFullYear(),start.getMonth(),1);
    state.day=S.localDay(start);state.filter=String(body.campaign_id);state.selected=saved.event.id;
    await refresh();status('Session saved and shared with the campaign.');
  }catch(err){$('editor-error').textContent=err.message;}
  finally{state.busy=false;$('save').disabled=false;}
});
$('prev').onclick=()=>changeMonth(-1);
$('next').onclick=()=>changeMonth(1);
$('today').onclick=()=>{const d=new Date();state.view=new Date(d.getFullYear(),d.getMonth(),1);state.day=S.localDay(d);state.selected=null;refresh(true);};
$('create').onclick=()=>openEditor();
$('close').onclick=$('dismiss').onclick=()=>{if(!state.busy)$('editor').close();};
$('editor').addEventListener('cancel',ev=>{if(state.busy)ev.preventDefault();});
$('timezone').textContent='Times shown in your local timezone · '+Intl.DateTimeFormat().resolvedOptions().timeZone;
render();
refresh();
setInterval(()=>{if(!document.hidden&&!state.busy)refresh(true);},20000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!state.busy)refresh(true);});
