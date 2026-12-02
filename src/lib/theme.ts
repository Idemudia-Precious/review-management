export type ThemePreference = "light" | "dark" | "system";

export const THEME_STORAGE_KEY = "theme";
export const THEME_CHANGE_EVENT = "themechange";

/**
 * Runs in <head> before first paint so there is no light/dark flash.
 * Sets html[data-theme] to the resolved theme and keeps following the OS
 * while the preference is "system".
 */
export const themeInitScript = `(() => {
  const key = ${JSON.stringify(THEME_STORAGE_KEY)};
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  const read = () => { try { return localStorage.getItem(key) || "system"; } catch { return "system"; } };
  const apply = () => {
    const pref = read();
    const dark = pref === "dark" || (pref === "system" && media.matches);
    document.documentElement.dataset.theme = dark ? "dark" : "light";
  };
  apply();
  media.addEventListener("change", apply);
  window.addEventListener(${JSON.stringify(THEME_CHANGE_EVENT)}, apply);
  window.addEventListener("storage", (e) => { if (e.key === key) apply(); });
})();`;
