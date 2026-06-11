import { useState } from "react";
import { EXERCISES, EXERCISE_LABEL, todayIso } from "../lib/workout";
import { X, Save, History } from "lucide-react";

export default function LogPastWorkoutDialog({ open, onClose, onSave, settings }) {
  const [exercise, setExercise] = useState("chins");
  const [date, setDate] = useState(todayIso());
  const [sets, setSets] = useState([0, 0, 0, 0, 0]);
  const [target, setTarget] = useState(settings?.chins_base ?? 5);
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  if (!open) return null;
  const isRest = exercise === "rest";

  const pickExercise = (ex) => {
    setExercise(ex);
    if (ex !== "rest") {
      const base = settings?.[`${ex}_base`] ?? 0;
      setTarget(base);
      setSets([base, base, base, base, base]);
    } else {
      setSets([0, 0, 0, 0, 0]);
    }
  };

  const setVal = (i, v) => {
    const n = [...sets];
    n[i] = Math.max(0, parseInt(v || "0", 10));
    setSets(n);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSave({
        date,
        exercise,
        sets: isRest ? [] : sets,
        notes,
        ...(isRest ? {} : { target }),
      });
    } finally {
      setSaving(false);
    }
  };

  const total = sets.reduce((a, b) => a + (b || 0), 0);

  return (
    <div
      data-testid="log-past-dialog"
      className="fixed inset-0 z-50 bg-background/70 backdrop-blur-sm grid place-items-center p-4 animate-fade-up"
      onClick={onClose}
    >
      <div
        className="surface w-full max-w-md p-6 relative max-h-[92vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          className="absolute top-3 right-3 text-muted-foreground hover:text-foreground"
          aria-label="Close"
          data-testid="log-past-close-btn"
        >
          <X size={16} />
        </button>
        <div className="flex items-center gap-2 text-[10px] tracking-[0.3em] text-muted-foreground">
          <History size={12} /> LOG PAST WORKOUT
        </div>
        <div className="font-display text-2xl tracking-wide mt-1">Backfill a session</div>
        <p className="text-xs text-muted-foreground mt-1">
          Pick any past (or today&apos;s) date. Level-ups still apply so your tier stays accurate.
        </p>

        <div className="mt-5">
          <div className="text-[10px] tracking-[0.3em] text-muted-foreground mb-2">EXERCISE</div>
          <div className="grid grid-cols-4 gap-2 border border-border">
            {[...EXERCISES, "rest"].map((ex) => (
              <button
                key={ex}
                type="button"
                data-testid={`log-past-ex-${ex}`}
                onClick={() => pickExercise(ex)}
                className={`py-2 text-xs font-display tracking-widest uppercase transition-colors ${
                  exercise === ex
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {EXERCISE_LABEL[ex]}
              </button>
            ))}
          </div>
        </div>

        <label className="block mt-5">
          <div className="text-[10px] tracking-[0.3em] text-muted-foreground">DATE</div>
          <input
            type="date"
            value={date}
            max={todayIso()}
            onChange={(e) => setDate(e.target.value)}
            data-testid="log-past-date"
            className="mt-2 w-full bg-input border border-border px-3 py-2 mono tabular focus:outline-none focus:border-primary"
          />
        </label>

        {!isRest && (
          <>
            <label className="block mt-5">
              <div className="text-[10px] tracking-[0.3em] text-muted-foreground">TARGET (REPS PER SET)</div>
              <input
                type="number"
                min={1}
                value={target}
                onChange={(e) => setTarget(Math.max(1, parseInt(e.target.value || "1", 10)))}
                data-testid="log-past-target"
                className="mt-2 w-full bg-input border border-border px-3 py-2 mono tabular focus:outline-none focus:border-primary"
              />
              <div className="text-xs text-muted-foreground mt-1">
                Aim: <span className="mono">{target}×5</span> — hit all five sets to level up.
              </div>
            </label>

            <div className="mt-5">
              <div className="text-[10px] tracking-[0.3em] text-muted-foreground mb-2">SETS (REPS EACH)</div>
              <div className="grid grid-cols-5 gap-2">
                {[0, 1, 2, 3, 4].map((i) => (
                  <input
                    key={i}
                    type="number"
                    min={0}
                    value={sets[i] ?? 0}
                    onChange={(e) => setVal(i, e.target.value)}
                    data-testid={`log-past-set-${i}`}
                    className="bg-input border border-border px-2 py-2 mono tabular text-center text-lg focus:outline-none focus:border-primary"
                  />
                ))}
              </div>
              <div className="text-xs text-muted-foreground mt-2 mono">Total {total} reps</div>
            </div>
          </>
        )}

        <label className="block mt-5">
          <div className="text-[10px] tracking-[0.3em] text-muted-foreground">NOTES (OPTIONAL)</div>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={2}
            data-testid="log-past-notes"
            className="mt-2 w-full bg-input border border-border px-3 py-2 text-sm focus:outline-none focus:border-primary"
            placeholder="How it felt, anything notable…"
          />
        </label>

        <button
          onClick={handleSave}
          disabled={saving}
          data-testid="log-past-save-btn"
          className="mt-6 w-full bg-primary text-primary-foreground py-3 font-display tracking-widest uppercase hover:bg-primary-hover disabled:opacity-50 glow-primary"
        >
          <Save size={14} className="inline -mt-0.5 mr-2" /> {saving ? "Saving…" : "Save Session"}
        </button>
      </div>
    </div>
  );
}
