import { createContext, useContext, useEffect, useState, useCallback } from "react";
import { fetchSettings, updateSettings } from "./api";

const ThemeContext = createContext({ theme: "royal_forge", setTheme: () => {} });

const STORAGE_KEY = "forge.theme";
const VALID = ["royal_forge", "ironwood"];

function applyThemeClass(theme) {
  const root = document.documentElement;
  root.classList.remove("theme-royal_forge", "theme-ironwood");
  root.classList.add(`theme-${theme}`);
}

export function ThemeProvider({ children }) {
  const [theme, setThemeState] = useState(() => {
    const stored = typeof window !== "undefined" ? localStorage.getItem(STORAGE_KEY) : null;
    return VALID.includes(stored) ? stored : "royal_forge";
  });

  useEffect(() => {
    applyThemeClass(theme);
    localStorage.setItem(STORAGE_KEY, theme);
  }, [theme]);

  // Pull theme from backend settings once on mount
  useEffect(() => {
    fetchSettings()
      .then((s) => {
        if (s?.theme && VALID.includes(s.theme)) setThemeState(s.theme);
      })
      .catch(() => {});
  }, []);

  const setTheme = useCallback((next) => {
    if (!VALID.includes(next)) return;
    setThemeState(next);
    updateSettings({ theme: next }).catch(() => {});
  }, []);

  const toggle = useCallback(() => {
    setTheme(theme === "royal_forge" ? "ironwood" : "royal_forge");
  }, [theme, setTheme]);

  return (
    <ThemeContext.Provider value={{ theme, setTheme, toggle }}>{children}</ThemeContext.Provider>
  );
}

export const useTheme = () => useContext(ThemeContext);
