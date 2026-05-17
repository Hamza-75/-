/* =========================================================================
   Dream Tracker — single-file vanilla JS app
   All data persists in localStorage under DT_STATE_V1.
   ========================================================================= */

const STORAGE_KEY = 'DT_STATE_V1';
const todayKey = () => new Date().toISOString().slice(0, 10);
const nowMs = () => Date.now();

/* ---------- Default quotes ---------- */
const QUOTES = [
  "Discipline is choosing between what you want now and what you want most.",
  "You don't rise to the level of your goals. You fall to the level of your systems.",
  "The secret of your future is hidden in your daily routine.",
  "Small daily improvements over time lead to stunning results.",
  "Motivation gets you started. Habit keeps you going.",
  "Do something today that your future self will thank you for.",
  "The only way it gets easier is if you start.",
  "Don't count the days, make the days count.",
  "A year from now you will wish you had started today.",
  "Hard choices, easy life. Easy choices, hard life.",
  "You are what you repeatedly do.",
  "Every day you don't quit, you win.",
  "Comfort is the enemy of progress.",
  "Your dream doesn't owe you anything. Work.",
  "No zero days."
];

/* ---------- State ---------- */
const defaultState = () => ({
  dream: { text: '', why: '' },
  milestones: { year: '', quarter: '', month: '', week: '' },
  skill: { name: '', resource: '' },
  habits: [
    { id: 'h_water', icon: '💧', name: 'Drink 2L water', target: 1 },
    { id: 'h_move', icon: '🏃', name: '20 min movement', target: 1 },
    { id: 'h_sleep', icon: '🌙', name: 'Sleep 7h+', target: 1 }
  ],
  days: {},             // { 'YYYY-MM-DD': { oneThing, oneDone, habits: {id: count}, skillMin, morning, evening } }
  reviews: {},          // { 'YYYY-Www': {...} }
  detox: { startDate: null, apps: [] },
  settings: { theme: 'dark', quoteIndex: 0 },
  celebratedMilestones: [],
  createdAt: nowMs()
});

let state = load();

function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultState();
    const parsed = JSON.parse(raw);
    return { ...defaultState(), ...parsed };
  } catch (e) {
    console.warn('Failed to load, starting fresh.', e);
    return defaultState();
  }
}
function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (e) {
    console.warn('Failed to save state', e);
    toast('⚠️ Save failed (storage full?)');
  }
}
function getDay(dateKey = todayKey()) {
  if (!state.days[dateKey]) {
    state.days[dateKey] = {
      oneThing: '',
      oneDone: false,
      habits: {},
      skillMin: 0,
      skillSessions: 0,
      morning: null,
      evening: null
    };
  }
  return state.days[dateKey];
}

/* ---------- Toast ---------- */
const toastEl = document.getElementById('toast');
let toastTimer;
function toast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), 1800);
}

/* ---------- Navigation ---------- */
const navBtns = document.querySelectorAll('.nav-btn');
const tabs = document.querySelectorAll('.tab');
const titles = {
  today:    ['Today', 'One focused day. One step closer.'],
  dream:    ['Your Dream', 'Write it. Own it. Chase it.'],
  habits:   ['Habits', 'Identity is built by what you do daily.'],
  skill:    ['The Skill', 'Deep work beats busy work.'],
  journal:  ['Journal', 'Start the day primed. End the day clean.'],
  detox:    ['Dopamine Detox', 'Reclaim your focus.'],
  review:   ['Weekly Review', 'What got shipped? What got dodged?'],
  stats:    ['Stats', 'The data tells the truth.'],
  settings: ['Settings', 'Customize, back up, keep control.']
};
function go(tab) {
  navBtns.forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
  tabs.forEach(t => t.classList.toggle('active', t.id === 'tab-' + tab));
  const [title, sub] = titles[tab] || [tab, ''];
  document.getElementById('page-title').textContent = title;
  document.getElementById('page-subtitle').textContent = sub;
  if (tab === 'stats') renderStats();
  if (tab === 'habits') renderHabitsFull();
  if (tab === 'journal') renderJournalList();
  if (tab === 'review') renderReviews();
  if (tab === 'detox') renderDetox();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
navBtns.forEach(btn => btn.addEventListener('click', () => go(btn.dataset.tab)));
document.querySelectorAll('[data-goto]').forEach(b => b.addEventListener('click', () => go(b.dataset.goto)));

/* ---------- Theme ---------- */
function applyTheme(t) {
  document.documentElement.setAttribute('data-theme', t);
  const setTheme = document.getElementById('set-theme');
  if (setTheme) setTheme.value = t;
  state.settings.theme = t;
  save();
}
document.getElementById('theme-toggle').addEventListener('click', () => {
  applyTheme(state.settings.theme === 'dark' ? 'light' : 'dark');
});
document.getElementById('set-theme').addEventListener('change', e => applyTheme(e.target.value));
applyTheme(state.settings.theme || 'dark');

/* ---------- Dates / streaks ---------- */
function prettyDate(d = new Date()) {
  return d.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
}
function weekKey(d = new Date()) {
  // ISO week key like 2026-W19
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((t - yearStart) / 86400000 + 1) / 7);
  return `${t.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}
function dateKeyAt(daysAgo) {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return d.toISOString().slice(0, 10);
}
function isActiveDay(day) {
  if (!day) return false;
  if (day.oneDone) return true;
  if (day.skillMin && day.skillMin > 0) return true;
  const habits = day.habits || {};
  if (Object.values(habits).some(v => v > 0)) return true;
  if (day.morning || day.evening) return true;
  return false;
}
function computeStreak() {
  // If today is incomplete, the streak still counts from yesterday backwards.
  let streak = 0;
  for (let i = 0; i < 500; i++) {
    const k = dateKeyAt(i);
    if (isActiveDay(state.days[k])) streak++;
    else {
      if (i === 0) continue; // allow today to be incomplete without breaking
      break;
    }
  }
  return streak;
}
function computeLongestStreak() {
  const keys = Object.keys(state.days).sort();
  let longest = 0, run = 0, prev = null;
  for (const k of keys) {
    if (!isActiveDay(state.days[k])) { run = 0; prev = k; continue; }
    if (prev) {
      const diff = (new Date(k) - new Date(prev)) / 86400000;
      if (diff === 1) run += 1;
      else run = 1;
    } else run = 1;
    if (run > longest) longest = run;
    prev = k;
  }
  return longest;
}
function activeDaysCount() {
  return Object.values(state.days).filter(isActiveDay).length;
}
function last30Rate() {
  let active = 0;
  for (let i = 0; i < 30; i++) if (isActiveDay(state.days[dateKeyAt(i)])) active++;
  return Math.round((active / 30) * 100);
}

/* ---------- Today rendering ---------- */
function renderToday() {
  const today = getDay();
  document.getElementById('today-date').textContent = prettyDate();
  document.getElementById('onething-input').value = today.oneThing || '';
  document.getElementById('onething-done').checked = !!today.oneDone;

  // Streak (animated)
  const streak = computeStreak();
  const streakEl = document.getElementById('streak-count');
  const sidebarStreakEl = document.getElementById('sidebar-streak');
  const prevStreak = parseInt(streakEl.textContent, 10) || 0;
  animateCount(streakEl, streak);
  animateCount(sidebarStreakEl, streak);
  if (streak !== prevStreak) {
    popEl(streakEl);
    popEl(sidebarStreakEl);
  }
  animateCount(document.getElementById('streak-longest'), computeLongestStreak());
  animateCount(document.getElementById('streak-total'), activeDaysCount());
  document.getElementById('streak-rate').textContent = last30Rate() + '%';

  // Streak milestone celebration (7 / 30 / 100 / 365)
  checkStreakMilestone(streak);

  renderTodayHabits();
  renderQuote();
  renderHeatmap();
  renderMiniTimer();
}

/* One-thing */
document.getElementById('onething-save').addEventListener('click', () => {
  getDay().oneThing = document.getElementById('onething-input').value.trim();
  save(); toast('Saved'); renderToday();
});
document.getElementById('onething-input').addEventListener('keydown', e => {
  if (e.key === 'Enter') document.getElementById('onething-save').click();
});
document.getElementById('onething-done').addEventListener('change', e => {
  getDay().oneDone = e.target.checked;
  save();
  toast(e.target.checked ? '🔥 Keep the streak' : 'Unchecked');
  if (e.target.checked) confettiBurst(50);
  renderToday();
});

/* ---------- Habits ---------- */
function renderTodayHabits() {
  const list = document.getElementById('today-habits');
  list.innerHTML = '';
  const day = getDay();
  if (!state.habits.length) {
    list.innerHTML = '<li class="empty">No habits yet. Add one in the Habits tab.</li>';
    return;
  }
  state.habits.forEach(h => {
    const count = day.habits[h.id] || 0;
    const done = count >= (h.target || 1);
    const li = document.createElement('li');
    li.innerHTML = `
      <div class="habit-main">
        <span class="habit-icon">${h.icon || '✅'}</span>
        <div>
          <div class="habit-name">${escapeHtml(h.name)}</div>
          <div class="habit-sub">${count}/${h.target || 1} today</div>
        </div>
      </div>
      <button class="habit-check ${done ? 'done' : ''}" aria-label="Toggle" data-id="${h.id}">${done ? '✓' : '+'}</button>
    `;
    list.appendChild(li);
  });
  list.querySelectorAll('.habit-check').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.id;
      const h = state.habits.find(x => x.id === id);
      const target = h?.target || 1;
      const day = getDay();
      const cur = day.habits[id] || 0;
      day.habits[id] = cur >= target ? 0 : cur + 1;
      save(); renderToday();
    });
  });
}

function renderHabitsFull() {
  const list = document.getElementById('habits-full');
  list.innerHTML = '';
  if (!state.habits.length) {
    list.innerHTML = '<li class="empty">No habits yet. Click "+ Add Habit".</li>';
  }
  const day = getDay();
  state.habits.forEach(h => {
    const count = day.habits[h.id] || 0;
    const done = count >= (h.target || 1);
    const li = document.createElement('li');
    li.innerHTML = `
      <div class="habit-main">
        <span class="habit-icon">${h.icon || '✅'}</span>
        <div>
          <div class="habit-name">${escapeHtml(h.name)}</div>
          <div class="habit-sub">Target: ${h.target}/day</div>
        </div>
      </div>
      <div style="display:flex; gap:8px; align-items:center;">
        <button class="habit-check ${done ? 'done' : ''}" data-id="${h.id}">${done ? '✓' : '+'}</button>
        <button class="habit-delete" data-del="${h.id}" title="Delete">🗑</button>
      </div>
    `;
    list.appendChild(li);
  });
  list.querySelectorAll('.habit-check').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.id;
      const h = state.habits.find(x => x.id === id);
      const target = h?.target || 1;
      const day = getDay();
      const cur = day.habits[id] || 0;
      day.habits[id] = cur >= target ? 0 : cur + 1;
      save(); renderHabitsFull(); renderTodayHabits(); renderToday();
    });
  });
  list.querySelectorAll('.habit-delete').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.del;
      if (!confirm('Delete this habit? History is kept in saved days.')) return;
      state.habits = state.habits.filter(h => h.id !== id);
      save(); renderHabitsFull(); renderTodayHabits(); renderToday(); renderHabitGrid();
    });
  });
  renderHabitGrid();
}

function renderHabitGrid() {
  const grid = document.getElementById('habit-grid');
  if (!grid) return;
  grid.innerHTML = '';
  if (!state.habits.length) return;
  state.habits.forEach(h => {
    const row = document.createElement('div');
    row.className = 'habit-row';
    let cells = '';
    for (let i = 29; i >= 0; i--) {
      const d = state.days[dateKeyAt(i)];
      const count = d?.habits?.[h.id] || 0;
      const done = count >= (h.target || 1);
      cells += `<div class="cell ${done ? 'done' : ''}" title="${dateKeyAt(i)}: ${count}"></div>`;
    }
    row.innerHTML = `<div class="habit-label">${h.icon || '✅'} <span>${escapeHtml(h.name)}</span></div><div class="habit-cells">${cells}</div>`;
    grid.appendChild(row);
  });
}

/* Habit dialog */
const habitDialog = document.getElementById('habit-dialog');
document.getElementById('habit-add-btn').addEventListener('click', () => {
  document.getElementById('habit-icon').value = '✅';
  document.getElementById('habit-name').value = '';
  document.getElementById('habit-target').value = 1;
  habitDialog.showModal();
});
document.getElementById('habit-cancel').addEventListener('click', () => habitDialog.close());
document.getElementById('habit-form').addEventListener('submit', e => {
  e.preventDefault();
  const icon = document.getElementById('habit-icon').value.trim() || '✅';
  const name = document.getElementById('habit-name').value.trim();
  const target = parseInt(document.getElementById('habit-target').value, 10) || 1;
  if (!name) return;
  state.habits.push({ id: 'h_' + Math.random().toString(36).slice(2, 8), icon, name, target });
  save();
  habitDialog.close();
  renderHabitsFull(); renderTodayHabits(); renderToday();
  toast('Habit added');
});

/* ---------- Dream ---------- */
function renderDream() {
  document.getElementById('dream-text').value = state.dream.text || '';
  document.getElementById('dream-why').value = state.dream.why || '';
  document.getElementById('ms-year').value = state.milestones.year || '';
  document.getElementById('ms-quarter').value = state.milestones.quarter || '';
  document.getElementById('ms-month').value = state.milestones.month || '';
  document.getElementById('ms-week').value = state.milestones.week || '';
  document.getElementById('skill-name').value = state.skill.name || '';
  document.getElementById('skill-resource').value = state.skill.resource || '';
}
document.getElementById('dream-save').addEventListener('click', () => {
  state.dream.text = document.getElementById('dream-text').value.trim();
  state.dream.why = document.getElementById('dream-why').value.trim();
  save(); toast('Dream locked in 🔥');
});
document.getElementById('ms-save').addEventListener('click', () => {
  state.milestones = {
    year: document.getElementById('ms-year').value.trim(),
    quarter: document.getElementById('ms-quarter').value.trim(),
    month: document.getElementById('ms-month').value.trim(),
    week: document.getElementById('ms-week').value.trim()
  };
  save(); toast('Milestones saved');
});
document.getElementById('skill-save').addEventListener('click', () => {
  state.skill = {
    name: document.getElementById('skill-name').value.trim(),
    resource: document.getElementById('skill-resource').value.trim()
  };
  save(); toast('Skill locked'); renderMiniTimer();
});

/* ---------- Quote ---------- */
function renderQuote() {
  const today = todayKey();
  // rotate once per day
  const last = localStorage.getItem('DT_QUOTE_DATE');
  if (last !== today) {
    state.settings.quoteIndex = (state.settings.quoteIndex + 1) % QUOTES.length;
    localStorage.setItem('DT_QUOTE_DATE', today);
    save();
  }
  document.getElementById('quote').textContent = QUOTES[state.settings.quoteIndex % QUOTES.length];
}

/* ---------- Heatmap ---------- */
function renderHeatmap() {
  const hm = document.getElementById('heatmap');
  hm.innerHTML = '';
  // Render last 364 days + today = 365 cells, padded so today lands on its weekday
  const DAYS = 364;
  const today = new Date();
  const start = new Date();
  start.setDate(today.getDate() - DAYS);
  // Pad start of grid so that today (last cell) sits on its current day-of-week row.
  // CSS grid is row-major across columns; we want the very first column to begin on Sunday.
  const pad = start.getDay();
  for (let i = 0; i < pad; i++) {
    const cell = document.createElement('div');
    cell.className = 'hm-cell';
    cell.style.visibility = 'hidden';
    hm.appendChild(cell);
  }
  for (let i = 0; i <= DAYS; i++) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    const key = d.toISOString().slice(0, 10);
    const day = state.days[key];
    const level = levelForDay(day);
    const cell = document.createElement('div');
    cell.className = `hm-cell ${level ? 'lvl-' + level : ''}`;
    cell.title = `${key} — ${describeDay(day)}`;
    cell.style.setProperty('--i', i);
    hm.appendChild(cell);
  }
  // Trailing pad so the grid ends on Saturday (visual completeness)
  const trailingPad = 6 - today.getDay();
  for (let i = 0; i < trailingPad; i++) {
    const cell = document.createElement('div');
    cell.className = 'hm-cell';
    cell.style.visibility = 'hidden';
    hm.appendChild(cell);
  }
}
function levelForDay(day) {
  if (!day) return 0;
  let score = 0;
  if (day.oneDone) score += 2;
  if (day.skillMin >= 60) score += 2; else if (day.skillMin >= 15) score += 1;
  const habitsDone = Object.values(day.habits || {}).filter(v => v > 0).length;
  if (habitsDone >= 3) score += 2; else if (habitsDone >= 1) score += 1;
  if (day.evening) score += 1;
  if (score >= 5) return 4;
  if (score >= 3) return 3;
  if (score >= 2) return 2;
  if (score >= 1) return 1;
  return 0;
}
function describeDay(day) {
  if (!day) return 'no activity';
  const bits = [];
  if (day.oneDone) bits.push('ONE ✓');
  if (day.skillMin) bits.push(day.skillMin + 'm skill');
  const habitsDone = Object.values(day.habits || {}).filter(v => v > 0).length;
  if (habitsDone) bits.push(habitsDone + ' habits');
  return bits.join(', ') || 'no activity';
}

/* ---------- Timers ---------- */
const timer = {
  durationSec: 25 * 60,
  remaining: 25 * 60,
  running: false,
  interval: null,
  startedAt: null,
  loggedMin: 0   // minutes already logged in this session via pause(s)
};

function formatTime(sec) {
  sec = Math.max(0, Math.floor(sec));
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
function renderTimer() {
  const t = formatTime(timer.remaining);
  const big = document.getElementById('big-timer');
  const mini = document.getElementById('mini-timer');
  big.textContent = t;
  mini.textContent = t;
  // Running aura + urgency in last 30s
  const running = timer.running;
  const urgent = running && timer.remaining > 0 && timer.remaining <= 30;
  big.classList.toggle('running', running && !urgent);
  big.classList.toggle('urgent', urgent);
  mini.classList.toggle('running', running && !urgent);
  mini.classList.toggle('urgent', urgent);
  document.title = (running ? '▶ ' + t + ' — ' : '') + 'Dream Tracker';
}
function setDuration(minutes) {
  timer.durationSec = minutes * 60;
  timer.remaining = timer.durationSec;
  timer.loggedMin = 0;
  renderTimer();
}
function startTimer() {
  if (timer.running) return;
  timer.running = true;
  timer.startedAt = nowMs();
  timer.interval = setInterval(tick, 1000);
  renderTimer();
}
function pauseTimer() {
  if (!timer.running) return;
  timer.running = false;
  clearInterval(timer.interval);
  // Log partial minutes since the last start/resume
  if (timer.startedAt) {
    const elapsedMin = Math.floor((nowMs() - timer.startedAt) / 60000);
    if (elapsedMin >= 1) {
      addSkillMinutes(elapsedMin, false);
      timer.loggedMin += elapsedMin;
    }
  }
  timer.startedAt = null;
  renderTimer();
}
function resetTimer() {
  clearInterval(timer.interval);
  timer.running = false;
  timer.remaining = timer.durationSec;
  timer.startedAt = null;
  timer.loggedMin = 0;
  renderTimer();
}
function tick() {
  timer.remaining -= 1;
  // Subtle "blip" sound during the last 5 seconds (5..1)
  if (timer.remaining > 0 && timer.remaining <= 5) {
    blip(880, 0.06, 0.08);
  }
  if (timer.remaining <= 0) {
    clearInterval(timer.interval);
    timer.running = false;
    const fullMins = Math.floor(timer.durationSec / 60);
    // Subtract any minutes already logged via prior pauses to avoid double-count
    const remainingToLog = Math.max(0, fullMins - timer.loggedMin);
    if (remainingToLog > 0) addSkillMinutes(remainingToLog, true);
    else {
      // session still counts even if all minutes were already logged via pauses
      const day = getDay();
      day.skillSessions = (day.skillSessions || 0) + 1;
      save();
      renderSkillTotals();
      renderToday();
    }
    timer.remaining = timer.durationSec;
    timer.startedAt = null;
    timer.loggedMin = 0;
    beep();
    confettiBurst(80);
    notify('Session complete', `${fullMins} min logged to ${state.skill.name || 'your skill'}`);
    toast(`🎉 +${fullMins} min logged`);
  }
  renderTimer();
}
function addSkillMinutes(mins, countSession) {
  const day = getDay();
  day.skillMin = (day.skillMin || 0) + mins;
  if (countSession) day.skillSessions = (day.skillSessions || 0) + 1;
  save();
  renderSkillTotals();
  renderToday();
}
function renderMiniTimer() {
  document.getElementById('mini-skill-name').textContent =
    state.skill.name ? '⚡ ' + state.skill.name : 'No skill set — go to Skill tab';
}
document.getElementById('mini-start').addEventListener('click', () => { setDuration(25); startTimer(); go('skill'); });
document.getElementById('mini-reset').addEventListener('click', () => resetTimer());
document.getElementById('big-start').addEventListener('click', () => startTimer());
document.getElementById('big-pause').addEventListener('click', () => pauseTimer());
document.getElementById('big-reset').addEventListener('click', () => resetTimer());
document.querySelectorAll('[data-min]').forEach(btn => {
  btn.addEventListener('click', () => setDuration(parseInt(btn.dataset.min, 10)));
});
function renderSkillTotals() {
  const today = getDay();
  document.getElementById('skill-today').textContent = today.skillMin || 0;
  let week = 0, total = 0, sessions = 0;
  for (let i = 0; i < 7; i++) {
    const d = state.days[dateKeyAt(i)];
    if (d) week += d.skillMin || 0;
  }
  Object.values(state.days).forEach(d => {
    total += d.skillMin || 0;
    sessions += d.skillSessions || 0;
  });
  document.getElementById('skill-week').textContent = week;
  document.getElementById('skill-total').textContent = total;
  document.getElementById('skill-sessions').textContent = sessions;
}
/* ---------- Audio ----------
   A shared AudioContext + gentle "blip" used both for the per-second tick
   in the last 5 seconds and the longer celebratory beep on completion. */
let _audioCtx = null;
function audioCtx() {
  if (!_audioCtx) {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) _audioCtx = new Ctx();
    } catch (_) { /* ignore */ }
  }
  return _audioCtx;
}
function blip(freq = 880, peakGain = 0.08, durationSec = 0.12) {
  const ctx = audioCtx();
  if (!ctx) return;
  try {
    if (ctx.state === 'suspended') ctx.resume();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.connect(g); g.connect(ctx.destination);
    o.type = 'sine';
    o.frequency.value = freq;
    const t = ctx.currentTime;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peakGain, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + durationSec);
    o.start(t);
    o.stop(t + durationSec + 0.02);
  } catch (_) { /* ignore */ }
}
function beep() {
  // longer, brighter celebratory tone for completion
  blip(880, 0.3, 0.6);
}
function notify(title, body) {
  if (typeof Notification === 'undefined') return;
  if (Notification.permission === 'granted') {
    try { new Notification(title, { body, icon: 'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 100 100%22%3E%3Ctext y=%22.9em%22 font-size=%2290%22%3E%F0%9F%94%A5%3C/text%3E%3C/svg%3E' }); }
    catch(_){}
  }
}

/* ---------- Journal ---------- */
document.getElementById('jr-mood').addEventListener('input', e => {
  document.getElementById('jr-mood-val').textContent = e.target.value;
});
document.getElementById('jr-morning-save').addEventListener('click', () => {
  const day = getDay();
  day.morning = {
    one: document.getElementById('jr-one').value.trim(),
    feel: document.getElementById('jr-feel').value.trim(),
    block: document.getElementById('jr-block').value.trim(),
    at: nowMs()
  };
  // Also copy ONE thing to today
  if (day.morning.one && !day.oneThing) day.oneThing = day.morning.one;
  save(); toast('Morning saved ☀️'); renderJournalList(); renderToday();
});
document.getElementById('jr-evening-save').addEventListener('click', () => {
  const day = getDay();
  day.evening = {
    done: document.getElementById('jr-done').value,
    learn: document.getElementById('jr-learn').value.trim(),
    tomorrow: document.getElementById('jr-tomorrow').value.trim(),
    mood: parseInt(document.getElementById('jr-mood').value, 10),
    at: nowMs()
  };
  save(); toast('Evening saved 🌙'); renderJournalList(); renderToday();
});

function renderJournalList() {
  const el = document.getElementById('journal-list');
  if (!el) return;
  const keys = Object.keys(state.days).sort().reverse();
  const items = [];
  for (const k of keys) {
    const d = state.days[k];
    if (!d.morning && !d.evening) continue;
    const m = d.morning, e = d.evening;
    items.push(`
      <div class="journal-item">
        <div class="jdate">${k} — ${prettyDate(new Date(k))}</div>
        ${m ? `<div class="jrow"><strong>🌅 ONE:</strong> ${escapeHtml(m.one)}</div>
               ${m.feel ? `<div class="jrow"><strong>Feel:</strong> ${escapeHtml(m.feel)}</div>` : ''}
               ${m.block ? `<div class="jrow"><strong>Obstacle:</strong> ${escapeHtml(m.block)}</div>` : ''}` : ''}
        ${e ? `<div class="jrow"><strong>🌙 Done:</strong> ${escapeHtml(e.done || '—')} · <strong>Mood:</strong> ${e.mood || '—'}/10</div>
               ${e.learn ? `<div class="jrow"><strong>Learned:</strong> ${escapeHtml(e.learn)}</div>` : ''}
               ${e.tomorrow ? `<div class="jrow"><strong>Tomorrow:</strong> ${escapeHtml(e.tomorrow)}</div>` : ''}` : ''}
      </div>
    `);
  }
  el.innerHTML = items.join('') || '<div class="empty">No entries yet.</div>';
}

/* ---------- Detox ---------- */
function renderDetox() {
  const start = state.detox.startDate;
  let days = 0;
  if (start) days = Math.floor((Date.now() - new Date(start).getTime()) / 86400000);
  document.getElementById('detox-days').textContent = Math.max(0, days);
  const ul = document.getElementById('detox-apps');
  ul.innerHTML = state.detox.apps.map((a, i) => `<li>${escapeHtml(a)} <button data-idx="${i}">✕</button></li>`).join('');
  ul.querySelectorAll('button').forEach(b => b.addEventListener('click', () => {
    state.detox.apps.splice(parseInt(b.dataset.idx, 10), 1);
    save(); renderDetox();
  }));
}
document.getElementById('detox-start').addEventListener('click', () => {
  state.detox.startDate = todayKey();
  save(); toast('Detox started 🧘'); renderDetox();
});
document.getElementById('detox-break').addEventListener('click', () => {
  if (!confirm('Reset detox counter to 0?')) return;
  state.detox.startDate = todayKey();
  save(); renderDetox();
});
document.getElementById('detox-app-add').addEventListener('click', () => {
  const i = document.getElementById('detox-app-input');
  const v = i.value.trim();
  if (!v) return;
  state.detox.apps.push(v);
  i.value = '';
  save(); renderDetox();
});
document.getElementById('detox-app-input').addEventListener('keydown', e => {
  if (e.key === 'Enter') document.getElementById('detox-app-add').click();
});

/* ---------- Reviews ---------- */
document.getElementById('rv-rating').addEventListener('input', e => {
  document.getElementById('rv-rating-val').textContent = e.target.value;
});
document.getElementById('rv-save').addEventListener('click', () => {
  const key = weekKey();
  state.reviews[key] = {
    shipped: document.getElementById('rv-shipped').value.trim(),
    avoided: document.getElementById('rv-avoided').value.trim(),
    next: document.getElementById('rv-next').value.trim(),
    remove: document.getElementById('rv-remove').value.trim(),
    rating: parseInt(document.getElementById('rv-rating').value, 10),
    at: nowMs()
  };
  save(); toast('Weekly review saved'); renderReviews();
});
function renderReviews() {
  const chip = document.getElementById('review-week');
  if (chip) chip.textContent = weekKey();
  // load current week if present
  const key = weekKey();
  const r = state.reviews[key];
  if (r) {
    document.getElementById('rv-shipped').value = r.shipped || '';
    document.getElementById('rv-avoided').value = r.avoided || '';
    document.getElementById('rv-next').value = r.next || '';
    document.getElementById('rv-remove').value = r.remove || '';
    document.getElementById('rv-rating').value = r.rating || 7;
    document.getElementById('rv-rating-val').textContent = r.rating || 7;
  }
  const list = document.getElementById('reviews-list');
  if (!list) return;
  const keys = Object.keys(state.reviews).sort().reverse();
  list.innerHTML = keys.map(k => {
    const r = state.reviews[k];
    return `
      <div class="journal-item">
        <div class="jdate">${k} · ⭐ ${r.rating || '—'}/10</div>
        ${r.shipped ? `<div class="jrow"><strong>Shipped:</strong> ${escapeHtml(r.shipped)}</div>` : ''}
        ${r.avoided ? `<div class="jrow"><strong>Avoided:</strong> ${escapeHtml(r.avoided)}</div>` : ''}
        ${r.next ? `<div class="jrow"><strong>Next week ONE:</strong> ${escapeHtml(r.next)}</div>` : ''}
        ${r.remove ? `<div class="jrow"><strong>Removing:</strong> ${escapeHtml(r.remove)}</div>` : ''}
      </div>
    `;
  }).join('') || '<div class="empty">No past reviews yet.</div>';
}

/* ---------- Stats ---------- */
function renderStats() {
  document.getElementById('stat-active-days').textContent = activeDaysCount();
  document.getElementById('stat-streak').textContent = computeStreak();
  document.getElementById('stat-longest').textContent = computeLongestStreak();
  document.getElementById('stat-one-done').textContent = Object.values(state.days).filter(d => d.oneDone).length;
  document.getElementById('stat-skill-total').textContent = Object.values(state.days).reduce((a, d) => a + (d.skillMin || 0), 0);
  let habitCheckins = 0;
  Object.values(state.days).forEach(d => {
    Object.values(d.habits || {}).forEach(v => { if (v > 0) habitCheckins++; });
  });
  document.getElementById('stat-habits').textContent = habitCheckins;
  document.getElementById('stat-reviews').textContent = Object.keys(state.reviews).length;
  document.getElementById('stat-journals').textContent = Object.values(state.days).filter(d => d.morning || d.evening).length;

  drawSkillChart();
  drawMoodChart();
}

function drawSkillChart() {
  const canvas = document.getElementById('skill-chart');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const w = canvas.width = canvas.offsetWidth;
  const h = canvas.height = 160;
  ctx.clearRect(0, 0, w, h);
  const data = [];
  for (let i = 13; i >= 0; i--) data.push(state.days[dateKeyAt(i)]?.skillMin || 0);
  const max = Math.max(60, ...data);
  const barW = (w - 20) / data.length - 6;
  const css = getComputedStyle(document.documentElement);
  const primary = css.getPropertyValue('--primary').trim() || '#ff6b35';
  const dim = css.getPropertyValue('--text-dim').trim() || '#888';
  data.forEach((v, i) => {
    const x = 10 + i * (barW + 6);
    const barH = (v / max) * (h - 30);
    const y = h - 20 - barH;
    ctx.fillStyle = primary;
    ctx.globalAlpha = v ? 0.9 : 0.2;
    roundRect(ctx, x, y, barW, barH || 2, 4, true);
    ctx.globalAlpha = 1;
    ctx.fillStyle = dim; ctx.font = '10px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(v || '', x + barW / 2, y - 4);
  });
  ctx.fillStyle = dim; ctx.font = '10px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('14 days ago', 10, h - 4);
  ctx.textAlign = 'right';
  ctx.fillText('today', w - 10, h - 4);
}

function drawMoodChart() {
  const canvas = document.getElementById('mood-chart');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const w = canvas.width = canvas.offsetWidth;
  const h = canvas.height = 160;
  ctx.clearRect(0, 0, w, h);
  const keys = Object.keys(state.days).sort();
  const moods = [];
  for (const k of keys) {
    const m = state.days[k]?.evening?.mood;
    if (m) moods.push({ k, m });
  }
  const recent = moods.slice(-30);
  if (recent.length < 2) {
    ctx.fillStyle = '#888'; ctx.font = '12px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('Save at least 2 evening journals to see mood trend.', w / 2, h / 2);
    return;
  }
  const css = getComputedStyle(document.documentElement);
  const primary = css.getPropertyValue('--primary').trim() || '#ff6b35';
  ctx.strokeStyle = primary; ctx.lineWidth = 2.5; ctx.lineJoin = 'round';
  ctx.beginPath();
  recent.forEach((p, i) => {
    const x = 10 + (w - 20) * (i / (recent.length - 1));
    const y = 10 + (h - 30) * (1 - (p.m - 1) / 9);
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  });
  ctx.stroke();
  ctx.fillStyle = primary;
  recent.forEach((p, i) => {
    const x = 10 + (w - 20) * (i / (recent.length - 1));
    const y = 10 + (h - 30) * (1 - (p.m - 1) / 9);
    ctx.beginPath(); ctx.arc(x, y, 3, 0, Math.PI * 2); ctx.fill();
  });
  ctx.fillStyle = '#888'; ctx.font = '10px sans-serif';
  ctx.textAlign = 'left'; ctx.fillText('1', 0, h - 10);
  ctx.fillText('10', 0, 14);
}

function roundRect(ctx, x, y, w, h, r, fill) {
  if (w <= 0 || h <= 0) return;
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
  if (fill) ctx.fill();
}

/* ---------- Settings: export/import/wipe/notifications ---------- */
document.getElementById('set-export').addEventListener('click', () => {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = `dream-tracker-${todayKey()}.json`;
  document.body.appendChild(a); a.click(); a.remove();
  URL.revokeObjectURL(url);
  toast('Backup downloaded');
});
document.getElementById('set-import').addEventListener('change', e => {
  const file = e.target.files[0]; if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(reader.result);
      if (!confirm('This will overwrite current data. Continue?')) return;
      state = { ...defaultState(), ...parsed };
      save(); toast('Data imported'); renderAll();
    } catch (err) { alert('Invalid JSON'); }
  };
  reader.readAsText(file);
});
document.getElementById('set-wipe').addEventListener('click', () => {
  if (!confirm('Wipe ALL data permanently? This cannot be undone.')) return;
  if (!confirm('Really? Last chance.')) return;
  localStorage.removeItem(STORAGE_KEY);
  state = defaultState(); save(); renderAll();
  toast('All data wiped');
});
document.getElementById('set-notif').addEventListener('click', async () => {
  if (typeof Notification === 'undefined') return toast('Notifications not supported');
  const r = await Notification.requestPermission();
  if (r === 'granted') { toast('Notifications enabled'); notify('Welcome', 'Dream Tracker reminders are live 🔥'); }
  else toast('Permission denied');
});

/* ---------- Keyboard shortcuts ---------- */
let gPressed = false, gTimer = null;
document.addEventListener('keydown', e => {
  if (['INPUT','TEXTAREA','SELECT'].includes(e.target.tagName)) return;
  if (e.key === ' ' && document.querySelector('.tab.active').id === 'tab-skill') {
    e.preventDefault();
    timer.running ? pauseTimer() : startTimer();
    return;
  }
  if (e.key.toLowerCase() === 'g') {
    gPressed = true;
    clearTimeout(gTimer);
    gTimer = setTimeout(() => gPressed = false, 800);
    return;
  }
  if (gPressed) {
    const map = { t: 'today', d: 'dream', h: 'habits', s: 'skill', j: 'journal', x: 'detox', r: 'review', a: 'stats', c: 'settings' };
    const tab = map[e.key.toLowerCase()];
    if (tab) { go(tab); gPressed = false; }
  }
});

/* ---------- Util ---------- */
function escapeHtml(s) {
  if (s == null) return '';
  return String(s).replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
}

/* ---------- Motion helpers ---------- */
const prefersReducedMotion = () =>
  window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function popEl(el) {
  if (!el || prefersReducedMotion()) return;
  el.classList.remove('pop');
  // force reflow so the animation restarts
  void el.offsetWidth;
  el.classList.add('pop');
}

function animateCount(el, to, duration = 600) {
  if (!el) return;
  if (prefersReducedMotion()) { el.textContent = String(to); return; }
  const from = parseInt(el.textContent, 10) || 0;
  if (from === to) return;
  const start = performance.now();
  const step = (now) => {
    const t = Math.min(1, (now - start) / duration);
    const eased = 1 - Math.pow(1 - t, 3); // easeOutCubic
    el.textContent = String(Math.round(from + (to - from) * eased));
    if (t < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

function confettiBurst(count = 60) {
  if (prefersReducedMotion()) return;
  const colors = ['#ff6b35', '#ffa149', '#5cd6c0', '#22c55e', '#f59e0b'];
  const frag = document.createDocumentFragment();
  for (let i = 0; i < count; i++) {
    const p = document.createElement('div');
    p.className = 'confetti-piece';
    p.style.left = Math.random() * 100 + 'vw';
    p.style.background = colors[Math.floor(Math.random() * colors.length)];
    p.style.animationDuration = (1.6 + Math.random() * 1.4) + 's';
    p.style.animationDelay = (Math.random() * 0.2) + 's';
    p.style.transform = `rotate(${Math.random() * 360}deg)`;
    p.style.opacity = '0.9';
    frag.appendChild(p);
    // cleanup
    setTimeout(() => p.remove(), 3500);
  }
  document.body.appendChild(frag);
}

/* ---------- Streak milestone celebration ---------- */
const MILESTONES = [
  { days: 7,   label: 'ONE WEEK',     msg: 'Seven days. The pattern is forming.' },
  { days: 30,  label: 'ONE MONTH',    msg: 'A full month. This is who you are now.' },
  { days: 100, label: '100 DAYS',     msg: 'Triple digits. Most people never get here.' },
  { days: 365, label: 'ONE YEAR',     msg: 'A whole year of showing up. Legend.' }
];

function checkStreakMilestone(streak) {
  if (!Array.isArray(state.celebratedMilestones)) state.celebratedMilestones = [];
  const hit = MILESTONES.find(m => m.days === streak);
  if (!hit) return;
  if (state.celebratedMilestones.includes(hit.days)) return;
  state.celebratedMilestones.push(hit.days);
  save();
  // Defer slightly so the streak count animation lands first
  setTimeout(() => showMilestone(hit), 300);
}

function showMilestone(m) {
  const overlay = document.getElementById('milestone-overlay');
  if (!overlay) return;
  document.getElementById('milestone-num').textContent = m.days;
  document.getElementById('milestone-label').textContent = m.label;
  document.getElementById('milestone-msg').textContent = m.msg;
  overlay.hidden = false;
  // force reflow then add active for transition
  void overlay.offsetWidth;
  overlay.classList.add('active');
  // Big confetti + ascending chord
  if (!prefersReducedMotion()) confettiBurst(160);
  // Triumphant chord: C, E, G stacked
  blip(523.25, 0.18, 0.9);
  setTimeout(() => blip(659.25, 0.16, 0.9), 90);
  setTimeout(() => blip(783.99, 0.14, 1.0), 180);
}

function hideMilestone() {
  const overlay = document.getElementById('milestone-overlay');
  if (!overlay) return;
  overlay.classList.remove('active');
  setTimeout(() => { overlay.hidden = true; }, 350);
}

document.getElementById('milestone-close').addEventListener('click', hideMilestone);
document.getElementById('milestone-overlay').addEventListener('click', e => {
  if (e.target.id === 'milestone-overlay') hideMilestone();
});
document.addEventListener('keydown', e => {
  const overlay = document.getElementById('milestone-overlay');
  if (overlay && !overlay.hidden && (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ')) {
    hideMilestone();
  }
});

/* ---------- Full render ---------- */
function renderAll() {
  renderToday();
  renderDream();
  renderHabitsFull();
  renderTodayHabits();
  renderSkillTotals();
  renderJournalList();
  renderDetox();
  renderReviews();
  renderTimer();
  renderMiniTimer();
}

renderAll();

/* ---------- Daily rollover: re-render if date changes while app is open ---------- */
let lastDay = todayKey();
setInterval(() => {
  const k = todayKey();
  if (k !== lastDay) { lastDay = k; renderAll(); }
}, 60000);

/* ---------- Service worker / PWA ---------- */
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  });
}

/* ---------- Install prompt ---------- */
let deferredPrompt = null;
const installBtn = document.getElementById('install-btn');
window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  deferredPrompt = e;
  installBtn.hidden = false;
});
installBtn.addEventListener('click', async () => {
  if (!deferredPrompt) return;
  deferredPrompt.prompt();
  await deferredPrompt.userChoice;
  deferredPrompt = null;
  installBtn.hidden = true;
});
