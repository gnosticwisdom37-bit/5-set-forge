import { NavLink, Outlet } from "react-router-dom";
import { Dumbbell, LayoutDashboard, Activity, Trophy, Settings as SettingsIcon, LineChart } from "lucide-react";
import ThemeToggle from "./ThemeToggle";

const NAV = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true, testid: "nav-dashboard" },
  { to: "/session", label: "Session", icon: Activity, testid: "nav-session" },
  { to: "/progress", label: "Progress", icon: LineChart, testid: "nav-progress" },
  { to: "/achievements", label: "Achievements", icon: Trophy, testid: "nav-achievements" },
  { to: "/settings", label: "Settings", icon: SettingsIcon, testid: "nav-settings" },
];

const linkClass = ({ isActive }) =>
  `group flex items-center gap-3 px-4 py-3 border-l-2 transition-colors ${
    isActive
      ? "border-primary bg-surface text-foreground"
      : "border-transparent text-muted-foreground hover:text-foreground hover:bg-surface-hover"
  }`;

const mobileLinkClass = ({ isActive }) =>
  `flex-1 flex flex-col items-center justify-center gap-1 py-3 text-[10px] uppercase tracking-widest border-t-2 transition-colors ${
    isActive ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"
  }`;

export default function Layout() {
  return (
    <div className="min-h-screen flex bg-background text-foreground">
      {/* Desktop side rail */}
      <aside
        data-testid="side-rail"
        className="hidden lg:flex w-64 flex-col border-r border-border bg-surface/40 backdrop-blur-xl"
      >
        <div className="px-6 py-8 border-b border-border">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 grid place-items-center bg-primary text-primary-foreground">
              <Dumbbell size={20} strokeWidth={2.5} />
            </div>
            <div>
              <div className="font-display text-2xl leading-none">5-Set Forge</div>
              <div className="text-[10px] tracking-[0.3em] text-muted-foreground mt-1">FIVE SETS. ONE TARGET.</div>
            </div>
          </div>
        </div>
        <nav className="flex-1 py-4">
          {NAV.map(({ to, label, icon: Icon, end, testid }) => (
            <NavLink key={to} to={to} end={end} className={linkClass} data-testid={testid}>
              <Icon size={18} />
              <span className="font-display text-lg tracking-wide">{label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="p-4 border-t border-border">
          <ThemeToggle />
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 flex flex-col min-w-0">
        {/* Mobile top bar */}
        <header className="lg:hidden sticky top-0 z-30 flex items-center justify-between px-4 py-3 border-b border-border bg-surface/70 backdrop-blur-xl">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 grid place-items-center bg-primary text-primary-foreground">
              <Dumbbell size={16} strokeWidth={2.5} />
            </div>
            <span className="font-display text-xl">5-Set Forge</span>
          </div>
          <ThemeToggle compact />
        </header>

        <div className="flex-1 overflow-x-hidden pb-24 lg:pb-12">
          <Outlet />
        </div>

        {/* Mobile bottom nav */}
        <nav
          data-testid="bottom-nav"
          className="lg:hidden fixed bottom-0 inset-x-0 z-30 flex bg-surface/90 backdrop-blur-xl border-t border-border"
        >
          {NAV.map(({ to, label, icon: Icon, end, testid }) => (
            <NavLink key={to} to={to} end={end} className={mobileLinkClass} data-testid={`${testid}-mobile`}>
              <Icon size={18} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
      </main>
    </div>
  );
}
