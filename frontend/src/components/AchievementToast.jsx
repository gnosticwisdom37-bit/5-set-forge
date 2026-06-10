import { toast } from "sonner";
import { Trophy, Sparkles, Flame, Award, Zap } from "lucide-react";

const ICONS = {
  level_up: Sparkles,
  personal_record: Award,
  streak_milestone: Flame,
  perfect_session: Zap,
  first_workout: Trophy,
};

export function notifyAchievements(unlocked) {
  if (!Array.isArray(unlocked)) return;
  unlocked.forEach((a, i) => {
    const Icon = ICONS[a.type] || Trophy;
    setTimeout(() => {
      toast.custom(
        () => (
          <div
            data-testid={`toast-achievement-${a.type}`}
            className="surface px-4 py-3 flex items-start gap-3 min-w-[280px] glow-primary animate-fade-up"
          >
            <div className="w-9 h-9 grid place-items-center bg-primary text-primary-foreground">
              <Icon size={18} />
            </div>
            <div>
              <div className="font-display tracking-wide text-base text-foreground">{a.title}</div>
              <div className="text-xs text-muted-foreground mt-0.5">{a.description}</div>
            </div>
          </div>
        ),
        { duration: 5000 }
      );
    }, i * 350);
  });
}
