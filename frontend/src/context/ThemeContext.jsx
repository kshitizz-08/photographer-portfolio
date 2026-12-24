import { createContext, useContext, useState, useEffect, useCallback } from "react";

const STORAGE_KEY = "photographer_theme";
const DEFAULT_THEME = "light"; // "light" (white theme) | "dark" (black theme)

function normalizeTheme(value) {
  return value === "dark" ? "dark" : "light";
}

function getInitialTheme() {
  if (typeof window === "undefined") return DEFAULT_THEME;
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === "light" || saved === "dark") return saved;
  } catch {
    // Ignore storage access errors
  }
  return DEFAULT_THEME;
}

function applyThemeToDocument(theme) {
  if (typeof document === "undefined") return;
  const isDark = theme === "dark";
  const root = document.documentElement;
  root.classList.toggle("dark", isDark);
  root.setAttribute("data-theme", theme);
  root.style.colorScheme = theme;

  const metaThemeColor = document.querySelector('meta[name="theme-color"]');
  if (metaThemeColor) {
    metaThemeColor.setAttribute("content", isDark ? "#0A0A0A" : "#FAF9F7");
  }
}

const ThemeContext = createContext(null);

export function ThemeProvider({ children }) {
  const [theme, setThemeState] = useState(getInitialTheme);

  const setTheme = useCallback((nextTheme) => {
    const resolved = normalizeTheme(
      typeof nextTheme === "function" ? nextTheme(getInitialTheme()) : nextTheme
    );
    setThemeState(resolved);
    applyThemeToDocument(resolved);
    if (typeof window !== "undefined") {
      try {
        localStorage.setItem(STORAGE_KEY, resolved);
      } catch {
        // Ignore storage write errors
      }
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => {
      const next = prev === "dark" ? "light" : "dark";
      applyThemeToDocument(next);
      if (typeof window !== "undefined") {
        try {
          localStorage.setItem(STORAGE_KEY, next);
        } catch {
          // Ignore storage write errors
        }
      }
      return next;
    });
  }, []);

  // Keep DOM synchronized on mount and listen for cross-tab changes
  useEffect(() => {
    applyThemeToDocument(theme);
  }, [theme]);

  useEffect(() => {
    const handleStorage = (e) => {
      if (e.key === STORAGE_KEY && (e.newValue === "light" || e.newValue === "dark")) {
        setThemeState(e.newValue);
        applyThemeToDocument(e.newValue);
      }
    };
    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  const isDark = theme === "dark";

  return (
    <ThemeContext.Provider value={{ theme, isDark, setTheme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error("useTheme must be used within ThemeProvider");
  }
  return ctx;
}
