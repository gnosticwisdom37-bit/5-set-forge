// IndexedDB-backed implementation of the same shape as the web app's lib/api.js.
// Drop-in replacement: every consumer keeps using these named exports.
import { db } from "./db";
import { v4 as uuidv4 } from "uuid";

// ---------- Default settings (used if no seed is present) -------------------
const DEFAULT_SETTINGS = {
  id: "singleton",
  chins_base: 5,
  pushups_base: 10,
  squats_base: 20,
  chins_jump: 1,
  pushups_jump: 2,
  squats_jump: 2,
  required_streak: 1,
  default_rest: 90,
  cycle_start_date: new Date().toISOString().slice(0, 10),
  cycle_map: ["chins", "pushups", "squats", "chins", "pushups", "squats", "rest"],
  theme: "royal_forge",
  sound_enabled: true,
  vibration_enabled: true,
  chins_streak: 0,
  pushups_streak: 0,
  squats_streak: 0,
};

const EXERCISES = ["chins", "pushups", "squats"];

// ---------- One-time seeding from bundled JSON ------------------------------
let _bootPromise = null;
export function ensureReady() {
  if (!_bootPromise) _bootPromise = boot();
  return _bootPromise;
}

async function boot() {
  const seeded = await db.meta.get("seeded");
  if (seeded?.value) return;

  // Try the bundled seed exposed by Electron preload.
  let seed = null;
  try {
    if (typeof window !== "undefined" && window.forge?.getSeed) {
      seed = await window.forge.getSeed();
    }
  } catch (_e) {
    seed = null;
  }

  if (seed && seed.settings) {
    const s = { ...DEFAULT_SETTINGS, ...seed.settings, id: "singleton" };
    await db.settings.put(s);
    if (Array.isArray(seed.sessions)) await db.sessions.bulkPut(seed.sessions);
    if (Array.isArray(seed.achievements)) await db.achievements.bulkPut(seed.achievements);
  } else {
    await db.settings.put({ ...DEFAULT_SETTINGS });
  }
  await db.meta.put({ key: "seeded", value: true, at: new Date().toISOString() });
}

// ---------- Helpers ---------------------------------------------------------
async function getSettings() {
  await ensureReady();
  const s = await db.settings.get("singleton");
  return s || { ...DEFAULT_SETTINGS };
}

const baseFor = (s, ex) => s[`${ex}_base`] ?? 0;
const jumpFor = (s, ex) => s[`${ex}_jump`] ?? 0;
const streakFor = (s, ex) => s[`${ex}_streak`] ?? 0;

const isPerfect = (sets, target) =>
  Array.isArray(sets) && sets.length === 5 && sets.every((s) => s >= target) && target > 0;

async function computeWorkoutStreak() {
  const all = await db.sessions.where("exercise").notEqual("rest").toArray();
  const dates = new Set(all.map((s) => s.date));
  if (!dates.size) return 0;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const iso = (d) => d.toISOString().slice(0, 10);
  let cursor = dates.has(iso(today))
    ? today
    : new Date(today.getTime() - 86400000);
  let streak = 0;
  while (dates.has(iso(cursor))) {
    streak += 1;
    cursor = new Date(cursor.getTime() - 86400000);
  }
  return streak;
}

// ---------- Public API (same shape as the cloud lib/api.js) -----------------
export const API = "indexeddb://forge";

export async function fetchSettings() {
  return getSettings();
}

export async function updateSettings(patch) {
  await ensureReady();
  const cur = await getSettings();
  const next = { ...cur, ...patch, id: "singleton" };
  await db.settings.put(next);
  return next;
}

export async function fetchSessions(exercise) {
  await ensureReady();
  let q = db.sessions.orderBy("date").reverse();
  const list = await q.toArray();
  return exercise ? list.filter((s) => s.exercise === exercise) : list;
}

export async function createSession(payload) {
  await ensureReady();
  const settings = await getSettings();
  const exercise = payload.exercise;
  const isExercise = EXERCISES.includes(exercise);
  const target =
    payload.target !== undefined && payload.target !== null && isExercise
      ? payload.target
      : isExercise
      ? baseFor(settings, exercise)
      : 0;
  const sets = isExercise ? payload.sets || [] : [];
  const total = sets.reduce((a, b) => a + (b || 0), 0);

  const session = {
    id: uuidv4(),
    date: payload.date,
    exercise,
    sets,
    total,
    target,
    notes: payload.notes || "",
    created_at: new Date().toISOString(),
  };
  await db.sessions.put(session);

  const unlocked = [];
  const allCount = await db.sessions.count();

  if (allCount === 1 && exercise !== "rest") {
    const ach = {
      id: uuidv4(),
      type: "first_workout",
      exercise,
      title: "First Strike",
      description: "The forge is lit. You logged your very first session.",
      value: total,
      unlocked_at: new Date().toISOString(),
    };
    await db.achievements.put(ach);
    unlocked.push(ach);
  }

  if (isExercise) {
    // Personal Record
    const prevBest = await db.sessions
      .where("exercise")
      .equals(exercise)
      .filter((s) => s.id !== session.id)
      .toArray()
      .then((rows) => rows.reduce((m, s) => Math.max(m, s.total || 0), 0));
    if (total > prevBest && total > 0) {
      const ach = {
        id: uuidv4(),
        type: "personal_record",
        exercise,
        title: `New PR — ${cap(exercise)}`,
        description: `You smashed your previous best of ${prevBest} reps with ${total} total reps.`,
        value: total,
        unlocked_at: new Date().toISOString(),
      };
      await db.achievements.put(ach);
      unlocked.push(ach);
    }

    if (isPerfect(sets, target)) {
      const newStreak = streakFor(settings, exercise) + 1;
      settings[`${exercise}_streak`] = newStreak;
      const ach = {
        id: uuidv4(),
        type: "perfect_session",
        exercise,
        title: `Perfect ${target}×5 — ${cap(exercise)}`,
        description: `Five clean sets at ${target} reps. Iron discipline.`,
        value: target,
        unlocked_at: new Date().toISOString(),
      };
      await db.achievements.put(ach);
      unlocked.push(ach);

      if (newStreak >= (settings.required_streak ?? 1)) {
        const newTarget = target + jumpFor(settings, exercise);
        settings[`${exercise}_base`] = newTarget;
        settings[`${exercise}_streak`] = 0;
        const lvl = {
          id: uuidv4(),
          type: "level_up",
          exercise,
          title: `Level Up — ${cap(exercise)} → ${newTarget}×5`,
          description: `Target raised from ${target} to ${newTarget} reps per set. Welcome to the new tier.`,
          value: newTarget,
          unlocked_at: new Date().toISOString(),
        };
        await db.achievements.put(lvl);
        unlocked.push(lvl);
      }
      await db.settings.put(settings);
    } else if (streakFor(settings, exercise) > 0) {
      settings[`${exercise}_streak`] = 0;
      await db.settings.put(settings);
    }
  }

  // Streak milestones
  if (exercise !== "rest") {
    const streak = await computeWorkoutStreak();
    for (const milestone of [3, 7, 14, 30, 60, 100]) {
      if (streak === milestone) {
        const exists = await db.achievements
          .where("type")
          .equals("streak_milestone")
          .filter((a) => a.value === milestone)
          .first();
        if (!exists) {
          const ach = {
            id: uuidv4(),
            type: "streak_milestone",
            exercise: null,
            title: `${milestone}-Day Streak`,
            description: `${milestone} consecutive workout days. Consistency is the iron.`,
            value: milestone,
            unlocked_at: new Date().toISOString(),
          };
          await db.achievements.put(ach);
          unlocked.push(ach);
        }
        break;
      }
    }
  }

  return { session, unlocked };
}

export async function updateSession(id, patch) {
  await ensureReady();
  const cur = await db.sessions.get(id);
  if (!cur) throw new Error("Session not found");
  const next = { ...cur };
  if (patch.date !== undefined) next.date = patch.date;
  if (patch.notes !== undefined) next.notes = patch.notes;
  if (patch.sets !== undefined) {
    next.sets = patch.sets;
    next.total = patch.sets.reduce((a, b) => a + (b || 0), 0);
  }
  await db.sessions.put(next);
  return next;
}

export async function deleteSession(id) {
  await ensureReady();
  await db.sessions.delete(id);
  return { deleted: id };
}

export async function fetchAchievements() {
  await ensureReady();
  return db.achievements.orderBy("unlocked_at").reverse().toArray();
}

export async function fetchStats() {
  await ensureReady();
  const settings = await getSettings();
  const per_exercise = {};
  for (const ex of EXERCISES) {
    const rows = await db.sessions.where("exercise").equals(ex).toArray();
    rows.sort((a, b) => a.date.localeCompare(b.date));
    const totals = rows.map((d) => d.total || 0);
    per_exercise[ex] = {
      sessions_count: rows.length,
      best_total: totals.length ? Math.max(...totals) : 0,
      last_session: rows.length ? rows[rows.length - 1] : null,
      current_target: baseFor(settings, ex),
      current_streak: streakFor(settings, ex),
    };
  }
  const workout_streak = await computeWorkoutStreak();
  const total_sessions = await db.sessions.where("exercise").notEqual("rest").count();
  return { per_exercise, workout_streak, total_sessions };
}

// ---------- CSV export (download a local file, no server) -------------------
function buildCsv(rows) {
  const header = ["date", "exercise", "target", "set1", "set2", "set3", "set4", "set5", "total", "notes"];
  const lines = [header.join(",")];
  for (const d of rows) {
    const sets = [...(d.sets || []), "", "", "", "", ""].slice(0, 5);
    const cells = [
      d.date || "",
      d.exercise || "",
      d.target ?? "",
      sets[0],
      sets[1],
      sets[2],
      sets[3],
      sets[4],
      d.total ?? "",
      JSON.stringify(d.notes || ""),
    ];
    lines.push(cells.join(","));
  }
  return lines.join("\n");
}

// exposed by web app as a URL; here we return a sentinel that the Progress page calls a fn for.
export function exportCsvUrl() {
  return "#export-csv";
}

export async function downloadCsv() {
  await ensureReady();
  const rows = await db.sessions.orderBy("date").toArray();
  const csv = buildCsv(rows);
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `5-set-forge-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

// ---------- Backup / Restore (full JSON dump) -------------------------------
export async function exportBackup() {
  await ensureReady();
  const data = {
    version: 1,
    exported_at: new Date().toISOString(),
    settings: await getSettings(),
    sessions: await db.sessions.toArray(),
    achievements: await db.achievements.toArray(),
  };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `5-set-forge-backup-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export async function importBackup(file) {
  const txt = await file.text();
  const data = JSON.parse(txt);
  if (!data || !data.settings) throw new Error("Invalid backup file");
  await db.transaction("rw", db.settings, db.sessions, db.achievements, async () => {
    await db.settings.clear();
    await db.sessions.clear();
    await db.achievements.clear();
    await db.settings.put({ ...DEFAULT_SETTINGS, ...data.settings, id: "singleton" });
    if (Array.isArray(data.sessions)) await db.sessions.bulkPut(data.sessions);
    if (Array.isArray(data.achievements)) await db.achievements.bulkPut(data.achievements);
  });
  return true;
}

export async function resetAll() {
  await db.transaction("rw", db.sessions, db.achievements, async () => {
    await db.sessions.clear();
    await db.achievements.clear();
  });
}

function cap(s) {
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
}

// Default export kept for compatibility (some callers imported the axios default).
export default { fetchSettings, updateSettings, fetchSessions, createSession, updateSession, deleteSession, fetchAchievements, fetchStats };
