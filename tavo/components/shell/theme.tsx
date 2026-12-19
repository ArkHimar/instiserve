"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

export type Theme = "light" | "dark" | "system";

type ThemeContextValue = {
  theme: Theme;
  resolved: "light" | "dark";
  setTheme: (theme: Theme) => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

function readStoredTheme(): Theme {
  if (typeof document === "undefined") return "system";
  const fromDom = document.documentElement.dataset.theme;
  if (fromDom === "light" || fromDom === "dark" || fromDom === "system") {
    return fromDom;
  }
  try {
    const fromLs = localStorage.getItem("tavo-theme");
    if (fromLs === "light" || fromLs === "dark" || fromLs === "system") {
      return fromLs;
    }
  } catch {
    /* storage unavailable */
  }
  return "system";
}

function systemPrefersDark(): boolean {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-color-scheme: dark)").matches
  );
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<Theme>("system");
  const [resolved, setResolved] = useState<"light" | "dark">("light");

  const apply = useCallback((next: Theme) => {
    const effective =
      next === "system" ? (systemPrefersDark() ? "dark" : "light") : next;
    document.documentElement.classList.toggle("dark", effective === "dark");
    document.documentElement.dataset.theme = next;
    // Persist to a cookie so server-rendered HTML matches (no flash) …
    document.cookie = `tavo_theme=${next}; path=/; max-age=31536000; samesite=lax`;
    // … and to localStorage so it survives clears of server state.
    try {
      localStorage.setItem("tavo-theme", next);
    } catch {
      /* storage unavailable */
    }
    setResolved(effective as "light" | "dark");
    setThemeState(next);
  }, []);

  // Sync with the pre-paint script's decision, follow system changes.
  useEffect(() => {
    // Deferred callback: reads persisted external state into React safely.
    const id = window.setTimeout(() => apply(readStoredTheme()), 0);
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => {
      if (readStoredTheme() === "system") apply("system");
    };
    mq.addEventListener("change", onChange);
    return () => {
      window.clearTimeout(id);
      mq.removeEventListener("change", onChange);
    };
  }, [apply]);

  const value = useMemo(
    () => ({ theme, resolved, setTheme: apply }),
    [theme, resolved, apply],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used inside ThemeProvider");
  return ctx;
}
