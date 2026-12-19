window.HSSchedule = (() => {
  async function request(path, options = {}) {
    const token = localStorage.getItem('token');
    if (!token) throw new Error('Please sign in to view your campaign schedule.');
    const response = await fetch('/api/campaigns' + path, {
      ...options, headers: {'Authorization': 'Bearer ' + token, 'Content-Type':'application/json', ...options.headers},
      cache:'no-store'
    });
    let data;
    try { data = await response.json(); } catch { throw new Error('Schedule API unavailable. Check the server deployment.'); }
    if (!response.ok) throw new Error(data.error || 'Unable to access schedule.');
    return data;
  }
  const localDay = date => {
    const d = new Date(date);
    return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
  };
  const localTime = date => {
    const d = new Date(date);
    return String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0');
  };
  const localInput = date => localDay(date)+'T'+localTime(date);
  const displayTime = date => new Date(date).toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'});
  const displayDate = date => new Date(date).toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'});
  const type = e => e.status==='cancelled'?'cancelled':e.kind==='oneshot'?'oneshot':e.kind==='roleplay'?'roleplay':e.role==='dm'?'dm':'player';
  const typeLabel = e => ({dm:'DM Session',player:'Player Session',oneshot:'One-Shot',roleplay:'Roleplay',cancelled:'Cancelled'})[type(e)];
  async function range(from,to) {
    const p = new URLSearchParams({from:from.toISOString(),to:to.toISOString()});
    return (await request('/schedule?'+p)).events;
  }
  async function upcoming() { return (await request('/schedule?upcoming=1')).events; }
  async function tavernUpcoming(kind) {
    const events = await upcoming();
    return events.map(e => ({
      id:e.id, campaignName:e.campaign_name, name:e.title, sessionType:typeLabel(e), subLabel:e.campaign_name+' · '+typeLabel(e),
      date:localDay(e.starts_at), time:localTime(e.starts_at), status:e.status, type:'session', thumbnailUrl:null
    }));
  }
  async function vttSessions() {
    // Show the next year plus recent history in the mini calendar.
    const from=new Date();from.setDate(from.getDate()-30);
    const to=new Date(from);to.setDate(to.getDate()+365);
    const events=await range(from,to);
    return events.map(e=>({campaignId:e.campaign_id, campaign:e.campaign_name, dm:e.dm, date:localDay(e.starts_at), time:displayTime(e.starts_at), startsAt:e.starts_at, type:type(e)}));
  }
  return {request,range,upcoming,localDay,localTime,localInput,displayTime,displayDate,type,typeLabel,tavernUpcoming,vttSessions};
})();
