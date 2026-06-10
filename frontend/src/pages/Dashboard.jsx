import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { fetchSettings, fetchStats, createSession } from "../lib/api";
import { EXERCISE_LABEL, todayExerciseFrom, cycleDayIndex, baseFor, todayIso } from "../lib/workout";
import { Activity, Flame, Trophy, Calendar, ChevronRight, Dumbbell, History } from "lucide-react";
import LogPastWorkoutDialog from "../components/LogPastWorkoutDialog";
import { notifyAchievements } from "../components/AchievementToast";
import { toast } from "sonner";

const HERO = "https://images.unsplash.com/photo-1547919307-1ecb10702e6f?crop=entropy&cs=srgb&fm=jpg&ixid=M3w3NTY2OTV8MHwxfHNlYXJjaHwyfHxmaXRuZXNzJTIwYXBwJTIwZ3ltJTIwaXJvbiUyMHBsYXRlc3xlbnwwfHx8fDE3ODExMDc4MjR8MA&ixlib=rb-4.1.0&q=85";

const Stat = ({ label, value, hint, accent = false }) => (
  <div className="surface p-5">
    <div className="text-[10px] tracking-[0.3em] text-muted-foreground">{label}</div>
    <div className={`mt-3 font-display tabular text-5xl ${accent ? "text-primary" : "text-foreground"}`}>{value}</div>
    {hint && <div className="text-xs text-muted-foreground mt-2">{hint}</div>}
  </div>
);

export default function Dashboard() {
  const [settings, setSettings] = useState(null);
  const [stats, setStats] = useState(null);
  const [logOpen, setLogOpen] = useState(false);
  const nav = useNavigate();

  const reload = () => Promise.all([fetchSettings(), fetchStats()]).then(([s, st]) => {
    setSettings(s); setStats(st);
  });

  useEffect(() => { reload(); }, []);

  const handleLogPast = async (payload) => {
    try {
      const res = await createSession(payload);
      const count = res?.unlocked?.length || 0;
      if (count <= 1) {
        notifyAchievements(res.unlocked || []);
      } else {
        toast.success(`Logged · ${count} achievements unlocked`);
      }
      setLogOpen(false);
      await reload();
    } catch (e) {
      toast.error("Failed to save session");
    }
  };

  if (!settings || !stats) {
    return <div className="p-8 text-muted-foreground">Loading…</div>;
  }

  const today = todayExerciseFrom(settings);
  const cycleIdx = cycleDayIndex(settings.cycle_start_date);
  const todayTarget = today === "rest" ? null : baseFor(settings, today);
  const dateLabel = new Date().toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
  });

  return (
    <div className="relative">
      {/* Hero band */}
      <div className="relative overflow-hidden border-b border-border">
        <div
          className="absolute inset-0 slow-pan"
          style={{
            backgroundImage: `linear-gradient(180deg, hsl(var(--background)/0.5), hsl(var(--background)/0.95)), url(${HERO})`,
            backgroundSize: "cover",
            backgroundPosition: "center",
            filter: "saturate(0.7)",
          }}
        />
        <div className="relative px-6 lg:px-12 py-12 lg:py-16 max-w-6xl">
          <div className="text-[11px] tracking-[0.4em] text-muted-foreground">{dateLabel.toUpperCase()}</div>
          <h1 className="mt-3 text-5xl sm:text-6xl lg:text-7xl text-foreground">
            DAY <span className="text-primary tabular">{cycleIdx + 1}</span>
            <span className="text-muted-foreground"> / 7</span>
          </h1>
          <div className="mt-4 flex flex-wrap items-end gap-x-6 gap-y-2">
            <div className="font-display text-3xl tracking-wide">
              TODAY:{" "}
              <span className="text-primary">{EXERCISE_LABEL[today]?.toUpperCase() || "REST"}</span>
            </div>
            {todayTarget !== null && (
              <div className="text-muted-foreground text-sm">
                Target <span className="mono text-foreground">{todayTarget} × 5</span>
              </div>
            )}
          </div>
          <div className="mt-8 flex flex-wrap gap-3">
            {today !== "rest" ? (
              <button
                data-testid="start-session-btn"
                onClick={() => nav("/session")}
                className="depress glow-primary inline-flex items-center gap-2 bg-primary text-primary-foreground px-6 py-3 font-display tracking-wider uppercase hover:bg-primary-hover transition-colors"
              >
                <Activity size={18} /> Start Session
              </button>
            ) : (
              <Link
                to="/session"
                data-testid="log-rest-btn"
                className="inline-flex items-center gap-2 surface px-6 py-3 font-display tracking-wider uppercase hover:bg-surface-hover transition-colors"
              >
                <Calendar size={18} /> Log Rest / Active Recovery
              </Link>
            )}
            <Link
              to="/progress"
              data-testid="view-progress-link"
              className="inline-flex items-center gap-2 border border-border px-6 py-3 font-display tracking-wider uppercase hover:bg-surface-hover transition-colors"
            >
              View Progress <ChevronRight size={16} />
            </Link>
            <button
              type="button"
              data-testid="log-past-open-btn"
              onClick={() => setLogOpen(true)}
              className="inline-flex items-center gap-2 border border-border px-6 py-3 font-display tracking-wider uppercase hover:bg-surface-hover transition-colors"
            >
              <History size={16} /> Log Past Workout
            </button>
          </div>
        </div>
      </div>

      {/* Grid */}
      <div className="px-6 lg:px-12 py-10 max-w-6xl space-y-10">
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Stat
            label="WORKOUT STREAK"
            value={stats.workout_streak}
            hint={stats.workout_streak >= 1 ? "consecutive days" : "log a session today"}
            accent
          />
          <Stat label="TOTAL SESSIONS" value={stats.total_sessions} hint="lifetime" />
          {["chins", "pushups", "squats"].map((ex) => (
            <Stat
              key={ex}
              label={`${EXERCISE_LABEL[ex].toUpperCase()} TARGET`}
              value={`${stats.per_exercise[ex].current_target}×5`}
              hint={`PR ${stats.per_exercise[ex].best_total || 0} reps`}
            />
          ))}
        </section>

        <section>
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-2xl tracking-wide">7-Day Cycle</h2>
            <Link to="/settings" className="text-xs text-muted-foreground hover:text-foreground tracking-widest uppercase">
              Configure
            </Link>
          </div>
          <div className="grid grid-cols-7 gap-2">
            {settings.cycle_map.map((ex, i) => {
              const isToday = i === cycleIdx;
              return (
                <div
                  key={i}
                  data-testid={`cycle-day-${i}`}
                  className={`surface p-3 sm:p-4 text-center transition-colors ${
                    isToday ? "border-primary bg-primary/10" : ""
                  }`}
                >
                  <div className="text-[10px] tracking-[0.3em] text-muted-foreground">D{i + 1}</div>
                  <div className={`mt-2 font-display text-sm sm:text-base tracking-wide uppercase ${isToday ? "text-primary" : ""}`}>
                    {EXERCISE_LABEL[ex]}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {["chins", "pushups", "squats"].map((ex) => {
            const stat = stats.per_exercise[ex];
            const pct = settings.required_streak > 0 ? (stat.current_streak / settings.required_streak) * 100 : 0;
            return (
              <div key={ex} className="surface p-5">
                <div className="flex items-center justify-between">
                  <div className="font-display text-xl tracking-wide uppercase">{EXERCISE_LABEL[ex]}</div>
                  <Dumbbell size={16} className="text-muted-foreground" />
                </div>
                <div className="mt-4 flex items-end gap-3">
                  <div className="mono text-4xl tabular">{stat.current_target}×5</div>
                  <div className="text-xs text-muted-foreground pb-1.5">current target</div>
                </div>
                <div className="mt-5 space-y-2">
                  <div className="flex justify-between text-xs text-muted-foreground">
                    <span>To next level</span>
                    <span className="mono">{stat.current_streak} / {settings.required_streak}</span>
                  </div>
                  <div className="h-1.5 bg-muted overflow-hidden">
                    <div
                      className="h-full bg-primary transition-all duration-500"
                      style={{ width: `${Math.min(100, pct)}%` }}
                    />
                  </div>
                </div>
                <div className="mt-4 flex items-center gap-2 text-xs text-muted-foreground">
                  <Trophy size={12} /> Best total: <span className="mono text-foreground">{stat.best_total}</span>
                </div>
              </div>
            );
          })}
        </section>
      </div>
      <LogPastWorkoutDialog
        open={logOpen}
        onClose={() => setLogOpen(false)}
        onSave={handleLogPast}
        settings={settings}
      />
    </div>
  );
}
