import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { fetchSettings, createSession } from "../lib/api";
import {
  EXERCISE_LABEL,
  EXERCISES,
  todayExerciseFrom,
  baseFor,
  todayIso,
  isPerfect,
} from "../lib/workout";
import { Minus, Plus, ChevronRight, Pause, Play, X, Check } from "lucide-react";
import { toast } from "sonner";
import { notifyAchievements } from "../components/AchievementToast";
import { playRestEnd, playSetComplete, primeAudio } from "../lib/feedback";

const formatTime = (s) => {
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, "0")}`;
};

export default function LiveSession() {
  const [settings, setSettings] = useState(null);
  const [exercise, setExercise] = useState(null); // chins/pushups/squats/rest
  const [setIdx, setSetIdx] = useState(0); // 0..4
  const [reps, setReps] = useState(0);
  const [setsLog, setSetsLog] = useState([]); // completed sets
  const [restLeft, setRestLeft] = useState(0);
  const [resting, setResting] = useState(false);
  const [restPaused, setRestPaused] = useState(false);
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const intervalRef = useRef(null);
  const nav = useNavigate();

  // Load settings + decide today's exercise
  useEffect(() => {
    fetchSettings().then((s) => {
      setSettings(s);
      const today = todayExerciseFrom(s);
      setExercise(today);
      const t = today === "rest" ? 0 : baseFor(s, today);
      setReps(t);
    });
  }, []);

  // Rest countdown
  useEffect(() => {
    if (resting && !restPaused) {
      intervalRef.current = setInterval(() => {
        setRestLeft((r) => {
          if (r <= 1) {
            clearInterval(intervalRef.current);
            setResting(false);
            playRestEnd({
              sound: settings?.sound_enabled !== false,
              vibrate: settings?.vibration_enabled !== false,
            });
            return 0;
          }
          return r - 1;
        });
      }, 1000);
    }
    return () => clearInterval(intervalRef.current);
  }, [resting, restPaused, settings]);

  if (!settings || exercise === null) {
    return <div className="p-8 text-muted-foreground">Loading…</div>;
  }

  const isRest = exercise === "rest";
  const target = isRest ? 0 : baseFor(settings, exercise);

  const switchExercise = (next) => {
    setExercise(next);
    setSetsLog([]);
    setSetIdx(0);
    setResting(false);
    clearInterval(intervalRef.current);
    setReps(next === "rest" ? 0 : baseFor(settings, next));
  };

  const completeSet = () => {
    primeAudio();
    playSetComplete({
      sound: settings?.sound_enabled !== false,
      vibrate: settings?.vibration_enabled !== false,
    });
    const newLog = [...setsLog, reps];
    setSetsLog(newLog);
    if (newLog.length >= 5) {
      // session complete — show finish UI
      return;
    }
    setSetIdx(setIdx + 1);
    setResting(true);
    setRestLeft(settings.default_rest);
    setRestPaused(false);
  };

  const skipRest = () => {
    setResting(false);
    clearInterval(intervalRef.current);
  };

  const undoLastSet = () => {
    if (setsLog.length === 0) return;
    const updated = setsLog.slice(0, -1);
    setSetsLog(updated);
    setSetIdx(updated.length);
    setResting(false);
    clearInterval(intervalRef.current);
  };

  const sessionComplete = !isRest && setsLog.length === 5;
  const total = setsLog.reduce((a, b) => a + b, 0);
  const perfect = isPerfect(setsLog, target);

  const handleSave = async () => {
    setSaving(true);
    try {
      const payload = {
        date: todayIso(),
        exercise,
        sets: isRest ? [] : setsLog,
        notes,
      };
      const res = await createSession(payload);
      if (res?.unlocked?.length) notifyAchievements(res.unlocked);
      toast.success(isRest ? "Recovery logged" : "Session locked in", {
        className: "surface !bg-surface !text-foreground !border-border",
      });
      nav("/progress");
    } catch (e) {
      toast.error("Failed to save");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="px-4 lg:px-12 py-8 max-w-3xl mx-auto" data-testid="live-session-page">
      {/* Exercise switcher */}
      <div className="flex items-center justify-between mb-8">
        <h1 className="font-display text-3xl tracking-wide">Live Session</h1>
        <button
          onClick={() => nav("/")}
          className="text-xs tracking-widest text-muted-foreground hover:text-foreground uppercase"
          data-testid="cancel-session-btn"
        >
          <X size={14} className="inline -mt-0.5 mr-1" /> Quit
        </button>
      </div>
      <div className="grid grid-cols-4 gap-2 mb-8 border border-border" data-testid="exercise-switcher">
        {[...EXERCISES, "rest"].map((ex) => (
          <button
            key={ex}
            data-testid={`exercise-tab-${ex}`}
            onClick={() => switchExercise(ex)}
            className={`py-3 text-xs font-display tracking-widest uppercase transition-colors ${
              ex === exercise ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {EXERCISE_LABEL[ex]}
          </button>
        ))}
      </div>

      {isRest ? (
        <div className="surface p-8 animate-fade-up">
          <div className="text-[11px] tracking-[0.4em] text-muted-foreground">RECOVERY DAY</div>
          <h2 className="font-display text-4xl mt-2">Rest. The iron remembers.</h2>
          <p className="text-muted-foreground mt-3 text-sm">
            Log a quick note about how your body feels — sleep, soreness, mobility work, anything.
          </p>
          <textarea
            data-testid="rest-notes-input"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={4}
            className="mt-4 w-full bg-input border border-border p-3 text-sm focus:outline-none focus:border-primary"
            placeholder="Active recovery: 10m walk, foam roll lats…"
          />
          <button
            onClick={handleSave}
            disabled={saving}
            data-testid="save-rest-btn"
            className="mt-5 w-full bg-primary text-primary-foreground py-3 font-display tracking-widest uppercase hover:bg-primary-hover transition-colors disabled:opacity-50"
          >
            {saving ? "Saving…" : "Log Recovery"}
          </button>
        </div>
      ) : sessionComplete ? (
        <div className="surface p-8 animate-fade-up" data-testid="session-summary">
          <div className="text-[11px] tracking-[0.4em] text-muted-foreground">SESSION COMPLETE</div>
          <h2 className="font-display text-5xl mt-2">
            {perfect ? <span className="shimmer-text">PERFECT {target}×5</span> : `Locked In`}
          </h2>
          <div className="mt-6 grid grid-cols-5 gap-2">
            {setsLog.map((s, i) => (
              <div key={i} className="surface p-3 text-center">
                <div className="text-[10px] tracking-widest text-muted-foreground">SET {i + 1}</div>
                <div className={`mono tabular text-2xl mt-1 ${s >= target ? "text-primary" : "text-foreground"}`}>{s}</div>
              </div>
            ))}
          </div>
          <div className="mt-6 flex items-baseline gap-3">
            <div className="text-[11px] tracking-[0.4em] text-muted-foreground">TOTAL</div>
            <div className="mono tabular text-4xl">{total}</div>
            <div className="text-muted-foreground text-sm">reps · target {target}×5</div>
          </div>
          <textarea
            data-testid="session-notes-input"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={2}
            placeholder="Notes (optional)…"
            className="mt-5 w-full bg-input border border-border p-3 text-sm focus:outline-none focus:border-primary"
          />
          <div className="mt-5 flex gap-3">
            <button
              onClick={undoLastSet}
              className="surface px-4 py-3 text-xs font-display tracking-widest uppercase hover:bg-surface-hover"
              data-testid="undo-last-set-btn"
            >
              Edit Last Set
            </button>
            <button
              onClick={handleSave}
              disabled={saving}
              data-testid="save-session-btn"
              className="flex-1 bg-primary text-primary-foreground py-3 font-display tracking-widest uppercase hover:bg-primary-hover disabled:opacity-50 glow-primary"
            >
              {saving ? "Saving…" : "Save Session"}
            </button>
          </div>
        </div>
      ) : (
        <div className="animate-fade-up">
          {/* Set tracker */}
          <div className="text-[11px] tracking-[0.4em] text-muted-foreground">
            SET {setIdx + 1} OF 5 — {EXERCISE_LABEL[exercise].toUpperCase()}
          </div>
          <div className="mt-4 surface p-8 flex flex-col items-center" data-testid="rep-counter">
            <div className="text-xs text-muted-foreground tracking-widest">REPS</div>
            <div className={`mono tabular text-[7rem] sm:text-[9rem] leading-none my-2 ${resting ? "opacity-40" : ""}`}>
              {reps}
            </div>
            <div className="text-xs text-muted-foreground">Target this session: {target} × 5 ({target} reps × 5 sets)</div>

            <div className="mt-6 grid grid-cols-3 gap-3 w-full max-w-sm">
              <button
                onClick={() => setReps(Math.max(0, reps - 1))}
                disabled={resting}
                data-testid="rep-minus-btn"
                className="surface depress h-14 grid place-items-center hover:bg-surface-hover disabled:opacity-40"
              >
                <Minus size={22} />
              </button>
              <div className="grid place-items-center font-display tracking-widest text-muted-foreground">REPS</div>
              <button
                onClick={() => setReps(reps + 1)}
                disabled={resting}
                data-testid="rep-plus-btn"
                className="surface depress h-14 grid place-items-center hover:bg-surface-hover disabled:opacity-40"
              >
                <Plus size={22} />
              </button>
            </div>
          </div>

          {/* Action / Rest */}
          {resting ? (
            <div className="mt-6 surface p-6 ring-pulse" data-testid="rest-timer">
              <div className="flex items-center justify-between">
                <div className="text-[11px] tracking-[0.4em] text-muted-foreground">REST</div>
                <button
                  onClick={() => setRestPaused(!restPaused)}
                  className="text-muted-foreground hover:text-foreground"
                  data-testid="rest-pause-btn"
                >
                  {restPaused ? <Play size={16} /> : <Pause size={16} />}
                </button>
              </div>
              <div className="mono tabular text-6xl mt-2 text-center text-primary">{formatTime(restLeft)}</div>
              <button
                onClick={skipRest}
                data-testid="skip-rest-btn"
                className="mt-4 w-full border border-border py-3 text-xs font-display tracking-widest uppercase hover:bg-surface-hover"
              >
                Skip Rest <ChevronRight size={14} className="inline -mt-0.5" />
              </button>
            </div>
          ) : (
            <button
              onClick={completeSet}
              data-testid="complete-set-btn"
              className="mt-6 w-full bg-primary text-primary-foreground py-5 font-display tracking-widest uppercase text-lg hover:bg-primary-hover depress glow-primary"
            >
              <Check size={18} className="inline -mt-0.5 mr-2" /> Complete Set {setIdx + 1}
            </button>
          )}

          {/* Completed sets list */}
          {setsLog.length > 0 && (
            <div className="mt-6">
              <div className="text-[10px] tracking-[0.3em] text-muted-foreground mb-2">COMPLETED</div>
              <div className="grid grid-cols-5 gap-2">
                {[0, 1, 2, 3, 4].map((i) => (
                  <div
                    key={i}
                    data-testid={`completed-set-${i}`}
                    className={`surface p-3 text-center ${
                      setsLog[i] !== undefined ? (setsLog[i] >= target ? "border-primary" : "") : "opacity-40"
                    }`}
                  >
                    <div className="text-[10px] tracking-widest text-muted-foreground">SET {i + 1}</div>
                    <div className="mono tabular text-xl mt-1">{setsLog[i] !== undefined ? setsLog[i] : "—"}</div>
                  </div>
                ))}
              </div>
              {setsLog.length > 0 && (
                <button
                  onClick={undoLastSet}
                  data-testid="undo-set-btn"
                  className="mt-3 text-xs tracking-widest text-muted-foreground hover:text-foreground uppercase"
                >
                  ↶ Undo last set
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
