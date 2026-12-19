'use strict';

// ── Config ────────────────────────────────────────────────────────────────
const API = {
  BASE_URL: '/api',
  TIMEOUT_MS: 8000,
  async fetch(endpoint) {
    try {
      const controller = new AbortController();
      const t = setTimeout(() => controller.abort(), this.TIMEOUT_MS);
      const token = localStorage.getItem('token');

const res = await fetch(this.BASE_URL + endpoint, {
  signal: controller.signal,
  headers: {
    'Accept': 'application/json',
    'X-Requested-With': 'XMLHttpRequest',
    'Authorization': `Bearer ${token}`
  }
});
      clearTimeout(t);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch (e) {
      console.warn(`[Tavern] API failed ${endpoint}:`, e.message);
      return null;
    }
  }
};

// ── Mock Data ─────────────────────────────────────────────────────────────
const MOCK = {
  upcomingSessions: [
    { id:1, campaignName:'Ashes of Velthorne',  sessionType:'DM Session',     date: nextDateString(2), time:'19:00', status:'scheduled', playerCount:3, maxPlayers:4, thumbnailUrl:null },
    { id:2, campaignName:'Crown of Black Salt',  sessionType:'Player Session', date: nextDateString(5), time:'20:00', status:'confirmed', playerCount:4, maxPlayers:5, thumbnailUrl:null },
    { id:3, campaignName:'Shadows of Eryndor',   sessionType:'Player Session', date: nextDateString(6), time:'18:00', status:'scheduled', playerCount:2, maxPlayers:5, thumbnailUrl:null },
  ],
  campaigns: [
    { id:1, name:'Ashes of Velthorne', role:'Player', level:4, playerCount:4, currentXP:2150, nextLevelXP:3200, badgeUrl:null, status:'active' },
    { id:2, name:'Crown of Black Salt', role:'DM',   level:2, playerCount:5, currentXP:800,  nextLevelXP:1200, badgeUrl:null, status:'active' },
  ],
  downtimeActivities: [
    { id:1, campaignName:'Ashes of Velthorne', activityName:'Research',  description:'Investigate the Ember Key.', daysRemaining:3, goldCost:10,  status:'available' },
    { id:2, campaignName:'Ashes of Velthorne', activityName:'Training',  description:'Weapon proficiency practice.', daysRemaining:5, goldCost:25, status:'available' },
    { id:3, campaignName:'Crown of Black Salt', activityName:'Crafting', description:'Brew a healing potion.',      daysRemaining:2, goldCost:50,  status:'in_progress' },
  ],
  friends: [
    { id:1, displayName:'RogarStonefist',    status:'online',  location:'In Tavern', avatarUrl:null },
    { id:2, displayName:'ThaliaMoonwhisper', status:'online',  location:'In VTT',    avatarUrl:null },
    { id:3, displayName:'SpellBinder',       status:'online',  location:'Online',    avatarUrl:null },
    { id:4, displayName:'VenomClaw',         status:'offline', location:'Offline',   avatarUrl:null },
    { id:5, displayName:'IronVeil',          status:'away',    location:'Away',      avatarUrl:null },
  ],
  recentActivity: [
    { id:1, actorName:'You',               actorSelf:true,  action:'scheduled', target:'"Ashes of Velthorne"', targetType:'session',     detail:'for May 25, 7:00 PM', timestamp: minutesAgo(120) },
    { id:2, actorName:'ThaliaMoonwhisper', actorSelf:false, action:'joined',    target:'the party',            targetType:'party',        detail:null,                  timestamp: minutesAgo(300) },
    { id:3, actorName:'You',               actorSelf:true,  action:'completed a downtime activity:', target:'Research', targetType:'downtime', detail:null,             timestamp: hoursAgo(26) },
    { id:4, actorName:'RogarStonefist',    actorSelf:false, action:'posted:',   target:'"Looking for a Healer"', targetType:'forum',      detail:null,                  timestamp: hoursAgo(50) },
    { id:5, actorName:'You',               actorSelf:true,  action:'earned the achievement:', target:'Storyteller', targetType:'achievement', detail:null,              timestamp: daysAgo(3) },
  ],
  upcomingEvents: [
    { id:1, name:'Ashes of Velthorne',      type:'session',   date: nextDateString(2),  time:'19:00', subLabel:'DM Session' },
    { id:2, name:'Crown of Black Salt',     type:'session',   date: nextDateString(5),  time:'20:00', subLabel:'Player Session' },
    { id:3, name:'Shadows of Eryndor',      type:'session',   date: nextDateString(6),  time:'18:00', subLabel:'Player Session' },
    { id:4, name:'Guild Council Meeting',   type:'guild',     date: nextDateString(4),  time:'20:00', subLabel:'Guild Event' },
    { id:5, name:'Summer One-Shot Bracket', type:'community', date: nextDateString(10), time:'14:00', subLabel:'Community Event' },
  ],
};




// ── Init ──────────────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', async () => {
  await Promise.all([
    loadUpcomingSessions(),
    loadEnrolledCampaigns(),
    loadAvailableDowntimeActivities(),
    loadOnlineFriends(),
    loadRecentActivity(),
    loadUpcomingEvents(),
  ]);
});

// ── 1. Upcoming Sessions ──────────────────────────────────────────────────
async function loadUpcomingSessions() {
  const container = document.querySelector('.upcoming-session-information');
  if (!container) return;
  const data = await API.fetch('/player/sessions/upcoming') ?? MOCK.upcomingSessions;
  container.innerHTML = '';

  if (!data.length) { container.innerHTML = emptyState('No upcoming sessions.'); return; }

  // Show only the next 2 to keep it compact
  data.slice(0, 2).forEach(s => {
    const d = parseDate(s.date);
    const statusClass = s.status === 'confirmed' ? 'status-confirmed'
                      : s.status === 'cancelled'  ? 'status-cancelled'
                      : 'status-scheduled';
    const el = div('sidebar-session-item');
    el.innerHTML = `
      <div style="display:flex;gap:10px;align-items:flex-start">
        <div class="sidebar-session-thumb thumb-placeholder">${s.thumbnailUrl ? `<img src="${esc(s.thumbnailUrl)}" alt="">` : '🏰'}</div>
        <div class="sidebar-session-info" style="flex:1">
          <div class="sidebar-session-name">${esc(s.campaignName)}</div>
          <div class="sidebar-session-meta" style="color:var(--gold-dim)">${esc(s.sessionType)}</div>
          <div class="sidebar-session-meta">${formatDate(d)} · ${formatTime(s.time)}</div>
          <span class="sidebar-session-status ${statusClass}">${capitalize(s.status)}</span>
        </div>
      </div>
      ${s.playerCount != null ? `<div class="sidebar-session-players">👥 ${s.playerCount} / ${s.maxPlayers} Players</div>` : ''}
    `;
    container.appendChild(el);
  });
}

// ── 2. Campaign Status ────────────────────────────────────────────────────
async function loadEnrolledCampaigns() {
  const container = document.querySelector('.campaign-information');
  if (!container) return;
  const data = await API.fetch('/player/campaigns') ?? MOCK.campaigns;
  container.innerHTML = '';

  if (!data.length) { container.innerHTML = emptyState('Not enrolled in any campaigns.'); return; }

  // Show only first campaign to keep compact
  data.slice(0, 1).forEach(c => {
    const pct = Math.min(100, Math.round((c.currentXP / c.nextLevelXP) * 100));
    const el = div('sidebar-campaign-item');
    el.innerHTML = `
      <div class="sidebar-campaign-header">
        <div class="sidebar-campaign-badge badge-placeholder">${c.badgeUrl ? `<img src="${esc(c.badgeUrl)}" alt="">` : '🛡️'}</div>
        <div class="sidebar-campaign-info" style="flex:1">
          <div class="sidebar-campaign-name">${esc(c.name)}</div>
          <div class="sidebar-campaign-meta">Level ${c.level} · ${c.playerCount} Players</div>
        </div>
      </div>
      <div style="display:flex;justify-content:space-between;margin-bottom:3px">
        <span style="font-family:var(--font-heading);font-size:10px;color:var(--text-muted)">${c.currentXP.toLocaleString()}</span>
        <span style="font-family:var(--font-heading);font-size:10px;color:var(--text-muted)">${c.nextLevelXP.toLocaleString()} XP</span>
      </div>
      <div class="sidebar-xp-bar"><div class="sidebar-xp-fill" style="width:${pct}%"></div></div>
    `;
    container.appendChild(el);
  });
}

// ── 3. Downtime Activities ────────────────────────────────────────────────
async function loadAvailableDowntimeActivities() {
  const container = document.querySelector('.downtime-information');
  if (!container) return;
  const data = await API.fetch('/player/downtime') ?? MOCK.downtimeActivities;
  container.innerHTML = '';

  const available = data.filter(d => d.status === 'available' || d.status === 'in_progress');

  if (!available.length) {
    container.innerHTML = emptyState('No downtime activities available.');
    return;
  }

  // Reference style: hourglass icon + summary text + view button
  const summary = div('downtime-summary');
  summary.innerHTML = `
    <div class="downtime-summary-icon">⏳</div>
    <div class="downtime-summary-text">You have ${available.length} downtime ${available.length === 1 ? 'activity' : 'activities'} available.</div>
  `;
  container.appendChild(summary);

  const btn = document.createElement('button');
  btn.className = 'downtime-view-btn';
  btn.textContent = 'View Downtime';
  btn.onclick = () => navigate('downtime');
  container.appendChild(btn);
}

// ── 4. Online Friends ─────────────────────────────────────────────────────
async function loadOnlineFriends() {
  const container = document.querySelector('.online-friends-information');
  if (!container) return;

  const response = await API.fetch('/friends');

  container.innerHTML = '';

  if (!response || !response.friends || !response.friends.length) {
    container.innerHTML = emptyState('No friends added.');
    return;
  }

  const data = response.friends;

  // Sort online first, then away, then offline
  const sorted = [...data].sort((a, b) => {
    const order = {
      online: 0,
      away: 1,
      offline: 2
    };

    return (
      (order[a.online_status] ?? 3) -
      (order[b.online_status] ?? 3)
    );
  });

  // Header
  const hdr = div('friends-header');

  const onlineCount =
    sorted.filter(f => f.online_status === 'online').length;

  hdr.innerHTML = `
  <span class="friends-count">
    ${
      onlineCount === 0
        ? 'No friends online'
        : onlineCount === 1
        ? '1 friend online'
        : `${onlineCount} friends online`
    }
  </span>

  <button class="friends-view-all"
          onclick="navigate('friends')">
    View All
  </button>
`;

  container.appendChild(hdr);

  // Show first 4 friends
  // Show up to 4 friends, prioritizing online, then away, then offline
  const visibleFriends = [
    ...sorted.filter(f => f.online_status === 'online'),
    ...sorted.filter(f => f.online_status === 'away'),
    ...sorted.filter(f => f.online_status === 'offline')
  ].slice(0, 4);

visibleFriends.forEach(f => {

    const dotClass =
      f.online_status === 'online'
        ? 'dot-online'
        : f.online_status === 'away'
        ? 'dot-away'
        : 'dot-offline';

    const initial =
      f.display_name
        ? f.display_name.charAt(0).toUpperCase()
        : '?';

    const el = div('sidebar-friend-item');

    el.innerHTML = `
      <div class="friend-avatar avatar-placeholder">
        ${initial}
      </div>

      <div class="friend-info" style="flex:1">
        <div class="friend-name">
          ${esc(f.display_name)}
        </div>

        <div class="friend-location">
          ${capitalize(f.online_status)}
        </div>
      </div>

      <span class="friend-dot ${dotClass}"></span>
    `;

    container.appendChild(el);
  });
}


// ── 5. Recent Activity ────────────────────────────────────────────────────
async function loadRecentActivity() {
  const container = document.querySelector('.recent-activity-information');
  if (!container) return;
  const data = await API.fetch('/player/activity/recent') ?? MOCK.recentActivity;

  // Inject View All into the title row
  const titleEl = document.querySelector('.recent-activity-title');
  if (titleEl && !titleEl.parentElement.querySelector('.activity-view-all')) {
    const wrap = div('recent-activity-header');
    titleEl.parentNode.insertBefore(wrap, titleEl);
    wrap.appendChild(titleEl);
    const btn = document.createElement('button');
    btn.className = 'activity-view-all';
    btn.textContent = 'View All';
    btn.onclick = () => navigate('activity');
    wrap.appendChild(btn);
    titleEl.style.marginBottom = '0';
    titleEl.style.paddingBottom = '0';
    titleEl.style.borderBottom = 'none';
  }

  container.innerHTML = '';
  if (!data.length) { container.innerHTML = emptyState('No recent activity.'); return; }

  data.slice(0, 5).forEach(item => {
    const el = div('sidebar-activity-item');
    el.innerHTML = `
      <div class="activity-icon-wrap">${activityIcon(item.targetType)}</div>
      <div class="activity-body">
        <div class="activity-text">
          <strong>${esc(item.actorName)}</strong> ${esc(item.action)} <span class="activity-target">${esc(item.target)}</span>${item.detail ? ' ' + esc(item.detail) : ''}
        </div>
        <div class="activity-time">${timeAgo(item.timestamp)}</div>
      </div>
    `;
    container.appendChild(el);
  });
}

// ── 6. Upcoming Events ────────────────────────────────────────────────────
async function loadUpcomingEvents() {
  const container = document.querySelector('.upcoming-events-information');
  if (!container) return;
  const data = await API.fetch('/player/events/upcoming') ?? MOCK.upcomingEvents;
  container.innerHTML = '';

  if (!data.length) { container.innerHTML = emptyState('No upcoming events.'); return; }

  data.slice(0, 4).forEach(ev => {
    const d = parseDate(ev.date);
    const el = div('sidebar-event-item');
    el.innerHTML = `
      <div class="sidebar-event-date">
        <span class="event-month">${SHORT_MONTHS[d.getMonth()]}</span>
        <span class="event-day">${d.getDate()}</span>
      </div>
      <div class="sidebar-event-info" style="flex:1">
        <div class="sidebar-event-name">${esc(ev.name)}</div>
        <div class="sidebar-event-meta">${esc(ev.subLabel ?? '')}</div>
      </div>
      ${ev.time ? `<div class="sidebar-event-right">${formatTime(ev.time)}</div>` : ''}
    `;
    container.appendChild(el);
  });
}

// ── Navigation ────────────────────────────────────────────────────────────
function navigate(destination) {
  switch (destination) {
    case "home":
      window.location.href = "home_en.html";
      break;

    case "player":
      window.location.href = "dm_home_en.html";
      break;

    case "profile":
      window.location.href = "profile_en.html";
      break;

    case "settings":
      window.location.href = "settings_en.html";
      break;

    case "calendar":
      window.location.href = "calendar_en.html";
      break;

    case "messages":
      window.location.href = "messages_en.html";
      break;

    case "party":
      window.location.href = "party_en.html";
      break;

    case "vtt":
      window.location.href = "vtt_manager_en.html";
      break;

    case "journal":
      window.location.href = "journal_en.html";
      break;

    case "lore":
      window.location.href = "lore_en.html";
      break;

    case "resources":
      window.location.href = "resources_en.html";
      break;

    case "downtime":
      window.location.href = "downtime_en.html";
      break;

    case "friends":
      window.location.href = "friends_en.html";
      break;

    case "activity":
      window.location.href = "activity_en.html";
      break;

    default:
      console.warn("[Tavern] Unknown navigation destination:", destination);
  }
}

// ── Utilities ─────────────────────────────────────────────────────────────
const SHORT_MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

function div(cls) { const el = document.createElement('div'); el.className = cls; return el; }
function esc(s)   { return s ? String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;') : ''; }
function capitalize(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : ''; }
function parseDate(s)  { const [y,m,d] = s.split('-').map(Number); return new Date(y, m-1, d); }
function formatDate(d) { return SHORT_MONTHS[d.getMonth()] + ' ' + d.getDate() + ', ' + d.getFullYear(); }
function formatTime(t) {
  if (!t) return '';
  const [h,m] = t.split(':').map(Number);
  return `${h%12||12}:${String(m).padStart(2,'0')} ${h>=12?'PM':'AM'}`;
}
function timeAgo(date) {
  const s = Math.floor((Date.now() - new Date(date)) / 1000);
  if (s < 60)    return 'just now';
  if (s < 3600)  return Math.floor(s/60) + 'm ago';
  if (s < 86400) return Math.floor(s/3600) + 'h ago';
  return Math.floor(s/86400) + 'd ago';
}
function emptyState(msg) { return `<div class="sidebar-empty">${msg}</div>`; }
function activityIcon(type) {
  return { session:'🗓️', party:'👥', downtime:'⏳', forum:'💬', achievement:'⭐', default:'📜' }[type] ?? '📜';
}
function nextDateString(n) {
  const d = new Date(); d.setDate(d.getDate()+n);
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}
function minutesAgo(n) { return new Date(Date.now() - n*60000); }
function hoursAgo(n)   { return new Date(Date.now() - n*3600000); }
function daysAgo(n)    { return new Date(Date.now() - n*86400000); }



function openCampaignModal() {
  document.getElementById('campaign-modal-overlay').style.display = 'flex';
  document.getElementById('join-campaign-message').textContent = '';
  loadMyCampaigns();
}

function closeCampaignModal() {
  document.getElementById('campaign-modal-overlay').style.display = 'none';
}

async function joinCampaign() {
  const codeInput = document.getElementById('campaign-code-input');
  const messageEl = document.getElementById('join-campaign-message');
  const code = codeInput.value.trim();

  if (!code) {
    messageEl.textContent = 'Please enter a campaign code.';
    messageEl.className = 'join-message error';
    return;
  }

  try {
    const response = await fetch('/api/campaigns/join', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${localStorage.getItem('token')}`
      },
      body: JSON.stringify({ campaign_code: code })
    });

    const data = await response.json();

    if (response.ok) {
      messageEl.textContent = `Joined "${data.campaign.name}" successfully!`;
      messageEl.className = 'join-message success';
      codeInput.value = '';
      loadMyCampaigns();
    } else {
      messageEl.textContent = data.error || 'Failed to join campaign.';
      messageEl.className = 'join-message error';
    }
  } catch (err) {
    console.error(err);
    messageEl.textContent = 'Something went wrong. Please try again.';
    messageEl.className = 'join-message error';
  }
}

async function loadMyCampaigns() {

  const listEl = document.getElementById('my-campaigns-list');

  listEl.innerHTML = '<p class="loading-text">Loading...</p>';

  try {

    const response = await fetch('/api/campaigns/my', {
      headers: {
        'Authorization': `Bearer ${localStorage.getItem('token')}`
      }
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || 'Failed to load campaigns.');
    }

    if (!data.campaigns || data.campaigns.length === 0) {
      listEl.innerHTML =
        '<p class="empty-text">You are not part of any campaigns yet.</p>';
      return;
    }

    listEl.innerHTML = '';

    data.campaigns.forEach(campaign => {

      /* CAMPAIGN CARD */

      const card = document.createElement('div');
      card.className = 'campaign-card';

      /* CAMPAIGN INFORMATION */

      const info = document.createElement('div');
      info.className = 'campaign-card-info';

      info.innerHTML = `
        <span class="campaign-card-name">
          ${esc(campaign.campaign_name)}
        </span>
        <span class="campaign-card-role">
          ${esc(campaign.role.toUpperCase())}
        </span>
      `;

      card.appendChild(info);

      /* STACKED BUTTON CONTAINER */

      const actions = document.createElement('div');
      actions.className = 'campaign-card-actions';

      card.appendChild(actions);

      /* DM CAMPAIGN CODE */

      if (campaign.role === 'dm' && campaign.campaign_code) {

        const codeText = document.createElement('div');

        codeText.textContent =
          `Join Code: ${campaign.campaign_code}`;

        codeText.style.color = '#f5ead0';
        codeText.style.fontSize = '0.85rem';
        codeText.style.marginTop = '6px';

        info.appendChild(codeText);

        /* COPY CODE BUTTON */

        const copyBtn = document.createElement('button');

        copyBtn.type = 'button';
        copyBtn.className = 'quit-campaign-btn';
        copyBtn.textContent = 'Copy Code';

        copyBtn.onclick = async () => {

          try {

            await navigator.clipboard.writeText(
              campaign.campaign_code
            );

            copyBtn.textContent = 'Copied!';

            setTimeout(() => {
              copyBtn.textContent = 'Copy Code';
            }, 2000);

          } catch (error) {

            window.prompt(
              'Copy your campaign code:',
              campaign.campaign_code
            );

          }
        };

        actions.appendChild(copyBtn);
      }

      /* ROLE-DEPENDENT CAMPAIGN ACTION */

      const actionBtn = document.createElement('button');

      actionBtn.type = 'button';
      actionBtn.className = 'quit-campaign-btn';

      if (campaign.role === 'dm') {

        actionBtn.textContent = 'End Campaign';

        actionBtn.onclick = () => endCampaign(
          campaign.id,
          campaign.campaign_name
        );

      } else {

        actionBtn.textContent = 'Leave Campaign';

        actionBtn.onclick = () => quitCampaign(campaign.id);

      }

      actions.appendChild(actionBtn);

      listEl.appendChild(card);

    });

  } catch (err) {

    console.error('CAMPAIGN LOAD ERROR:', err);

    listEl.innerHTML =
      '<p class="empty-text">Failed to load campaigns.</p>';

  }
}

/* =====================================================
   END CAMPAIGN
   ===================================================== */

async function endCampaign(campaignId, campaignName) {

  const confirmed = confirm(
    `Are you sure you want to end "${campaignName}"?\n\n` +
    `The campaign will no longer appear in active campaign lists.\n` +
    `Existing campaign data will be preserved.`
  );

  if (!confirmed) return;

  try {
    const response = await fetch(
      `/api/campaigns/${campaignId}/end`,
      {
        method: 'PATCH',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || 'Failed to end campaign.');
    }

    await loadMyCampaigns();

    alert('Campaign ended successfully.');

  } catch (err) {
    console.error('Error ending campaign:', err);
    alert(err.message);
  }
}

function openCampaignCreator() {
    const forge = document.getElementById('forge');

    if (forge && !forge.open) {
        forge.showModal();
    }
}

function closeCampaignCreator() {
    const forge = document.getElementById('forge');

    if (forge && forge.open) {
        forge.close();
    }
}

document.addEventListener('DOMContentLoaded', () => {
    const forge = document.getElementById('forge');
    const openBtn = document.getElementById('new-party');
    const closeBtn = document.getElementById('close-forge');

    if (!forge || !openBtn || !closeBtn) return;

    openBtn.addEventListener('click', openCampaignCreator);
    closeBtn.addEventListener('click', closeCampaignCreator);

    forge.addEventListener('close', () => {
        loadMyCampaigns();
        loadEnrolledCampaigns();
    });
});
