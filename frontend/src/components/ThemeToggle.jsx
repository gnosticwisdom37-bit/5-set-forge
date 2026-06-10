import { useTheme } from "../lib/theme";
import { Flame, Trees } from "lucide-react";

export default function ThemeToggle({ compact = false }) {
  const { theme, setTheme } = useTheme();
  const isRoyal = theme === "royal_forge";

  if (compact) {
    return (
      <button
        data-testid="theme-toggle"
        onClick={() => setTheme(isRoyal ? "ironwood" : "royal_forge")}
        className="w-9 h-9 grid place-items-center border border-border bg-surface hover:bg-surface-hover transition-colors"
        aria-label="Toggle theme"
        title={isRoyal ? "Switch to Ironwood" : "Switch to Royal Forge"}
      >
        {isRoyal ? <Trees size={16} /> : <Flame size={16} />}
      </button>
    );
  }

  return (
    <div className="space-y-2">
      <div className="text-[10px] tracking-[0.3em] text-muted-foreground">THEME</div>
      <div className="grid grid-cols-2 border border-border" data-testid="theme-toggle-group">
        <button
          data-testid="theme-royal-forge"
          onClick={() => setTheme("royal_forge")}
          className={`flex items-center justify-center gap-2 py-2.5 text-xs font-display tracking-wider uppercase transition-colors ${
            isRoyal ? "bg-primary text-primary-foreground" : "bg-transparent text-muted-foreground hover:text-foreground"
          }`}
        >
          <Flame size={14} /> Royal
        </button>
        <button
          data-testid="theme-ironwood"
          onClick={() => setTheme("ironwood")}
          className={`flex items-center justify-center gap-2 py-2.5 text-xs font-display tracking-wider uppercase transition-colors ${
            !isRoyal ? "bg-primary text-primary-foreground" : "bg-transparent text-muted-foreground hover:text-foreground"
          }`}
        >
          <Trees size={14} /> Ironwood
        </button>
      </div>
    </div>
  );
}
