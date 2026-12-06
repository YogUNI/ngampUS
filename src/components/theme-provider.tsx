"use client";

import React, { createContext, useContext, useEffect, useCallback, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";

export type Theme = "light" | "dark";

interface ThemeContextType {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export const THEME_STORAGE_KEY = "ngampus-theme";
const THEME_CHANGE_EVENT = "ngampus-theme-change";

function getClientThemeSnapshot(): Theme {
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY);
    if (stored === "light" || stored === "dark") {
      return stored;
    }
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  } catch {
    return "light";
  }
}

function subscribeTheme(callback: () => void) {
  const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
  window.addEventListener("storage", callback);
  window.addEventListener(THEME_CHANGE_EVENT, callback);
  mediaQuery.addEventListener("change", callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(THEME_CHANGE_EVENT, callback);
    mediaQuery.removeEventListener("change", callback);
  };
}

function applyThemeToDom(t: Theme, path?: string) {
  if (typeof window === "undefined") return;
  const currentPath = path !== undefined ? path : window.location.pathname;
  const isDashboard = Boolean(
    currentPath &&
      (currentPath.startsWith("/admin") ||
        currentPath.startsWith("/dashboard") ||
        currentPath.startsWith("/kegiatan") ||
        currentPath.startsWith("/jadwal") ||
        currentPath.startsWith("/modul") ||
        currentPath.startsWith("/organisasi") ||
        currentPath.startsWith("/rekap") ||
        currentPath.startsWith("/semester") ||
        currentPath.startsWith("/settings"))
  );

  const root = document.documentElement;
  if (!isDashboard) {
    root.classList.remove("dark");
    root.setAttribute("data-theme", "light");
    return;
  }

  if (t === "dark") {
    root.classList.add("dark");
    root.setAttribute("data-theme", "dark");
  } else {
    root.classList.remove("dark");
    root.setAttribute("data-theme", "light");
  }
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const theme = useSyncExternalStore(
    subscribeTheme,
    getClientThemeSnapshot,
    (): Theme => "light"
  );
  const pathname = usePathname();

  useEffect(() => {
    applyThemeToDom(theme, pathname);
  }, [pathname, theme]);

  const setTheme = useCallback((t: Theme) => {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, t);
      window.dispatchEvent(new Event(THEME_CHANGE_EVENT));
    } catch {}
    applyThemeToDom(t);
  }, []);

  const toggleTheme = useCallback(() => {
    const next: Theme = getClientThemeSnapshot() === "dark" ? "light" : "dark";
    setTheme(next);
  }, [setTheme]);

  return (
    <ThemeContext.Provider value={{ theme, setTheme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error("useTheme must be used within a ThemeProvider");
  }
  return context;
}
