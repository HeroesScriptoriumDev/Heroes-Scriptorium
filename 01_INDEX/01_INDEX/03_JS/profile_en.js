/* =====================================================
   DOM REFERENCES
   ===================================================== */

const profileDisplayName  = document.getElementById("profileDisplayName");
const profileTitle        = document.getElementById("profileTitle");
const profileBioText      = document.getElementById("profileBioText");
const profileLevel        = document.getElementById("profileLevel");
const profileStatusText   = document.getElementById("profileStatusText");
const statusDot           = document.getElementById("statusDot");
const profileReputation   = document.getElementById("profileReputation");
const profileMemberSince  = document.getElementById("profileMemberSince");
const profileCampaignCount  = document.getElementById("profileCampaignCount");
const profileCharacterCount = document.getElementById("profileCharacterCount");
const profileFriendCount    = document.getElementById("profileFriendCount");
const profileForumPostCount = document.getElementById("profileForumPostCount");
const favoriteEditions    = document.getElementById("favoriteEditions");
const profileRoles        = document.getElementById("profileRoles");


/* =========================================================
   APPLY MODE BACKGROUND
   ========================================================= */

function applyModeBackground() {
  const mode = localStorage.getItem("mode") || "player";
  document.body.classList.remove("mode-player", "mode-dm");
  document.body.classList.add(`mode-${mode}`);
}


/* =====================================================
   PAGE INITIALIZATION
   ===================================================== */

document.addEventListener("DOMContentLoaded", () => {
  applyModeBackground();
  initializeNavigation();
  initializeButtons();
  initializeHoverEffects();
  fetchProfileData();
  /* presence.js handles status init — do NOT call applyStatus here */
});


/* =========================================================
   NAVIGATION SYSTEM
   ========================================================= */

function navigate(destination) {
  switch (destination) {
    case "home":
      window.location.href =
        localStorage.getItem("mode") === "dm"
          ? "dm_home_en.html"
          : "home_en.html";
      break;
    case "player":
      if (localStorage.getItem("mode") === "dm") {
        localStorage.setItem("mode", "player");
      } else {
        localStorage.setItem("mode", "dm");
      }
      applyModeBackground();
      break;
    case "profile":
      window.location.href = "profile_en.html";
      break;
    case "settings":
      window.location.href = "settings_en.html";
      break;
    default:
      console.warn("Unknown destination:", destination);
     case "messages":
        window.location.href = "messages_en.html";
        break;
     case "friends":
        openFriendsModal();
        break;
     case "search":
        openSearchModal();
        break;
  }
}


/* =====================================================
   NAVIGATION BUTTONS
   ===================================================== */

function initializeNavigation() {
  document.querySelectorAll(".navigation-btn").forEach((button) => {
    button.addEventListener("mouseenter", () => {
      button.style.transform = "translateY(-2px) scale(1.05)";
    });
    button.addEventListener("mouseleave", () => {
      button.style.transform = "translateY(0px) scale(1)";
    });
  });
}


/* =====================================================
   BUTTON ACTIONS
   ===================================================== */

function initializeButtons() {
  document.querySelectorAll("button[disabled]").forEach((button) => {
    button.addEventListener("click", () => {
      showToast("Feature not yet implemented.");
    });
  });
}


/* =====================================================
   PANEL HOVER EFFECTS
   ===================================================== */

function initializeHoverEffects() {
  document.querySelectorAll(".p-card").forEach((card) => {
    card.addEventListener("mouseenter", () => {
      card.style.transform   = "translateY(-4px)";
      card.style.borderColor = "rgba(255,196,92,0.45)";
      card.style.boxShadow   = "0 14px 40px rgba(0,0,0,0.55), 0 0 25px rgba(212,165,74,0.08)";
    });
    card.addEventListener("mouseleave", () => {
      card.style.transform   = "translateY(0px)";
      card.style.borderColor = "rgba(184,134,52,0.25)";
      card.style.boxShadow   = "0 10px 30px rgba(0,0,0,0.45)";
    });
  });
}


/* =====================================================
   TOAST SYSTEM
   ===================================================== */

function showToast(message) {
  const toast = document.getElementById("toast");
  toast.textContent      = message;
  toast.style.display    = "block";
  toast.style.opacity    = "1";
  toast.style.transform  = "translateY(0px)";

  setTimeout(() => {
    toast.style.opacity   = "0";
    toast.style.transform = "translateY(10px)";
    setTimeout(() => { toast.style.display = "none"; }, 300);
  }, 2500);
}


/* =====================================================
   NOTIFICATION BADGE
   ===================================================== */

function updateNotificationBadge(count) {
  const notifBadge = document.getElementById("notifBadge");
  if (count <= 0) {
    notifBadge.style.display = "none";
    return;
  }
  notifBadge.style.display = "flex";
  notifBadge.textContent   = count;
}

updateNotificationBadge(3);


/* =====================================================
   EDITION BADGE & ANIMATION STYLES
   ===================================================== */

const style = document.createElement("style");
style.textContent = `
.editions-grid { display: flex; flex-wrap: wrap; gap: 10px; }
.edition-badge {
  padding: 8px 14px; border-radius: 999px;
  background: rgba(70,40,20,0.85);
  border: 1px solid rgba(212,165,74,0.35);
  color: #f0d7a1; font-size: 0.9rem; transition: 0.25s ease;
}
.edition-badge:hover { transform: translateY(-2px); border-color: rgba(255,196,92,0.6); }
.role-tag {
  padding: 7px 12px; border-radius: 10px;
  background: rgba(30,20,12,0.95);
  border: 1px solid rgba(255,255,255,0.08); font-size: 0.85rem;
}
.roles-row { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; }
.loaded .p-card, .loaded .hero-banner { animation: fadeUp 0.5s ease forwards; }
@keyframes fadeUp {
  from { opacity: 0; transform: translateY(10px); }
  to   { opacity: 1; transform: translateY(0px); }
}
`;
document.head.appendChild(style);


/* =========================================================
   FETCH PROFILE DATA
   ========================================================= */

async function fetchProfileData() {
  try {
    const token = localStorage.getItem("token");

    const response = await fetch("/api/profile", {
      headers: { token }
    });

    if (!response.ok) throw new Error("FAILED TO FETCH PROFILE");

    const data = await response.json();
    console.log("PROFILE DATA:", data.profile);
    populateProfile(data.profile);

  } catch (error) {
    console.error("PROFILE LOAD ERROR:", error);
  }
}


/* =========================================================
   POPULATE PROFILE UI
   ========================================================= */

function populateProfile(user) {

  profileDisplayName.textContent  = user.display_name || "Unknown User";
  profileTitle.textContent        = user.title        || "No Title";
  profileBioText.textContent      = user.bio          || "No bio written.";

  profileMemberSince.textContent  = user.created_at
    ? new Date(user.created_at).getFullYear()
    : "—";

  profileReputation.textContent   = user.reputation ?? "0";
  profileFriendCount.textContent  = user.friend_count ?? "0";
  profileForumPostCount.textContent = user.forum_post_count ?? "0";
  
  const levelEl = document.getElementById("profileLevel");
   if (levelEl) {
      levelEl.textContent = `Lvl ${user.level || 1}`;
      levelEl.title       = `${user.level_title || "Initiate"} — ${user.xp || 0} XP`;
   }

  const xpBar   = document.getElementById("xpProgressBar");
  const xpLabel = document.getElementById("xpProgressLabel");
  if (xpBar)   xpBar.style.width   = `${user.progress || 0}%`;
  if (xpLabel) xpLabel.textContent =
    user.xp_for_next
      ? `${user.xp} / ${user.xp_for_next} XP`
      : `${user.xp} XP — Max Level`;

  fetchCharacterCount();

  document.body.classList.add("loaded");
}


/* =========================================================
   CHARACTER COUNT
   ========================================================= */

async function fetchCharacterCount() {
  try {
    const token    = localStorage.getItem("token");
    const response = await fetch("/api/characters", { headers: { token } });
    const data     = await response.json();
    const count    = data.characters ? data.characters.length : 0;

    profileCharacterCount.textContent = count;

    const vaultCharCount = document.getElementById("vaultCharCount");
    if (vaultCharCount) vaultCharCount.textContent = count;

  } catch (error) {
    console.error("Failed to load character count:", error);
    profileCharacterCount.textContent = "0";
  }
}

/* =====================================================
   PROFILE — UPCOMING SESSIONS
   ===================================================== */

async function loadProfileSessions() {
  const container = document.getElementById("sessionsList");
  if (!container) return;

  try {
    const events = await HSSchedule.upcoming();

    if (!events.length) {
      container.innerHTML = `
        <div class="empty-state">
          <div class="empty-icon">📅</div>
          <div class="empty-title">No Upcoming Sessions</div>
          <div class="empty-desc">
            Your scheduled sessions will appear here.
          </div>
        </div>`;
      return;
    }

    container.innerHTML = events.slice(0, 3).map(session => {
      const date = new Date(session.starts_at);

      return `
        <div class="session-row">

          <div class="session-date-block">
            <div class="session-month">
              ${date.toLocaleDateString(undefined, {
                month: "short"
              })}
            </div>

            <div class="session-day">
              ${date.getDate()}
            </div>
          </div>

          <div class="session-info">
            <div class="session-name">
              ${profileEscape(session.campaign_name)}
            </div>

            <div class="session-type">
              ${profileEscape(session.title)}
            </div>

            <div class="session-type">
              ${profileEscape(HSSchedule.typeLabel(session))}
            </div>
          </div>

          <div class="session-time">
            ${profileEscape(
              HSSchedule.displayTime(session.starts_at)
            )}
          </div>

        </div>`;
    }).join("");

  } catch (error) {
    console.error("Profile sessions:", error);

    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-title">Unable to load sessions</div>
      </div>`;
  }
}

/* =====================================================
   PROFILE — RECENT ACTIVITY
   ===================================================== */

async function loadProfileActivity() {
  const container = document.getElementById("activityList");
  if (!container) return;

  try {
    const result = await HSSchedule.request("/tavern-activity");

    if (!result.activity.length) {
      container.innerHTML = `
        <div class="empty-state">
          <div class="empty-icon">🕐</div>
          <div class="empty-title">No Recent Activity</div>
          <div class="empty-desc">
            Your campaign activity will appear here.
          </div>
        </div>`;
      return;
    }

    container.innerHTML = result.activity.slice(0, 3).map(item => {

      const icons = {
        session: "📅",
        campaign: "🏰",
        character: "⚔️",
        friend: "👥",
        achievement: "🏆"
      };

      const icon = icons[item.type] || "📜";

      return `
        <div class="activity-row">

          <div class="activity-icon">
            ${icon}
          </div>

          <div class="activity-text">
            <strong>${profileEscape(item.actor)}</strong>

            ${profileEscape(item.action)}

            <strong>
              ${profileEscape(item.target)}
            </strong>

            ${item.type === "session"
              ? `<div class="session-type">
                  ${profileEscape(item.campaign_name)} ·
                  ${profileEscape(
                    HSSchedule.displayDate(item.starts_at)
                  )} ·
                  ${profileEscape(
                    HSSchedule.displayTime(item.starts_at)
                  )}
                </div>`
              : ""}
          </div>

          <div class="activity-time">
            ${profileTimeAgo(item.happened_at)}
          </div>

        </div>`;
    }).join("");

  } catch (error) {
    console.error("Profile activity:", error);

    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-title">Unable to load activity</div>
      </div>`;
  }
}

/* =====================================================
   PROFILE — ACTIVE CAMPAIGNS
   ===================================================== */

async function loadProfileCampaigns() {
  const container = document.getElementById("campaignsList");
  const countEl = document.getElementById("profileCampaignCount");

  if (!container) return;

  try {
    const result = await HSSchedule.request("/my-vtts");

    if (!Array.isArray(result.vtts)) {
      throw new Error("Invalid campaign response.");
    }

    const campaigns = result.vtts;

    if (countEl) {
      countEl.textContent = campaigns.length;
    }

    if (!campaigns.length) {
      container.innerHTML = `
        <div class="empty-state">
          <div class="empty-icon">📖</div>
          <div class="empty-title">No Active Campaigns</div>
          <div class="empty-desc">
            Your campaigns will appear here.
          </div>
        </div>`;
      return;
    }

    container.innerHTML = campaigns.map(campaign => {

      const isDM = campaign.sessionType === "dm";
      const role = isDM ? "Dungeon Master" : "Player";

      return `
        <div class="campaign-row">

          <div class="campaign-thumb">
            ${isDM ? "👑" : "🛡️"}
          </div>

          <div class="campaign-info">

            <div class="campaign-name"
                 title="${profileEscape(
                   campaign.name
                 ).replace(/"/g, "&quot;")}">
              ${profileEscape(campaign.name)}
            </div>

            <div class="campaign-meta">
              ${role}
            </div>

            <div class="campaign-meta">
              ${profileEscape(campaign.playersCurrent ?? "—")}
              members
            </div>

          </div>

        </div>`;
    }).join("");

  } catch (error) {
    console.error("Profile campaigns:", error);

    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-title">
          Unable to load campaigns
        </div>
      </div>`;
  }
}

/* =====================================================
   PROFILE — LIVE DATA HELPERS
   ===================================================== */

function profileEscape(value) {
  const element = document.createElement("div");
  element.textContent = String(value ?? "");
  return element.innerHTML;
}

function profileTimeAgo(date) {
  const timestamp = new Date(date).getTime();

  if (!Number.isFinite(timestamp)) return "—";

  const seconds = Math.max(
    0,
    Math.floor((Date.now() - timestamp) / 1000)
  );

  if (seconds < 60) return "Just now";

  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;

  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

/* =====================================================
   PROFILE — LIVE REFRESH
   ===================================================== */

let profileLiveBusy = false;

async function refreshProfileLive() {
  if (profileLiveBusy || document.hidden) return;

  profileLiveBusy = true;

  try {
    await Promise.allSettled([
      loadProfileSessions(),
      loadProfileActivity(),
      loadProfileCampaigns()
    ]);
  } finally {
    profileLiveBusy = false;
  }
}

document.addEventListener("DOMContentLoaded", () => {
  refreshProfileLive();

  setInterval(refreshProfileLive, 30000);
});

document.addEventListener("visibilitychange", () => {
  if (!document.hidden) {
    refreshProfileLive();
  }
});
