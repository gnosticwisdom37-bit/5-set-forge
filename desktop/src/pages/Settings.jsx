import { useEffect, useRef, useState } from "react";
import { fetchSettings, updateSettings, exportBackup, importBackup, resetAll } from "../lib/api";
import { EXERCISES, EXERCISE_LABEL } from "../lib/workout";
import { toast } from "sonner";
import ThemeToggle from "../components/ThemeToggle";
import { Save, Volume2, Vibrate, Download, Upload, AlertTriangle, RefreshCw } from "lucide-react";

const SLOT_OPTIONS = [
  { value: "chins", label: "Chins" },
  { value: "pushups", label: "Pushups" },
  { value: "squats", label: "Squats" },
  { value: "rest", label: "Rest" },
];

const NumField = ({ label, value, onChange, hint, testid, min = 0, max = 999 }) => (
  <label className="block">
    <div className="text-[10px] tracking-[0.3em] text-muted-foreground">{label}</div>
    <input
      type="number"
      data-testid={testid}
      value={value}
      min={min}
      max={max}
      onChange={(e) => onChange(parseInt(e.target.value || "0", 10))}
      className="mt-2 w-full bg-input border border-border px-3 py-2.5 mono tabular text-lg focus:outline-none focus:border-primary"
    />
    {hint && <div className="text-xs text-muted-foreground mt-1">{hint}</div>}
  </label>
);

export default function Settings() {
  const [s, setS] = useState(null);
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef(null);

  useEffect(() => { fetchSettings().then(setS); }, []);
  if (!s) return <div className="p-8 text-muted-foreground">Loading…</div>;

  const patch = (obj) => setS({ ...s, ...obj });
  const setCycleSlot = (idx, val) => {
    const cm = [...s.cycle_map];
    cm[idx] = val;
    patch({ cycle_map: cm });
  };

  const save = async () => {
    setSaving(true);
    try {
      const updated = await updateSettings({
        chins_base: s.chins_base,
        pushups_base: s.pushups_base,
        squats_base: s.squats_base,
        chins_jump: s.chins_jump,
        pushups_jump: s.pushups_jump,
        squats_jump: s.squats_jump,
        required_streak: s.required_streak,
        default_rest: s.default_rest,
        cycle_start_date: s.cycle_start_date,
        cycle_map: s.cycle_map,
        sound_enabled: s.sound_enabled,
        vibration_enabled: s.vibration_enabled,
      });
      setS(updated);
      toast.success("Settings saved");
    } catch {
      toast.error("Failed to save");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="px-6 lg:px-12 py-8 max-w-4xl space-y-10" data-testid="settings-page">
      <h1 className="font-display text-4xl tracking-wide">Settings</h1>

      <section className="surface p-6">
        <h2 className="font-display text-xl tracking-wide mb-1">Appearance</h2>
        <p className="text-xs text-muted-foreground mb-4">Two crafted dark themes. Switch any time.</p>
        <ThemeToggle />
      </section>

      <section className="surface p-6">
        <h2 className="font-display text-xl tracking-wide mb-1">Cues</h2>
        <p className="text-xs text-muted-foreground mb-4">Audio and haptics during a live session.</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            data-testid="toggle-sound"
            onClick={() => patch({ sound_enabled: !s.sound_enabled })}
            className={`flex items-center justify-between p-4 border transition-colors ${
              s.sound_enabled
                ? "bg-primary/10 border-primary text-foreground"
                : "bg-surface border-border text-muted-foreground hover:text-foreground"
            }`}
          >
            <div className="flex items-center gap-3">
              <Volume2 size={18} />
              <div className="text-left">
                <div className="font-display tracking-wide uppercase text-sm">Sound</div>
                <div className="text-[11px] text-muted-foreground">Beep when rest ends</div>
              </div>
            </div>
            <span className="mono text-xs">{s.sound_enabled ? "ON" : "OFF"}</span>
          </button>
          <button
            type="button"
            data-testid="toggle-vibration"
            onClick={() => patch({ vibration_enabled: !s.vibration_enabled })}
            className={`flex items-center justify-between p-4 border transition-colors ${
              s.vibration_enabled
                ? "bg-primary/10 border-primary text-foreground"
                : "bg-surface border-border text-muted-foreground hover:text-foreground"
            }`}
          >
            <div className="flex items-center gap-3">
              <Vibrate size={18} />
              <div className="text-left">
                <div className="font-display tracking-wide uppercase text-sm">Vibration</div>
                <div className="text-[11px] text-muted-foreground">Buzz on rest end (mobile)</div>
              </div>
            </div>
            <span className="mono text-xs">{s.vibration_enabled ? "ON" : "OFF"}</span>
          </button>
        </div>
      </section>

      <section className="surface p-6 space-y-5">
        <div>
          <h2 className="font-display text-xl tracking-wide">Targets</h2>
          <p className="text-xs text-muted-foreground">Starting reps for the first set. Adjusts automatically as you level up.</p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
          <NumField label="CHINS BASE" testid="input-chins-base" value={s.chins_base} onChange={(v) => patch({ chins_base: v })} hint="first-set target" />
          <NumField label="PUSHUPS BASE" testid="input-pushups-base" value={s.pushups_base} onChange={(v) => patch({ pushups_base: v })} hint="first-set target" />
          <NumField label="SQUATS BASE" testid="input-squats-base" value={s.squats_base} onChange={(v) => patch({ squats_base: v })} hint="first-set target" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
          <NumField label="CHINS JUMP" testid="input-chins-jump" value={s.chins_jump} onChange={(v) => patch({ chins_jump: v })} hint="+reps per level-up" />
          <NumField label="PUSHUPS JUMP" testid="input-pushups-jump" value={s.pushups_jump} onChange={(v) => patch({ pushups_jump: v })} hint="+reps per level-up" />
          <NumField label="SQUATS JUMP" testid="input-squats-jump" value={s.squats_jump} onChange={(v) => patch({ squats_jump: v })} hint="+reps per level-up" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <NumField label="REQUIRED PERFECT SESSIONS" testid="input-required-streak" value={s.required_streak} onChange={(v) => patch({ required_streak: v })} hint="before target increases" min={1} />
          <NumField label="DEFAULT REST (SECONDS)" testid="input-default-rest" value={s.default_rest} onChange={(v) => patch({ default_rest: v })} hint="between sets" min={10} />
        </div>
      </section>

      <section className="surface p-6 space-y-5">
        <div>
          <h2 className="font-display text-xl tracking-wide">7-Day Cycle</h2>
          <p className="text-xs text-muted-foreground">Map each day of the rotation to an exercise or rest.</p>
        </div>
        <label className="block">
          <div className="text-[10px] tracking-[0.3em] text-muted-foreground">CYCLE START DATE</div>
          <input
            type="date"
            data-testid="input-cycle-start"
            value={s.cycle_start_date}
            onChange={(e) => patch({ cycle_start_date: e.target.value })}
            className="mt-2 bg-input border border-border px-3 py-2.5 mono tabular focus:outline-none focus:border-primary"
          />
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-7 gap-3">
          {s.cycle_map.map((slot, i) => (
            <div key={i} className="surface p-3 bg-background/40">
              <div className="text-[10px] tracking-[0.3em] text-muted-foreground">D{i + 1}</div>
              <select
                data-testid={`cycle-slot-${i}`}
                value={slot}
                onChange={(e) => setCycleSlot(i, e.target.value)}
                className="mt-2 w-full bg-input border border-border px-2 py-2 text-sm focus:outline-none focus:border-primary"
              >
                {SLOT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
            </div>
          ))}
        </div>
      </section>

      <section className="surface p-6">
        <div className="flex items-start justify-between gap-3 mb-4">
          <div>
            <h2 className="font-display text-xl tracking-wide">Updates</h2>
            <p className="text-xs text-muted-foreground">Auto-checks on launch. You can also check manually.</p>
          </div>
          <RefreshCw size={18} className="text-muted-foreground mt-1 shrink-0" />
        </div>
        <button
          type="button"
          data-testid="check-updates-btn"
          onClick={async () => {
            if (!window.forge?.checkForUpdates) {
              toast.info("Auto-update is only available in the packaged desktop app");
              return;
            }
            const r = await window.forge.checkForUpdates();
            if (r?.state === "dev") toast.info(r.message);
            else if (r?.state === "ok") toast.success(`Checked. Latest known: v${r.version || "current"}`);
            else if (r?.state === "error") toast.error(r.message || "Update check failed");
          }}
          className="surface inline-flex items-center gap-2 px-4 py-2.5 text-xs font-display tracking-widest uppercase hover:bg-surface-hover"
        >
          <RefreshCw size={14} /> Check for Updates
        </button>
      </section>

      <section className="surface p-6">
        <div className="flex items-start justify-between gap-3 mb-4">
          <div>
            <h2 className="font-display text-xl tracking-wide">Backup &amp; Restore</h2>
            <p className="text-xs text-muted-foreground">Save or load your entire forge — settings, sessions, achievements.</p>
          </div>
          <AlertTriangle size={18} className="text-muted-foreground mt-1 shrink-0" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <button
            type="button"
            onClick={async () => { await exportBackup(); toast.success("Backup saved"); }}
            data-testid="export-backup-btn"
            className="surface flex items-center justify-center gap-2 py-3 text-xs font-display tracking-widest uppercase hover:bg-surface-hover"
          >
            <Download size={14} /> Export Backup
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            data-testid="import-backup-btn"
            className="surface flex items-center justify-center gap-2 py-3 text-xs font-display tracking-widest uppercase hover:bg-surface-hover"
          >
            <Upload size={14} /> Restore Backup
          </button>
          <button
            type="button"
            onClick={async () => {
              if (!window.confirm("Erase ALL sessions and achievements? Settings are kept.")) return;
              await resetAll();
              toast.success("Data wiped");
            }}
            data-testid="reset-all-btn"
            className="border border-destructive text-destructive flex items-center justify-center gap-2 py-3 text-xs font-display tracking-widest uppercase hover:bg-destructive/10"
          >
            <AlertTriangle size={14} /> Wipe All Sessions
          </button>
        </div>
        <input
          ref={fileInputRef}
          type="file"
          accept="application/json"
          className="hidden"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            try {
              await importBackup(f);
              toast.success("Backup restored — reloading…");
              setTimeout(() => window.location.reload(), 600);
            } catch (err) {
              toast.error("Invalid backup file");
            } finally {
              e.target.value = "";
            }
          }}
        />
      </section>

      <div className="sticky bottom-0 lg:bottom-4 z-10">
        <button
          onClick={save}
          disabled={saving}
          data-testid="save-settings-btn"
          className="w-full bg-primary text-primary-foreground py-4 font-display tracking-widest uppercase hover:bg-primary-hover disabled:opacity-50 glow-primary"
        >
          <Save size={16} className="inline -mt-0.5 mr-2" /> {saving ? "Saving…" : "Save Settings"}
        </button>
      </div>
    </div>
  );
}
