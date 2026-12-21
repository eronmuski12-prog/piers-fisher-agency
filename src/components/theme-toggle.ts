import type { ThemeMode } from "../types";
import { readStorage, writeStorage } from "../utils/storage";

const THEME_STORAGE_KEY = "pf-theme-mode";

export function getInitialTheme(): ThemeMode {
  const stored = readStorage(THEME_STORAGE_KEY);
  if (stored === "light" || stored === "dark") {
    return stored;
  }
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export function applyTheme(theme: ThemeMode): void {
  document.documentElement.setAttribute("data-theme", theme);
  document.documentElement.style.colorScheme = theme;
  const themeMeta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (themeMeta) {
    themeMeta.setAttribute("content", theme === "dark" ? "#1C1814" : "#FAF7F0");
  }
  writeStorage(THEME_STORAGE_KEY, theme);
  const buttons = document.querySelectorAll<HTMLButtonElement>("[data-theme-toggle]");
  buttons.forEach((button) => {
    const nextLabel = theme === "dark" ? "Switch to light mode" : "Switch to dark mode";
    button.setAttribute("aria-label", nextLabel);
    button.setAttribute("aria-pressed", String(theme === "dark"));
    button.title = nextLabel;
    button.innerHTML = theme === "dark" ? getSunIconSvg() : getMoonIconSvg();
  });
}

export function toggleTheme(): ThemeMode {
  const current = document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
  const next: ThemeMode = current === "dark" ? "light" : "dark";
  applyTheme(next);
  return next;
}

export function initThemeToggle(): void {
  applyTheme(getInitialTheme());
  document.querySelectorAll<HTMLButtonElement>("[data-theme-toggle]").forEach((button) => {
    button.addEventListener("click", () => {
      toggleTheme();
    });
  });
}

export function renderThemeToggleButton(): string {
  return `<button type="button" class="theme-toggle" data-theme-toggle aria-label="Toggle color theme" aria-pressed="false">${getMoonIconSvg()}</button>`;
}

function getSunIconSvg(): string {
  return `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="4"/>
    <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>
  </svg>`;
}

function getMoonIconSvg(): string {
  return `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>
  </svg>`;
}
