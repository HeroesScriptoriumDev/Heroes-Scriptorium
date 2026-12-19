'use strict';

// Reuse one request when both schedule widgets refresh together.
let tavernUpcomingRequest = null;
function fetchTavernUpcoming() {
  if (!tavernUpcomingRequest) {
    tavernUpcomingRequest = HSSchedule.upcoming().finally(() => { tavernUpcomingRequest = null; });
  }
  return tavernUpcomingRequest;
}

async function loadUpcomingSessions() {
  const container = document.querySelector('.upcoming-session-information');
  if (!container) return;
  try {
    const events = await fetchTavernUpcoming();
    container.replaceChildren();
    if (!events.length) {
      container.innerHTML = emptyState('No upcoming sessions.');
      return;
    }
    events.slice(0,2).forEach(s => {
      const el = div('sidebar-session-item');
      el.innerHTML = `
        <div style="display:flex;gap:10px;align-items:flex-start">
          <div class="sidebar-session-thumb thumb-placeholder">🏰</div>
          <div class="sidebar-session-info" style="flex:1;min-width:0">
            <div class="sidebar-session-name">${esc(s.campaign_name)}</div>
            <div class="sidebar-session-meta">${esc(s.title)}</div>
            <div class="sidebar-session-meta">${esc(HSSchedule.typeLabel(s))}</div>
            <div class="sidebar-session-meta">${esc(HSSchedule.displayDate(s.starts_at))} · ${esc(HSSchedule.displayTime(s.starts_at))}</div>
            <span class="sidebar-session-status status-scheduled">Scheduled</span>
          </div>
        </div>
        <div class="sidebar-session-players">👥 ${esc(String(s.going))} going · ${esc(String(s.members))} members</div>
      `;
      container.appendChild(el);
    });
  } catch (err) {
    console.error('Upcoming sessions:',err);
    container.innerHTML = emptyState('Unable to load upcoming sessions.');
  }
}

async function loadEnrolledCampaigns() {
  const container = document.querySelector('.campaign-information');
  if (!container) return;
  const result = await API.fetch('/campaigns/my-vtts');
  container.replaceChildren();
  if (!result || !Array.isArray(result.vtts)) {
    container.innerHTML = emptyState('Unable to load campaigns.');
    return;
  }
  if (!result.vtts.length) {
    container.innerHTML = emptyState('Not enrolled in any active campaigns.');
    return;
  }
  result.vtts.slice(0,3).forEach(c => {
    const el = div('sidebar-campaign-item');
    el.innerHTML = `
      <div class="sidebar-campaign-header">
        <div class="sidebar-campaign-badge badge-placeholder">🛡️</div>
        <div class="sidebar-campaign-info" style="flex:1;min-width:0">
          <div class="sidebar-campaign-name">${esc(c.name)}</div>
          <div class="sidebar-campaign-meta">${c.sessionType === 'dm' ? 'DM' : 'Player'} · ${esc(String(c.playersCurrent))} active members</div>
        </div>
      </div>
    `;
    container.appendChild(el);
  });
}

async function loadAvailableDowntimeActivities() {
  const container = document.querySelector('.downtime-information');
  if (!container) return;
  // No implemented downtime API exists in the supplied backend.
  container.innerHTML = emptyState('Downtime tracking not yet available.');
}

async function loadOnlineFriends() {
  const container = document.querySelector('.online-friends-information');
  if (!container) return;
  const result = await API.fetch('/friends');
  container.replaceChildren();
  if (!result || !Array.isArray(result.friends)) {
    container.innerHTML = emptyState('Unable to load friends.');
    return;
  }
  if (!result.friends.length) {
    container.innerHTML = emptyState('No friends added.');
    return;
  }
  const order = {online:0,away:1,offline:2};
  const sorted = [...result.friends].sort((a,b)=>(order[a.online_status]??3)-(order[b.online_status]??3));
  const onlineCount = sorted.filter(f=>f.online_status==='online').length;
  const hdr = div('friends-header');
  hdr.innerHTML = `<span class="friends-count">${onlineCount === 1 ? '1 friend online' : onlineCount === 0 ? 'No friends online' : onlineCount+' friends online'}</span>`;
  const viewAll = document.createElement('button');
  viewAll.type = 'button';
  viewAll.className = 'friends-view-all';
  viewAll.textContent = 'View All';
  viewAll.onclick = () => navigate('friends');
  hdr.appendChild(viewAll);
  container.appendChild(hdr);
  sorted.slice(0,4).forEach(f=>{
    const status = ['online','away','offline'].includes(f.online_status) ? f.online_status : 'offline';
    const name = f.display_name || f.username || 'Adventurer';
    const el = div('sidebar-friend-item');
    el.innerHTML = `
      <div class="friend-avatar avatar-placeholder">${esc(name.charAt(0).toUpperCase())}</div>
      <div class="friend-info" style="flex:1;min-width:0">
        <div class="friend-name">${esc(name)}</div>
        <div class="friend-location">${capitalize(status)}</div>
      </div>
      <span class="friend-dot dot-${status}"></span>
    `;
    container.appendChild(el);
  });
}

async function loadRecentActivity() {
  const container = document.querySelector('.recent-activity-information');
  if (!container) return;
  try {
    const result = await HSSchedule.request('/tavern-activity');
    container.replaceChildren();
    if (!result.activity.length) {
      container.innerHTML = emptyState('No recent campaign activity.');
      return;
    }
    result.activity.forEach(item => {
      const el = div('sidebar-activity-item');
      const detail = item.type === 'session'
        ? ` · ${item.campaign_name} · ${HSSchedule.displayDate(item.starts_at)}, ${HSSchedule.displayTime(item.starts_at)}`
        : '';
      el.innerHTML = `
        <div class="activity-icon-wrap">${activityIcon(item.type)}</div>
        <div class="activity-body">
          <div class="activity-text">
            <strong>${esc(item.actor)}</strong> ${esc(item.action)}
            <span class="activity-target">“${esc(item.target)}”</span>${esc(detail)}
          </div>
          <div class="activity-time">${esc(timeAgo(item.happened_at))}</div>
        </div>
      `;
      container.appendChild(el);
    });
  } catch (err) {
    console.error('Recent activity:', err);
    container.innerHTML = emptyState('Unable to load recent activity.');
  }
}

async function loadUpcomingEvents() {
  const container = document.querySelector('.upcoming-events-information');
  if (!container) return;
  try {
    const events = await fetchTavernUpcoming();
    container.replaceChildren();
    if (!events.length) {
      container.innerHTML = emptyState('No upcoming events.');
      return;
    }
    events.slice(0,4).forEach(s=>{
      const d = new Date(s.starts_at);
      const el = div('sidebar-event-item');
      el.innerHTML = `
        <div class="sidebar-event-date">
          <span class="event-month">${SHORT_MONTHS[d.getMonth()]}</span>
          <span class="event-day">${d.getDate()}</span>
        </div>
        <div class="sidebar-event-info" style="flex:1;min-width:0">
          <div class="sidebar-event-name">${esc(s.title)}</div>
          <div class="sidebar-event-meta">${esc(s.campaign_name)}</div>
        </div>
        <div class="sidebar-event-right">${esc(HSSchedule.displayTime(s.starts_at))}</div>
      `;
      container.appendChild(el);
    });
  } catch (err) {
    console.error('Upcoming events:',err);
    container.innerHTML = emptyState('Unable to load upcoming events.');
  }
}

// Single refresh loop; do not create multiple concurrent refreshes.
let tavernLiveBusy = false;
async function refreshTavernLive() {
  if (tavernLiveBusy || document.hidden) return;
  tavernLiveBusy = true;
  try {
    await Promise.allSettled([
      loadUpcomingSessions(), loadEnrolledCampaigns(), loadAvailableDowntimeActivities(),
      loadOnlineFriends(), loadRecentActivity(), loadUpcomingEvents()
    ]);
  } finally { tavernLiveBusy = false; }
}
document.addEventListener('DOMContentLoaded', () => {
  refreshTavernLive();
  setInterval(refreshTavernLive, 30000);
});
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) refreshTavernLive();
});
