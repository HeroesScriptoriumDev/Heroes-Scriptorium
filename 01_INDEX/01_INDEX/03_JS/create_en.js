"use strict";

/* ── DATA ── */
const NAV_ITEMS = [
  { icon:"⭐", name:"Experience & Progression", sub:"Leveling, Milestones", step:2 },
  { icon:"🎭", name:"Player Behavior",          sub:"Table rules & expectations", step:4 },
  { icon:"🎲", name:"The DM",                   sub:"Style, authority & approach", step:6 },
  { icon:"🛡", name:"Ethical Concerns",          sub:"Safety tools & content", step:5 },
  { icon:"⚔", name:"Character Creation",        sub:"Stats, alignment & more", step:3 },
  { icon:"🧝", name:"Races & Classes",           sub:"Options & restrictions", step:3 },
  { icon:"📖", name:"Game Style & Lifestyle",    sub:"Tone, length & world", step:1 },
  { icon:"🎒", name:"Backgrounds & Feats",       sub:"Character options", step:3 },
  { icon:"⚙", name:"General Mechanics",         sub:"Actions, crafting & downtime", step:3 },
  { icon:"✨", name:"Inspiration",               sub:"How it's earned & used", step:3 },
  { icon:"🎯", name:"Advantage & Checks",        sub:"Rules for rolls & checks", step:3 },
  { icon:"🔮", name:"Magic & Spells",            sub:"Casting, components & rules", step:3 },
  { icon:"👹", name:"NPCs & Creatures",          sub:"Enemies, vendors & more", step:6 },
  { icon:"💎", name:"Items & Equipment",         sub:"Magic items & attunement", step:3 },
  { icon:"💀", name:"Death & Resting",           sub:"Death, resurrection & rest", step:3 },
  { icon:"📝", name:"Final Notes",               sub:"Anything else to know", step:6 },
];

const ALL_CATS = [
  { icon:"⭐", name:"Experience",          detail:"Milestone, Story Milestones, Cap: None" },
  { icon:"👹", name:"NPCs & Creatures",    detail:"Bonus Actions, Crafting, Downtimes" },
  { icon:"🎯", name:"Checks & Rolls",      detail:"Advantage Stacks, Crits on Nat 20" },
  { icon:"💀", name:"Death & Resting",     detail:"Death Saves, Revivify, Long Rest" },
  { icon:"🎭", name:"Player Behavior",     detail:"18+, No PvP, Phones Mindful" },
  { icon:"📖", name:"Game Style",          detail:"Long-term, Roleplay Heavy, Heroic" },
  { icon:"🕵", name:"Stealth & Sneaky",    detail:"Stealth Rules, Traps, Invisibility" },
  { icon:"📝", name:"Final Notes",         detail:"Be kind, have fun, great story!" },
  { icon:"🎲", name:"The DM",             detail:"Narrative Focused, Collaborative" },
  { icon:"🎒", name:"Backgrounds & Feats",detail:"All Official, Feats Allowed" },
  { icon:"🔮", name:"Magic Items",         detail:"Attunement Required, Identify Rules" },
  { icon:"📋", name:"Spells & Effects",    detail:"Components Required, No Abuse" },
  { icon:"⚔", name:"Character Creation",  detail:"Standard Array, All Alignments" },
  { icon:"✨", name:"Inspiration",         detail:"Earned through Roleplay" },
  { icon:"🛡", name:"Safety & Ethics",     detail:"LGBTQ+ Friendly, Veils & Lines" },
  { icon:"🌍", name:"World & Setting",     detail:"Original, Living World, NPCs" },
];

const REVIEW_SECTS = [
  { key:"overview", title:"Campaign Overview",       items:["Name","System","Description","Player count"] },
  { key:"xp",       title:"Experience & Progression",items:["XP type","Milestones","Level cap"] },
  { key:"rules",    title:"Rules & Mechanics",       items:["Rule strictness","Homebrew","Combat rules"] },
  { key:"social",   title:"Social & Table Rules",    items:["Attendance","Age req","Expectations"] },
  { key:"themes",   title:"Themes & Safety",         items:["Content rating","Safety tools","Lines & Veils"] },
  { key:"dmstyle",  title:"DM Style & Philosophy",  items:["Narrative focus","Authority","Philosophy"] },
];

const State = { currentStep:1, totalSteps:7, completed: new Set() };

/* ── INIT ── */
document.addEventListener("DOMContentLoaded", () => {
  buildSidebarNav();
  buildAllCatGrid();
  buildReviewGrid();
  loadDraft();
  updatePreview();
  updateStepUI();
  setInterval(saveDraft, 60000);
});

function buildSidebarNav() {
  const nav = document.getElementById("sidebar-nav");
  if (!nav) return;
  // Group label
  const lbl = document.createElement("div");
  lbl.className = "sidebar-group-label";
  lbl.textContent = "Campaign Sections";
  nav.appendChild(lbl);

  NAV_ITEMS.forEach((item, i) => {
    const el = document.createElement("div");
    el.className = "nav-item" + (i === 0 ? " active" : "");
    el.dataset.step = item.step;
    el.onclick = () => goToStep(item.step);
    el.innerHTML = `<div class="nav-icon">${item.icon}</div><div class="nav-text"><div class="nav-name">${item.name}</div><div class="nav-sub">${item.sub}</div></div><div class="nav-check">✓</div>`;
    nav.appendChild(el);
  });
}

function buildAllCatGrid() {
  const grid = document.getElementById("all-cat-grid");
  if (!grid) return;
  grid.innerHTML = ALL_CATS.map(c => `
    <div class="cat-cell">
      <div class="cat-cell-header"><span class="cat-cell-icon">${c.icon}</span><span class="cat-check">✓</span></div>
      <div class="cat-name">${c.name}</div>
      <div class="cat-detail">${c.detail}</div>
    </div>
  `).join("");
}

function buildReviewGrid() {
  const grid = document.getElementById("review-grid");
  if (!grid) return;
  grid.innerHTML = REVIEW_SECTS.map(s => `
    <div class="review-card" id="rc-${s.key}">
      <div class="review-card-header">
        <span class="review-card-title">${s.title}</span>
        <span class="review-status partial" id="rs-${s.key}">Partial</span>
      </div>
      <div class="review-card-body" id="rb-${s.key}">${s.items.map(i=>`<div>• ${i}</div>`).join("")}</div>
      <div class="review-progress"><div class="review-progress-fill" id="rp-${s.key}" style="width:40%"></div></div>
    </div>
  `).join("");
}

/* ── NAVIGATION ── */
function goToStep(step) {
  if (step < 1 || step > State.totalSteps) return;
  if (stepHasContent(State.currentStep)) State.completed.add(State.currentStep);
  State.currentStep = step;
  updateStepUI();
  if (step === 7) updateReview();
  window.scrollTo({ top: 0, behavior: "smooth" });
}
function nextStep() { goToStep(State.currentStep + 1); }
function prevStep() { goToStep(State.currentStep - 1); }

function updateStepUI() {
  const s = State.currentStep;
  document.querySelectorAll(".wizard-section").forEach(el => el.classList.remove("active"));
  const sec = document.getElementById("step-" + s);
  if (sec) sec.classList.add("active");

  document.querySelectorAll(".step-btn").forEach(el => {
    const n = parseInt(el.dataset.step);
    el.classList.remove("active","done");
    if (n === s) el.classList.add("active");
    else if (State.completed.has(n)) el.classList.add("done");
  });

  const bp = document.getElementById("btn-prev");
  const bn = document.getElementById("btn-next");
  const ind = document.getElementById("step-indicator");
  if (bp) bp.style.visibility = s === 1 ? "hidden" : "visible";
  if (bn) bn.textContent = s === State.totalSteps ? "Finish ✓" : "Next →";
  if (ind) ind.textContent = `Step ${s} of ${State.totalSteps}`;

  document.querySelectorAll(".nav-item").forEach(el => {
    const n = parseInt(el.dataset.step);
    el.classList.toggle("active", n === s);
    el.classList.toggle("done", State.completed.has(n));
  });

  if (s === 7) updateCompletionRing();
}

function stepHasContent(step) {
  if (step === 1) return (document.getElementById("campaign-name")?.value?.trim().length || 0) > 0;
  return step >= 2 && step <= 6;
}

/* ── FORM CONTROLS ── */
function toggleTag(el) { el.classList.toggle("active"); updatePreview(); }
function selectRC(el, groupId) {
  document.getElementById(groupId)?.querySelectorAll(".radio-card").forEach(c => c.classList.remove("selected"));
  el.classList.add("selected");
  updatePreview();
}
function selectChip(el, groupId) {
  document.getElementById(groupId)?.querySelectorAll(".chip").forEach(c => c.classList.remove("selected"));
  el.classList.add("selected");
  updatePreview();
}
function stepNum(id, delta) {
  const inp = document.getElementById(id);
  if (!inp) return;
  inp.value = Math.max(parseInt(inp.min)||1, Math.min(parseInt(inp.max)||99, (parseInt(inp.value)||0)+delta));
  updatePreview();
}
function updateCharCount(inputId, countId, max) {
  const inp = document.getElementById(inputId);
  const cnt = document.getElementById(countId);
  if (inp && cnt) cnt.textContent = `${inp.value.length} / ${max}`;
}
function addMilestone() {
  const list = document.getElementById("milestone-list");
  if (!list) return;
  const idx = list.children.length + 1;
  const item = document.createElement("div");
  item.className = "milestone-item";
  item.innerHTML = `<span class="milestone-num">${idx}</span><span class="milestone-icon">✦</span><input type="text" class="milestone-input" placeholder="Add a campaign milestone…">`;
  list.appendChild(item);
}

/* ── LIVE PREVIEW ── */
const SYS_MAP = { dnd5e:"D&D 5e", dnd35:"D&D 3.5e", pf2e:"Pathfinder 2e", pf1e:"Pathfinder 1e", call:"Call of Cthulhu", sw:"Savage Worlds", custom:"Custom" };
const LEN_MAP = { oneshot:"One-Shot", short:"Short Campaign", medium:"Medium Campaign", long:"Long-term", open:"Open-Ended" };
const FRQ_MAP = { weekly:"Weekly", biweekly:"Bi-weekly", monthly:"Monthly", irregular:"Irregular" };
const FMT_MAP = { "online-vtt":"Online (VTT)", "online-video":"Online (Video)", "in-person":"In-Person", hybrid:"Hybrid", pbp:"Play by Post" };

function setText(id, val) { const el = document.getElementById(id); if (el) el.textContent = val; }

function updatePreview() {
  const name = document.getElementById("campaign-name")?.value?.trim() || "Campaign Name";
  setText("preview-name", name);
  setText("preview-system", SYS_MAP[document.getElementById("game-system")?.value] || "—");
  setText("preview-length", LEN_MAP[document.getElementById("campaign-length")?.value] || "—");
  setText("preview-freq", FRQ_MAP[document.getElementById("session-freq")?.value] || "—");
  setText("preview-format", FMT_MAP[document.getElementById("play-format")?.value] || "—");

  const desc = document.getElementById("campaign-desc")?.value?.trim();
  setText("preview-desc", desc || "Your campaign description will appear here.");

  const pMin = document.getElementById("players-min")?.value || 3;
  const pMax = document.getElementById("players-max")?.value || 5;
  setText("snap-players", `${pMin}–${pMax} Players`);

  const tones = document.querySelectorAll("#tone-tags .tag-option.active");
  setText("snap-tone", tones.length > 0 ? tones[0].textContent : "—");

  const expects = Array.from(document.querySelectorAll("#expect-tags .tag-option.active"));
  const et = document.getElementById("preview-expect-tags");
  if (et) et.innerHTML = expects.length ? expects.map(t=>`<span class="preview-expect-tag">${t.textContent}</span>`).join("") : `<span style="font-size:.75rem;color:var(--text-3)">—</span>`;

  // Snapshot
  const xpSel = document.querySelector("#xp-type .radio-card.selected .radio-card-title");
  if (xpSel) setText("snap-xp", xpSel.textContent);
  const pvpSel = document.querySelector("#pvp .chip.selected");
  if (pvpSel) setText("snap-pvp", pvpSel.textContent);
  const hwSel = document.querySelector("#homebrew .chip.selected");
  if (hwSel) setText("snap-hw", hwSel.textContent);
  const rsSel = document.querySelector("#rule-strictness .radio-card.selected .radio-card-title");
  if (rsSel) setText("snap-rules", rsSel.textContent);
}

/* ── REVIEW & COMPLETION ── */
function updateReview() {
  const pcts = { overview: calcOverviewPct(), xp:75, rules:80, social:60, themes:70, dmstyle:50 };
  Object.entries(pcts).forEach(([key, pct]) => {
    const bar = document.getElementById("rp-"+key);
    const stat = document.getElementById("rs-"+key);
    if (bar) bar.style.width = pct + "%";
    if (stat) {
      if (pct >= 90) { stat.className="review-status complete"; stat.textContent="Complete"; }
      else if (pct >= 40) { stat.className="review-status partial"; stat.textContent="Partial"; }
      else { stat.className="review-status empty"; stat.textContent="Empty"; }
    }
  });
  updateCompletionRing();
}

function calcOverviewPct() {
  let s = 0;
  if (document.getElementById("campaign-name")?.value?.trim()) s+=25;
  if (document.getElementById("game-system")?.value) s+=20;
  if (document.getElementById("campaign-desc")?.value?.trim()) s+=25;
  if (document.getElementById("campaign-length")?.value) s+=15;
  if (document.getElementById("session-freq")?.value) s+=15;
  return s;
}

function updateCompletionRing() {
  const pct = Math.round((State.completed.size / (State.totalSteps - 1)) * 100);
  const offset = 150.8 - (pct / 100) * 150.8;
  const fill = document.getElementById("completion-ring-fill");
  const label = document.getElementById("completion-pct");
  if (fill) fill.style.strokeDashoffset = offset;
  if (label) label.textContent = pct + "%";
}

/* ── SAVE / LOAD ── */
function saveDraft() {
  try {
    const data = {
      name: document.getElementById("campaign-name")?.value||"",
      system: document.getElementById("game-system")?.value||"",
      length: document.getElementById("campaign-length")?.value||"",
      freq: document.getElementById("session-freq")?.value||"",
      format: document.getElementById("play-format")?.value||"",
      desc: document.getElementById("campaign-desc")?.value||"",
      pMin: document.getElementById("players-min")?.value||3,
      pMax: document.getElementById("players-max")?.value||5,
      level: document.getElementById("starting-level")?.value||1,
    };
    localStorage.setItem("hs_cc_draft", JSON.stringify({ data, completed: [...State.completed], saved: new Date().toISOString() }));
  } catch(e) {}
  const ts = new Date().toLocaleTimeString([], {hour:"2-digit",minute:"2-digit"});
  const el = document.getElementById("last-saved");
  if (el) el.textContent = "Today at " + ts;
  showToast();
}

function loadDraft() {
  try {
    const raw = localStorage.getItem("hs_cc_draft");
    if (!raw) return;
    const { data:d, completed, saved } = JSON.parse(raw);
    const set = (id,v) => { const el=document.getElementById(id); if(el&&v) el.value=v; };
    set("campaign-name",d.name); set("game-system",d.system); set("campaign-length",d.length);
    set("session-freq",d.freq); set("play-format",d.format); set("campaign-desc",d.desc);
    set("players-min",d.pMin); set("players-max",d.pMax); set("starting-level",d.level);
    if (completed) completed.forEach(s => State.completed.add(s));
    if (saved) {
      const el = document.getElementById("last-saved");
      if (el) el.textContent = "Today at " + new Date(saved).toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"});
    }
    // Update char counts
    ["campaign-name","campaign-desc"].forEach(id => {
      const inp = document.getElementById(id);
      const cnt = document.getElementById(id === "campaign-name" ? "campaign-name-count" : "desc-count");
      const max = id === "campaign-name" ? 60 : 500;
      if (inp && cnt) cnt.textContent = `${inp.value.length} / ${max}`;
    });
  } catch(e) {}
}

function showToast() {
  const t = document.getElementById("save-toast");
  if (!t) return;
  t.classList.add("show");
  clearTimeout(t._timer);
  t._timer = setTimeout(() => t.classList.remove("show"), 2200);
}

function publishCampaign() {
  saveDraft();
  const name = document.getElementById("campaign-name")?.value?.trim() || "Unnamed Campaign";
  alert(`Campaign "${name}" ready to publish!\n\nIn your full app, this POSTs to your API and redirects to the campaign dashboard.`);
}

/* ── KEYBOARD SHORTCUTS ── */
window.addEventListener("keydown", e => {
  if ((e.ctrlKey||e.metaKey) && e.key==="s") { e.preventDefault(); saveDraft(); }
  if (e.altKey && e.key==="ArrowRight") nextStep();
  if (e.altKey && e.key==="ArrowLeft")  prevStep();
});
