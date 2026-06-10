import { useEffect, useRef, useState } from "react";
import { fetchAchievements } from "../lib/api";
import { Trophy, Sparkles, Award, Flame, Zap, Share2, Download } from "lucide-react";
import { EXERCISE_LABEL } from "../lib/workout";
import { toast } from "sonner";
import { toPng } from "html-to-image";

const TYPE_META = {
  level_up:        { Icon: Sparkles, label: "LEVEL UP" },
  personal_record: { Icon: Award,    label: "PERSONAL RECORD" },
  streak_milestone:{ Icon: Flame,    label: "STREAK" },
  perfect_session: { Icon: Zap,      label: "PERFECT SET" },
  first_workout:   { Icon: Trophy,   label: "FIRST STRIKE" },
};

function ShareCard({ ach }) {
  const cardRef = useRef(null);
  const Meta = TYPE_META[ach.type] || { Icon: Trophy, label: "ACHIEVEMENT" };
  const Icon = Meta.Icon;

  const handleCopy = async () => {
    const text = `🔥 5-Set Forge — ${ach.title}\n${ach.description}\n#5SetForge`;
    try {
      await navigator.clipboard.writeText(text);
      toast.success("Achievement copied to clipboard");
    } catch {
      toast.error("Copy failed");
    }
  };

  const handleDownload = async () => {
    if (!cardRef.current) return;
    try {
      const dataUrl = await toPng(cardRef.current, {
        pixelRatio: 3,
        cacheBust: true,
        skipFonts: true,
        backgroundColor: getComputedStyle(document.documentElement).getPropertyValue("--background")
          ? `hsl(${getComputedStyle(document.documentElement).getPropertyValue("--background")})`
          : undefined,
      });
      const link = document.createElement("a");
      const safeTitle = ach.title.replace(/[^a-z0-9]+/gi, "-").toLowerCase();
      link.download = `5-set-forge-${safeTitle}.png`;
      link.href = dataUrl;
      link.click();
      toast.success("Card downloaded");
    } catch (e) {
      toast.error("Download failed");
    }
  };

  return (
    <div
      ref={cardRef}
      data-testid={`achievement-${ach.id}`}
      className="surface p-5 relative overflow-hidden group transition-transform hover:-translate-y-0.5"
      style={{
        background:
          "linear-gradient(135deg, hsl(var(--surface)) 0%, hsl(var(--surface-hover)) 100%)",
      }}
    >
      <div
        className="absolute inset-0 pointer-events-none opacity-30"
        style={{
          background:
            "radial-gradient(circle at 80% 0%, hsl(var(--primary)/0.35) 0%, transparent 55%)",
        }}
      />
      <div className="relative">
        <div className="flex items-center justify-between">
          <div className="text-[10px] tracking-[0.3em] text-muted-foreground">{Meta.label}</div>
          <div className="flex items-center gap-3">
            <button
              onClick={handleDownload}
              data-testid={`download-${ach.id}`}
              className="text-muted-foreground hover:text-foreground"
              title="Download PNG"
            >
              <Download size={14} />
            </button>
            <button
              onClick={handleCopy}
              data-testid={`share-${ach.id}`}
              className="text-muted-foreground hover:text-foreground"
              title="Copy text"
            >
              <Share2 size={14} />
            </button>
          </div>
        </div>
        <div className="mt-3 flex items-start gap-3">
          <div className="w-12 h-12 grid place-items-center bg-primary text-primary-foreground glow-primary">
            <Icon size={22} />
          </div>
          <div className="flex-1">
            <div className="font-display text-xl tracking-wide leading-tight">{ach.title}</div>
            <div className="text-xs text-muted-foreground mt-1">{ach.description}</div>
          </div>
        </div>
        <div className="mt-4 flex items-end justify-between">
          {ach.exercise && (
            <div className="text-[10px] tracking-[0.3em] text-muted-foreground">
              {EXERCISE_LABEL[ach.exercise]?.toUpperCase()}
            </div>
          )}
          <div className="mono tabular text-xs text-muted-foreground">
            {new Date(ach.unlocked_at).toLocaleDateString()}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function Achievements() {
  const [items, setItems] = useState([]);

  useEffect(() => {
    fetchAchievements().then(setItems);
  }, []);

  // group by type
  const groups = items.reduce((acc, a) => {
    (acc[a.type] = acc[a.type] || []).push(a);
    return acc;
  }, {});

  return (
    <div className="px-6 lg:px-12 py-8 max-w-6xl space-y-10" data-testid="achievements-page">
      <div>
        <h1 className="font-display text-4xl tracking-wide">Achievements</h1>
        <p className="text-muted-foreground text-sm mt-1">
          Earned through five-set discipline. Tap the share icon to copy a brag card.
        </p>
      </div>

      {items.length === 0 ? (
        <div className="surface p-10 text-center">
          <Trophy size={36} className="mx-auto text-muted-foreground" />
          <div className="mt-4 font-display text-xl tracking-wide">No achievements yet</div>
          <div className="text-sm text-muted-foreground mt-1">
            Log your first session to light the forge.
          </div>
        </div>
      ) : (
        Object.entries(TYPE_META).map(([key, meta]) =>
          groups[key]?.length ? (
            <section key={key}>
              <div className="text-[10px] tracking-[0.3em] text-muted-foreground mb-3 flex items-center gap-2">
                <meta.Icon size={12} /> {meta.label} · {groups[key].length}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {groups[key].map((a) => <ShareCard key={a.id} ach={a} />)}
              </div>
            </section>
          ) : null
        )
      )}
    </div>
  );
}
