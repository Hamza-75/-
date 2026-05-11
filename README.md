# 🔥 Dream Tracker

A powerful, offline-first web app to stop being lazy and chase your dream — one day at a time.

**Live demo:** enable GitHub Pages on this repo (Settings → Pages → main branch → /root), then open the URL.

---

## Why this exists

Laziness isn't a character flaw. It's usually:
- **Unclear goals** — your brain won't commit to something vague.
- **Dopamine overload** — short videos & scrolling hijack focus.
- **No structure** — the day has no shape, so nothing happens.
- **Fear of failure** — so you never start.

This app fights all four — with **daily systems**, not willpower.

---

## Features

| Feature | What it does |
|---|---|
| 🎯 **Today's ONE thing** | The single most important action of the day. Check it off. |
| 🔥 **Streak chain** | Current + longest streak, 30-day success rate. No zero days. |
| 🗓️ **365-day heatmap** | GitHub-style activity grid. See your year at a glance. |
| 🧱 **Habits** | Unlimited daily habits with icons & targets. 30-day history grid. |
| 🧠 **Skill timer** | Pomodoro-style deep work timer (15/25/45/60/90 min presets). Auto-logs minutes. |
| ☀️ **Morning + 🌙 Evening journal** | Prime the day, close the day. Mood tracking. |
| 🧘 **Dopamine detox** | Day counter + trigger app list + reset button. |
| 📅 **Weekly review** | Sunday template: shipped, avoided, next ONE, what to remove. |
| 📊 **Stats + charts** | Skill-practice bar chart & mood-trend line chart. |
| 🌙 **Dark + light theme** | Auto-saved. |
| ⌨️ **Keyboard shortcuts** | `g` then a letter jumps between tabs. `Space` starts timer. |
| 💾 **Export / import JSON** | Full backup of all your data. |
| 📱 **Installable PWA** | Add to home screen. Works offline. |
| 🔔 **Notifications** | When a skill session finishes. |
| 🔒 **100% local** | Your data never leaves your browser. |

---

## Zero setup. Run it.

### Option 1 — just open it
Open `index.html` in any modern browser. That's it.

### Option 2 — host on GitHub Pages (recommended, unlocks PWA install)
1. Push this repo to GitHub.
2. In repo **Settings → Pages**, set source to `main` branch, `/ (root)`.
3. Wait ~1 minute, then open the Pages URL.
4. In Chrome/Edge/Brave/Safari on your phone, **Add to Home Screen** — you now have a full-screen, offline app.

### Option 3 — local dev server (for service-worker testing)
```bash
# Python 3
python -m http.server 8000
# then visit http://localhost:8000
```

---

## Files

```
index.html          UI markup & tab structure
styles.css          Full dark+light theme & responsive layout
app.js              All logic (state, streaks, timers, charts, PWA)
manifest.webmanifest PWA manifest
sw.js               Service worker (offline + cache)
```

No framework. No build step. No dependencies. ~25 KB total.

---

## Keyboard shortcuts

| Keys | Action |
|---|---|
| `G` then `T` | Today |
| `G` then `D` | Dream |
| `G` then `H` | Habits |
| `G` then `S` | Skill |
| `G` then `J` | Journal |
| `G` then `X` | Detox |
| `G` then `R` | Review |
| `G` then `A` | Stats |
| `G` then `C` | Settings |
| `Space` (on Skill tab) | Start / pause timer |

---

## Privacy

All data lives in `localStorage` on **your** device only. Nothing is sent anywhere. Export regularly if you care about backups.

---

## The 5 Rules

1. **Discipline beats motivation.**
2. **Small beats perfect.**
3. **Identity beats goals.**
4. **Environment beats willpower.**
5. **Boring beats exciting.**

No zero days. Ever. 🔥
