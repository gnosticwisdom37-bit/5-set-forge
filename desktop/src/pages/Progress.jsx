import { useEffect, useMemo, useState } from "react";
import { fetchSessions, fetchSettings, deleteSession, updateSession, downloadCsv } from "../lib/api";
import { EXERCISE_LABEL, EXERCISES } from "../lib/workout";
import {
  LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
  BarChart, Bar, Cell,
} from "recharts";
import { Download, Trash2, Pencil, Plus } from "lucide-react";
import { toast } from "sonner";
import EditSessionDialog from "../components/EditSessionDialog";
import LogPastWorkoutDialog from "../components/LogPastWorkoutDialog";
import { createSession } from "../lib/api";
import { notifyAchievements } from "../components/AchievementToast";

const COLORS = {
  chins: "hsl(var(--chart-1))",
  pushups: "hsl(var(--chart-2))",
  squats: "hsl(var(--chart-3))",
};

function HeatMap({ sessions }) {
  // Last 17 weeks (~4 months) × 7 days
  const weeks = 17;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const start = new Date(today);
  start.setDate(start.getDate() - (weeks * 7 - 1));
  // align to Monday-week
  const dayMap = {};
  sessions.forEach((s) => {
    if (s.exercise === "rest") return;
    dayMap[s.date] = (dayMap[s.date] || 0) + (s.total || 0);
  });
  const max = Math.max(1, ...Object.values(dayMap));
  const cells = [];
  for (let i = 0; i < weeks * 7; i++) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    const iso = d.toISOString().slice(0, 10);
    const v = dayMap[iso] || 0;
    cells.push({ iso, v });
  }
  // group into columns of 7 (by week)
  const cols = [];
  for (let c = 0; c < weeks; c++) cols.push(cells.slice(c * 7, c * 7 + 7));

  return (
    <div className="overflow-x-auto -mx-2 px-2" data-testid="heatmap">
      <div className="flex gap-1 min-w-[640px]">
        {cols.map((col, ci) => (
          <div key={ci} className="flex flex-col gap-1">
            {col.map(({ iso, v }) => {
              const intensity = v === 0 ? 0 : 0.15 + (v / max) * 0.85;
              return (
                <div
                  key={iso}
                  data-testid={`heat-${iso}`}
                  title={`${iso}: ${v} reps`}
                  className="w-3.5 h-3.5"
                  style={{
                    backgroundColor: v === 0 ? "hsl(var(--surface))" : `hsl(var(--primary) / ${intensity})`,
                    border: "1px solid hsl(var(--border))",
                  }}
                />
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

export default function Progress() {
  const [sessions, setSessions] = useState([]);
  const [settings, setSettings] = useState(null);
  const [filter, setFilter] = useState("all");
  const [editing, setEditing] = useState(null);
  const [logOpen, setLogOpen] = useState(false);

  const load = () => Promise.all([fetchSessions(), fetchSettings()]).then(([s, st]) => { setSessions(s); setSettings(st); });
  useEffect(() => { load(); }, []);

  const visible = filter === "all" ? sessions : sessions.filter((s) => s.exercise === filter);

  const lineData = useMemo(() => {
    const byDate = {};
    sessions.filter((s) => s.exercise !== "rest").forEach((s) => {
      const key = s.date;
      if (!byDate[key]) byDate[key] = { date: key };
      byDate[key][s.exercise] = (byDate[key][s.exercise] || 0) + s.total;
    });
    return Object.values(byDate).sort((a, b) => a.date.localeCompare(b.date));
  }, [sessions]);

  const lastSession = useMemo(() => {
    if (filter === "all") return sessions.find((s) => s.exercise !== "rest");
    return sessions.find((s) => s.exercise === filter);
  }, [sessions, filter]);

  const setBreakdown = useMemo(() => {
    if (!lastSession || !lastSession.sets) return [];
    return lastSession.sets.map((v, i) => ({ name: `S${i + 1}`, reps: v, target: lastSession.target }));
  }, [lastSession]);

  const handleDelete = async (id) => {
    if (!confirm("Delete this session?")) return;
    await deleteSession(id);
    await load();
    toast.success("Session removed");
  };

  const handleEditSave = async (patch) => {
    if (!editing) return;
    await updateSession(editing.id, patch);
    setEditing(null);
    await load();
    toast.success("Session updated");
  };

  const handleLogPast = async (payload) => {
    try {
      const res = await createSession(payload);
      const count = res?.unlocked?.length || 0;
      if (count <= 1) notifyAchievements(res.unlocked || []);
      else toast.success(`Logged · ${count} achievements unlocked`);
      setLogOpen(false);
      await load();
    } catch (e) {
      toast.error("Failed to save");
    }
  };

  return (
    <div className="px-6 lg:px-12 py-8 max-w-6xl space-y-10" data-testid="progress-page">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <h1 className="font-display text-4xl tracking-wide">Progress</h1>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setLogOpen(true)}
            data-testid="log-past-open-progress-btn"
            className="inline-flex items-center gap-2 bg-primary text-primary-foreground px-4 py-2 text-xs font-display tracking-widest uppercase hover:bg-primary-hover"
          >
            <Plus size={14} /> Log Past
          </button>
          <a
            href="#"
            onClick={(e) => { e.preventDefault(); downloadCsv(); }}
            data-testid="export-csv-link"
            className="inline-flex items-center gap-2 surface px-4 py-2 text-xs font-display tracking-widest uppercase hover:bg-surface-hover cursor-pointer"
          >
            <Download size={14} /> Export CSV
          </a>
        </div>
      </div>

      {/* Filter */}
      <div className="flex gap-2 flex-wrap" data-testid="exercise-filter">
        {["all", ...EXERCISES].map((ex) => (
          <button
            key={ex}
            onClick={() => setFilter(ex)}
            data-testid={`filter-${ex}`}
            className={`px-4 py-2 text-xs font-display tracking-widest uppercase border transition-colors ${
              filter === ex ? "bg-primary text-primary-foreground border-primary" : "border-border text-muted-foreground hover:text-foreground"
            }`}
          >
            {ex === "all" ? "All" : EXERCISE_LABEL[ex]}
          </button>
        ))}
      </div>

      {/* Line chart */}
      <section className="surface p-5">
        <div className="text-[10px] tracking-[0.3em] text-muted-foreground mb-4">TOTAL REPS PER DAY</div>
        <div className="h-72" data-testid="line-chart">
          <ResponsiveContainer>
            <LineChart data={lineData}>
              <CartesianGrid stroke="hsl(var(--border))" strokeDasharray="2 4" vertical={false} />
              <XAxis dataKey="date" stroke="hsl(var(--muted-foreground))" tick={{ fontSize: 11 }} />
              <YAxis stroke="hsl(var(--muted-foreground))" tick={{ fontSize: 11 }} />
              <Tooltip
                contentStyle={{
                  background: "hsl(var(--surface))",
                  border: "1px solid hsl(var(--border))",
                  fontSize: 12,
                }}
                labelStyle={{ color: "hsl(var(--foreground))" }}
              />
              {(filter === "all" ? EXERCISES : [filter]).map((ex) => (
                <Line
                  key={ex}
                  type="monotone"
                  dataKey={ex}
                  stroke={COLORS[ex]}
                  strokeWidth={2}
                  dot={{ r: 3, fill: COLORS[ex] }}
                  activeDot={{ r: 5 }}
                  connectNulls
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Per-set + heatmap */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="surface p-5">
          <div className="text-[10px] tracking-[0.3em] text-muted-foreground mb-1">LATEST SESSION BREAKDOWN</div>
          {lastSession ? (
            <>
              <div className="font-display text-xl tracking-wide mb-3">
                {EXERCISE_LABEL[lastSession.exercise]} · {lastSession.date} · {lastSession.target}×5
              </div>
              <div className="h-52" data-testid="set-bar-chart">
                <ResponsiveContainer>
                  <BarChart data={setBreakdown}>
                    <CartesianGrid stroke="hsl(var(--border))" strokeDasharray="2 4" vertical={false} />
                    <XAxis dataKey="name" stroke="hsl(var(--muted-foreground))" tick={{ fontSize: 11 }} />
                    <YAxis stroke="hsl(var(--muted-foreground))" tick={{ fontSize: 11 }} />
                    <Tooltip
                      contentStyle={{
                        background: "hsl(var(--surface))",
                        border: "1px solid hsl(var(--border))",
                        fontSize: 12,
                      }}
                    />
                    <Bar dataKey="reps" radius={[2, 2, 0, 0]}>
                      {setBreakdown.map((d, i) => (
                        <Cell
                          key={i}
                          fill={d.reps >= d.target ? "hsl(var(--primary))" : "hsl(var(--muted-foreground))"}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </>
          ) : (
            <div className="text-muted-foreground text-sm py-12 text-center">No sessions logged yet.</div>
          )}
        </div>

        <div className="surface p-5">
          <div className="text-[10px] tracking-[0.3em] text-muted-foreground mb-4">CONSISTENCY HEATMAP (17 weeks)</div>
          <HeatMap sessions={sessions} />
          <div className="mt-4 flex items-center gap-2 text-[10px] text-muted-foreground tracking-widest">
            <span>LESS</span>
            {[0.15, 0.35, 0.55, 0.75, 0.95].map((o, i) => (
              <span key={i} className="w-3.5 h-3.5 inline-block border border-border" style={{ background: `hsl(var(--primary) / ${o})` }} />
            ))}
            <span>MORE</span>
          </div>
        </div>
      </section>

      {/* Recent sessions */}
      <section>
        <h2 className="font-display text-2xl tracking-wide mb-3">Recent Sessions</h2>
        <div className="surface overflow-x-auto" data-testid="sessions-table">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-[10px] tracking-[0.3em] text-muted-foreground">
                <th className="text-left p-3">DATE</th>
                <th className="text-left p-3">EXERCISE</th>
                <th className="text-left p-3 hidden sm:table-cell">SETS</th>
                <th className="text-right p-3">TOTAL</th>
                <th className="text-right p-3 hidden sm:table-cell">TARGET</th>
                <th className="text-right p-3"></th>
              </tr>
            </thead>
            <tbody>
              {visible.length === 0 && (
                <tr><td colSpan={6} className="p-6 text-center text-muted-foreground">No sessions yet.</td></tr>
              )}
              {visible.map((s) => (
                <tr key={s.id} className="border-t border-border" data-testid={`row-${s.id}`}>
                  <td className="p-3 mono tabular">{s.date}</td>
                  <td className="p-3 font-display tracking-wide uppercase">{EXERCISE_LABEL[s.exercise]}</td>
                  <td className="p-3 mono tabular hidden sm:table-cell">{(s.sets || []).join(", ") || "—"}</td>
                  <td className="p-3 mono tabular text-right">{s.total || 0}</td>
                  <td className="p-3 mono tabular text-right hidden sm:table-cell">{s.target ? `${s.target}×5` : "—"}</td>
                  <td className="p-3 text-right">
                    <div className="inline-flex items-center gap-3">
                      <button
                        onClick={() => setEditing(s)}
                        data-testid={`edit-${s.id}`}
                        className="text-muted-foreground hover:text-primary"
                        title="Edit session"
                      >
                        <Pencil size={14} />
                      </button>
                      <button
                        onClick={() => handleDelete(s.id)}
                        data-testid={`delete-${s.id}`}
                        className="text-muted-foreground hover:text-destructive"
                        title="Delete session"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <EditSessionDialog key={editing?.id || "none"} session={editing} onClose={() => setEditing(null)} onSave={handleEditSave} />
      <LogPastWorkoutDialog open={logOpen} onClose={() => setLogOpen(false)} onSave={handleLogPast} settings={settings} />
    </div>
  );
}
