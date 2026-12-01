import { useEffect, useState } from "react";

type Theme = "light" | "dark";

// Holds only a choice the visitor made with the toggle. Renamed from "theme",
// which also stored the OS preference on first visit and would otherwise keep
// earlier visitors in dark mode. Keep in sync with index.html.
const STORAGE_KEY = "theme-choice";

// index.html sets data-theme before first paint; start from whatever it chose.
function initialTheme(): Theme {
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}

interface ThemeToggleProps {
  className?: string;
  // Take the one colour the text over the images shares (utils/contrast.ts).
  sharesColor?: boolean;
}

// Positioned and colored by CornerNav, which passes its item class.
export function ThemeToggle({ className, sharesColor = false }: ThemeToggleProps) {
  const [theme, setTheme] = useState<Theme>(initialTheme);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem(STORAGE_KEY, theme);
    } catch {
      // Storage can be unavailable (private mode); the toggle still works.
    }
  }, [theme]);

  // The label names the mode you'll switch to.
  const next: Theme = theme === "dark" ? "light" : "dark";

  return (
    <button
      type="button"
      className={className}
      data-contrast={sharesColor ? "shared" : undefined}
      onClick={() => setTheme(next)}
      aria-label={`Switch to ${next} mode`}
    >
      {next}
    </button>
  );
}
