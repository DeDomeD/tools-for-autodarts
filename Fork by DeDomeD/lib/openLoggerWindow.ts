/** Extension page path — WXT-Brücke: `entrypoints/adm-logger.html` → Fork by DeDomeD. */
export const ADM_LOGGER_PAGE_PATH = "/adm-logger.html";

export function getAdmLoggerPageUrl() {
  return browser.runtime.getURL(ADM_LOGGER_PAGE_PATH);
}

/**
 * Opens the logger in a separate popup window, or focuses an existing one.
 */
export async function openAdmLoggerWindow() {
  const targetUrl = getAdmLoggerPageUrl();
  const wins = await browser.windows.getAll({ populate: true });

  for (const win of wins) {
    const tabs = win.tabs ?? [];
    for (const tab of tabs) {
      if (tab.url === targetUrl && win.id != null) {
        await browser.windows.update(win.id, { focused: true });
        if (tab.id != null) await browser.tabs.update(tab.id, { active: true });
        return { ok: true, focused: true };
      }
    }
  }

  await browser.windows.create({
    url: targetUrl,
    type: "popup",
    width: 960,
    height: 800,
    focused: true
  });
  return { ok: true, focused: false };
}
