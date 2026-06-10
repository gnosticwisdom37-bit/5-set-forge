import { useState } from "react";
import { EXERCISE_LABEL } from "../lib/workout";
import { X, Save } from "lucide-react";

export default function EditSessionDialog({ session, onClose, onSave }) {
  const [sets, setSets] = useState(() => [...(session?.sets || [])]);
  const [date, setDate] = useState(() => session?.date || "");
  const [notes, setNotes] = useState(() => session?.notes || "");
  const [saving, setSaving] = useState(false);

  if (!session) return null;
  const isRest = session.exercise === "rest";

  const setVal = (i, v) => {
    const n = [...sets];
    n[i] = Math.max(0, parseInt(v || "0", 10));
    setSets(n);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSave({ date, sets: isRest ? [] : sets, notes });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      data-testid="edit-session-dialog"
      className="fixed inset-0 z-50 bg-background/70 backdrop-blur-sm grid place-items-center p-4 animate-fade-up"
      onClick={onClose}
    >
      <div
        className="surface w-full max-w-md p-6 relative"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          className="absolute top-3 right-3 text-muted-foreground hover:text-foreground"
          aria-label="Close"
          data-testid="edit-close-btn"
        >
          <X size={16} />
        </button>
        <div className="text-[10px] tracking-[0.3em] text-muted-foreground">EDIT SESSION</div>
        <div className="font-display text-2xl tracking-wide mt-1">
          {EXERCISE_LABEL[session.exercise]} · 5×{session.target}
        </div>

        <label className="block mt-5">
          <div className="text-[10px] tracking-[0.3em] text-muted-foreground">DATE</div>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            data-testid="edit-date-input"
            className="mt-2 w-full bg-input border border-border px-3 py-2 mono tabular focus:outline-none focus:border-primary"
          />
        </label>

        {!isRest && (
          <div className="mt-5">
            <div className="text-[10px] tracking-[0.3em] text-muted-foreground mb-2">SETS</div>
            <div className="grid grid-cols-5 gap-2">
              {[0, 1, 2, 3, 4].map((i) => (
                <input
                  key={i}
                  type="number"
                  min={0}
                  value={sets[i] ?? 0}
                  onChange={(e) => setVal(i, e.target.value)}
                  data-testid={`edit-set-${i}`}
                  className="bg-input border border-border px-2 py-2 mono tabular text-center focus:outline-none focus:border-primary"
                />
              ))}
            </div>
            <div className="text-xs text-muted-foreground mt-2 mono">
              Total {sets.reduce((a, b) => a + (b || 0), 0)} reps
            </div>
          </div>
        )}

        <label className="block mt-5">
          <div className="text-[10px] tracking-[0.3em] text-muted-foreground">NOTES</div>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={2}
            data-testid="edit-notes-input"
            className="mt-2 w-full bg-input border border-border px-3 py-2 text-sm focus:outline-none focus:border-primary"
          />
        </label>

        <button
          onClick={handleSave}
          disabled={saving}
          data-testid="edit-save-btn"
          className="mt-6 w-full bg-primary text-primary-foreground py-3 font-display tracking-widest uppercase hover:bg-primary-hover disabled:opacity-50 glow-primary"
        >
          <Save size={14} className="inline -mt-0.5 mr-2" /> {saving ? "Saving…" : "Save Changes"}
        </button>
      </div>
    </div>
  );
}
