"use client";

import { createContext, useCallback, useContext, useEffect, useSyncExternalStore } from "react";
import { useSession } from "next-auth/react";

type Theme = "dark" | "light";
type ThemeContextValue = { theme: Theme; setTheme: (theme: Theme) => void };

const ThemeContext = createContext<ThemeContextValue | null>(null);
const themeChangeEvent = "urus-theme-change";
const inMemoryThemes = new Map<string, Theme>();

function readTheme(userId?: string): Theme {
  if (!userId) return "dark";
  const inMemoryTheme = inMemoryThemes.get(userId);
  if (inMemoryTheme) return inMemoryTheme;
  try {
    return window.localStorage.getItem(`urus-theme:${userId}`) === "light" ? "light" : "dark";
  } catch {
    return "dark";
  }
}

function subscribe(listener: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key?.startsWith("urus-theme:") || event.key === null) {
      inMemoryThemes.clear();
      listener();
    }
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(themeChangeEvent, listener);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(themeChangeEvent, listener);
  };
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const { data: session } = useSession();
  const userId = session?.user?.id;
  const getSnapshot = useCallback(() => readTheme(userId), [userId]);
  const theme = useSyncExternalStore<Theme>(subscribe, getSnapshot, () => "dark");

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  const setTheme = (nextTheme: Theme) => {
    if (!userId) return;
    document.documentElement.dataset.theme = nextTheme;
    inMemoryThemes.set(userId, nextTheme);
    try {
      window.localStorage.setItem(`urus-theme:${userId}`, nextTheme);
    } catch {
      // The selected theme still works for this session.
    }
    window.dispatchEvent(new Event(themeChangeEvent));
  };

  return <ThemeContext.Provider value={{ theme, setTheme }}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error("useTheme deve ser usado dentro de ThemeProvider");
  return context;
}
