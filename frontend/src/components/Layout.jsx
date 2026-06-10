import { useState } from "react";
import { NavLink, Outlet } from "react-router-dom";
import {
  Dumbbell,
  LayoutDashboard,
  Activity,
  Trophy,
  Settings as SettingsIcon,
  LineChart,
  Menu,
  X,
} from "lucide-react";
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

const drawerLinkClass = ({ isActive }) =>
  `flex items-center gap-3 px-5 py-4 border-l-2 transition-colors ${
    isActive
      ? "border-primary bg-surface text-foreground"
      : "border-transparent text-muted-foreground hover:text-foreground hover:bg-surface-hover"
  }`;

export default function Layout() {
  const [menuOpen, setMenuOpen] = useState(false);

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
        <header className="lg:hidden sticky top-0 z-30 flex items-center justify-between px-4 py-3 border-b border-border bg-surface/80 backdrop-blur-xl">
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            aria-label="Open menu"
            data-testid="mobile-menu-btn"
            className="w-9 h-9 grid place-items-center border border-border bg-surface hover:bg-surface-hover transition-colors"
          >
            <Menu size={18} />
          </button>
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 grid place-items-center bg-primary text-primary-foreground">
              <Dumbbell size={16} strokeWidth={2.5} />
            </div>
            <span className="font-display text-xl">5-Set Forge</span>
          </div>
          <ThemeToggle compact />
        </header>

        <div className="flex-1 overflow-x-hidden pb-8">
          <Outlet />
        </div>
      </main>

      {/* Mobile drawer */}
      {menuOpen && (
        <div
          data-testid="mobile-drawer-overlay"
          className="lg:hidden fixed inset-0 z-40 bg-background/70 backdrop-blur-sm"
          onClick={() => setMenuOpen(false)}
        />
      )}
      <aside
        data-testid="mobile-drawer"
        className={`lg:hidden fixed top-0 left-0 bottom-0 z-50 w-72 border-r border-border bg-surface flex flex-col transition-transform duration-200 ${
          menuOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="px-5 py-5 border-b border-border flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 grid place-items-center bg-primary text-primary-foreground">
              <Dumbbell size={18} strokeWidth={2.5} />
            </div>
            <div>
              <div className="font-display text-xl leading-none">5-Set Forge</div>
              <div className="text-[10px] tracking-[0.3em] text-muted-foreground mt-1">MENU</div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMenuOpen(false)}
            aria-label="Close menu"
            data-testid="mobile-drawer-close-btn"
            className="w-8 h-8 grid place-items-center text-muted-foreground hover:text-foreground"
          >
            <X size={18} />
          </button>
        </div>
        <nav className="flex-1 py-2 overflow-y-auto">
          {NAV.map(({ to, label, icon: Icon, end, testid }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={drawerLinkClass}
              data-testid={`${testid}-drawer`}
              onClick={() => setMenuOpen(false)}
            >
              <Icon size={18} />
              <span className="font-display text-lg tracking-wide">{label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="p-4 border-t border-border">
          <ThemeToggle />
        </div>
      </aside>
    </div>
  );
}
