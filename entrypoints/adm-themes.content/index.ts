import { safeRuntimeSendMessage } from "@dedomed/lib/extensionRuntime";
import { isThemesWebsiteApplyActive, loadAdmThemesSettings } from "@dedomed/lib/admThemesSettings";

async function maybeInjectThemes() {
  const settings = await loadAdmThemesSettings();
  if (!isThemesWebsiteApplyActive(settings)) return;

  await safeRuntimeSendMessage({ type: "ADM_INJECT_THEMES_ON_SENDER_TAB" });
}

export default defineContentScript({
  matches: [ "*://play.autodarts.io/*" ],
  runAt: "document_idle",
  main() {
    void maybeInjectThemes();

    browser.storage.onChanged.addListener((changes, area) => {
      if (area !== "local" || !changes.settings?.newValue) return;
      const next = changes.settings.newValue as Record<string, unknown>;
      if (isThemesWebsiteApplyActive(next)) {
        void maybeInjectThemes();
      }
    });
  }
});
