# 5-Set Forge — Product Requirements Document

## Original Problem Statement
Personal fitness app implementing the old-school 5×5 / 5×10 progression program:
do 5 sets at the same target rep count; level up the base reps after a configurable
number of consecutive "perfect" sessions (all 5 sets ≥ target). Three exercises
(chins / pushups / squats), each with its own base & jump. A 7-day cycle maps days
to an exercise or rest. Chart progress, unlock achievements on level-ups, allow
theme switching between Purple/Gold (Royal Forge) and Teal/Chocolate Brown (Ironwood).

## User Personas
- Solo lifter: trains at home or gym, wants a clean tracker free of fluff,
  cares about progressive overload and personal records.

## Core Requirements (Static)
- Single user, no login (local + server-side persistence in MongoDB).
- Three exercises with independently configurable base, jump, and progression rules.
- Live workout session: 5 sets, +/- rep counter, rest timer (configurable default).
- 7-day cycle planner mapping each day to an exercise or rest day.
- Progression engine that auto-levels the base when streak threshold is hit.
- Achievement system: first_workout, perfect_session, level_up, personal_record,
  streak_milestone (3 / 7 / 14 / 30 / 60 / 100 day workout streaks).
- Charts: per-day total reps (line), latest session per-set breakdown (bar),
  ~4 month calendar heatmap of consistency.
- Theme toggle between Royal Forge and Ironwood (persists in localStorage + DB).
- CSV export of all sessions.

## What's Been Implemented (2026-06-10)
- Backend (`/app/backend/server.py`):
  - GET/PUT `/api/settings` (singleton document)
  - GET/POST/DELETE `/api/sessions`
  - GET `/api/achievements`
  - GET `/api/stats`, GET `/api/export.csv`, POST `/api/reset`
  - Achievement engine inside POST `/api/sessions` (idempotent for streak milestones)
- Frontend:
  - Layout with side-rail (desktop) + bottom nav (mobile), Dashboard, Live Session,
    Progress (line + bar + heatmap), Achievements (shareable cards), Settings.
  - Royal Forge & Ironwood dual-theme via CSS variables + Tailwind classes.
  - Sonner toasts for achievements.
- Testing: 13 backend pytest cases + Playwright e2e — 100% pass.

## Prioritized Backlog
### P1
- Export an actual image card (canvas/html2canvas) for the share button.
- Rest-timer audio cue / vibration.
- Edit any past session (currently delete-only).

### P2
- Multiple workout programs / templates beyond the 5-set program.
- Body weight & body composition logging.
- iOS / Android PWA install prompts and offline cache.

### P3
- Optional auth + multi-user (Emergent Google Auth).
- Apple Health / Google Fit sync.

## Update — Iteration 2 (2026-06-10)
**P1 items shipped:**
- Achievement cards: Download as high-DPI PNG via `html-to-image` (in addition to copy-to-clipboard share).
- Edit past session: pencil icon in Progress table opens a dialog letting you correct date / sets / notes. Backend PUT `/api/sessions/{id}` recomputes total.
- Rest-timer cues: beep (Web Audio) + vibration when rest ends and when a set is completed. New toggles in Settings → "Cues" persisted to backend.

**P2 items shipped:**
- PWA installable: `manifest.json`, SVG icons (any + maskable), service worker (`/sw.js`) with network-first nav / cache-first assets / never caches `/api`. In-app install prompt banner with dismiss-persistence. Works offline once cached.

**Test results:** 20/20 backend pytest cases pass; full Playwright e2e on the four new flows pass.

## Update — Desktop Edition (2026-06-11)
**Scaffolded `/app/desktop/`** — a parallel, fully-offline Electron build of the same app. The cloud version is untouched and continues to work.

- **Architecture**: Pure-frontend React + IndexedDB (via Dexie); no FastAPI, no MongoDB, no servers.
- **Data parity**: `lib/api.js` exposes the same named exports as the cloud version (`fetchSettings`, `createSession`, …) so all UI code is reused unchanged. Routing switched from `BrowserRouter` to `HashRouter` for `file://` compatibility.
- **Seeded** with the user's live data exported from MongoDB (6 sessions, 7 achievements, current settings) into `seed/data.json`. Loaded into IndexedDB on first launch via Electron preload bridge.
- **Electron shell**: `electron/main.js` + `preload.js`, hidden menu bar, custom dark background.
- **electron-builder** configured for Windows NSIS + portable (.exe), Mac (.dmg), Linux (AppImage + .deb).
- **New features unique to desktop**: full **Backup & Restore** (JSON export/import) and **Wipe All Sessions** in Settings; CSV export becomes a direct file download.
- **Verified**: `yarn build` produces a clean 245 kB gzipped bundle, no lint errors, no broken imports.
- **User instructions**: full README at `/app/desktop/README.md` covering install / dev / build / cross-platform / data location / troubleshooting.

**Cost**: $0 forever — fully owned, no hosting.
