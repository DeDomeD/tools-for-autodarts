/**
 * Muss als erstes Theme-Skript injiziert werden — blockiert Theme-Engine außerhalb von play.autodarts.io.
 */
(function admThemesHostGuard() {
  const host = String(location.hostname || "").toLowerCase();
  const ok = host === "play.autodarts.io" || host.endsWith(".play.autodarts.io");
  if (!ok) {
    globalThis.__ADM_THEMES_BLOCKED = true;
    return;
  }
  globalThis.__ADM_THEMES_BLOCKED = false;
})();
