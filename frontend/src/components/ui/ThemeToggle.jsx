import { Sun, Moon } from "lucide-react";
import { useTheme } from "../../context/ThemeContext";

/**
 * ThemeToggle — Accessible White (Light) / Black (Dark) theme switcher.
 *
 * Variants:
 *  - "segmented" (default): Two-button pill switching directly between White & Black themes
 *  - "compact": Single-button icon toggle for tight mobile headers
 */
export default function ThemeToggle({
  variant = "segmented",
  showLabels = false,
  className = "",
  surface = "auto",
}) {
  const { theme, isDark, setTheme, toggleTheme } = useTheme();

  if (variant === "compact") {
    const isHero = surface === "hero";
    return (
      <button
        type="button"
        onClick={toggleTheme}
        aria-label={isDark ? "Switch to white theme" : "Switch to black theme"}
        title={isDark ? "Switch to White Theme" : "Switch to Black Theme"}
        className={`inline-flex items-center justify-center w-9 h-9 rounded-full border transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C4A882] ${
          isHero
            ? "border-white/35 bg-black/30 text-white hover:bg-black/50 backdrop-blur-sm"
            : "border-[var(--border-color)] bg-[var(--bg-surface)]/80 text-[var(--text-primary)] hover:border-[#C4A882]"
        } ${className}`}
      >
        {isDark ? <Sun size={15} className="text-[#C4A882]" /> : <Moon size={15} />}
      </button>
    );
  }

  const isHero = surface === "hero";
  const containerClasses = isHero
    ? "border-white/30 bg-black/30 backdrop-blur-sm"
    : "border-[var(--border-color)] bg-[var(--bg-surface)]/85 backdrop-blur-sm";

  const activeBtnClasses = isHero
    ? "bg-[#FAF9F7] text-[#141414] shadow-sm"
    : "bg-[var(--text-primary)] text-[var(--bg-primary)] shadow-sm";

  const inactiveBtnClasses = isHero
    ? "text-white/75 hover:text-white"
    : "text-[var(--text-muted)] hover:text-[var(--text-primary)]";

  return (
    <div
      role="group"
      aria-label="Color theme"
      className={`inline-flex items-center p-0.5 rounded-full border transition-colors duration-200 ${containerClasses} ${className}`}
    >
      <button
        type="button"
        onClick={() => setTheme("light")}
        aria-pressed={theme === "light"}
        aria-label="White theme"
        title="White Theme"
        className={`inline-flex items-center gap-1.5 rounded-full transition-all duration-200 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C4A882] ${
          showLabels ? "px-2.5 py-1 text-[11px] font-medium tracking-wide" : "p-1.5"
        } ${theme === "light" ? activeBtnClasses : inactiveBtnClasses}`}
      >
        <Sun size={13} />
        {showLabels && <span>White</span>}
      </button>

      <button
        type="button"
        onClick={() => setTheme("dark")}
        aria-pressed={theme === "dark"}
        aria-label="Black theme"
        title="Black Theme"
        className={`inline-flex items-center gap-1.5 rounded-full transition-all duration-200 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C4A882] ${
          showLabels ? "px-2.5 py-1 text-[11px] font-medium tracking-wide" : "p-1.5"
        } ${theme === "dark" ? activeBtnClasses : inactiveBtnClasses}`}
      >
        <Moon size={13} />
        {showLabels && <span>Black</span>}
      </button>
    </div>
  );
}
