/** Lädt Theme-Engine auf play.autodarts.io (nur wenn Theme aktiv gewählt). */

import { isAutodartsPlayUrl } from "@dedomed/lib/autodartsHost";

const BASE = "theme-scripts";

export const THEME_SCRIPTS_CONTENT_FILES = [
  "00-host-guard.js",
  "scripts/theme-presets-horizontal.js",
  "scripts/mrjames-ad-template.js",
  "scripts/theme-presets-vertical.js",
  "scripts/theme-library-horizontal.js",
  "scripts/theme-library-vertical.js",
  "scripts/community-designs.js",
  "scripts/tobyleif-stylebot-catalog.js",
  "config.js",
  "content.js"
].map((p) => `${BASE}/${p}`) as readonly string[];

const injectedTabs = new Set<number>();

export function clearThemeInjectionCache(tabId?: number) {
  if (tabId != null) injectedTabs.delete(tabId);
  else injectedTabs.clear();
}

export async function injectThemeContentOnTab(tabId: number) {
  if (injectedTabs.has(tabId)) return;
  if (!browser.scripting?.executeScript) return;

  let tabUrl = "";
  try {
    const tab = await browser.tabs.get(tabId);
    tabUrl = String(tab.url || "");
  } catch {
    return;
  }
  if (!isAutodartsPlayUrl(tabUrl)) {
    injectedTabs.delete(tabId);
    return;
  }

  await browser.scripting.executeScript({
    target: { tabId },
    files: [ ...THEME_SCRIPTS_CONTENT_FILES ]
  });

  injectedTabs.add(tabId);
}

export async function injectThemeContentOnAllAutodartsTabs() {
  const tabs = await browser.tabs.query({ url: "*://play.autodarts.io/*" });
  for (const tab of tabs) {
    if (tab.id != null) await injectThemeContentOnTab(tab.id);
  }
}
