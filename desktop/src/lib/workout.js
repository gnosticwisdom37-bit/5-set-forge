// Pure helpers for the 5-Set Forge program.

export const EXERCISES = ["chins", "pushups", "squats"];
export const EXERCISE_LABEL = {
  chins: "Chins",
  pushups: "Pushups",
  squats: "Squats",
  rest: "Rest",
};

export const exerciseAccent = (ex) => ({
  chins: "var(--primary)",
  pushups: "var(--chart-2)",
  squats: "var(--chart-3)",
  rest: "var(--muted-foreground)",
}[ex] || "var(--primary)");

export function cycleDayIndex(cycleStartIso) {
  if (!cycleStartIso) return 0;
  const start = new Date(cycleStartIso + "T00:00:00Z");
  const today = new Date();
  const utcToday = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  const diff = Math.floor((utcToday - start.getTime()) / 86400000);
  return ((diff % 7) + 7) % 7;
}

export function todayExerciseFrom(settings) {
  if (!settings?.cycle_map) return "rest";
  return settings.cycle_map[cycleDayIndex(settings.cycle_start_date)] || "rest";
}

export function todayIso() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export const baseFor = (settings, ex) => settings?.[`${ex}_base`] ?? 0;
export const jumpFor = (settings, ex) => settings?.[`${ex}_jump`] ?? 0;
export const streakFor = (settings, ex) => settings?.[`${ex}_streak`] ?? 0;

export const isPerfect = (sets, target) =>
  Array.isArray(sets) && sets.length === 5 && sets.every((s) => s >= target) && target > 0;
