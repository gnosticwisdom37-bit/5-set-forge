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
