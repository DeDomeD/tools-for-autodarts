/**
 * Theme-Bridge (Extension-Origin): lädt ADM theme-scripts und bedient Vue-Kacheln in Tools.
 */
import "@dedomed/assets/adm-themes-panel.css";
import "@dedomed/assets/adm-themes-embed.css";

(globalThis as { ADM_THEMES_TOOLS_EMBED?: boolean }).ADM_THEMES_TOOLS_EMBED = true;

const pageUrl = new URL(location.href);
const uiModeParam = pageUrl.searchParams.get("mode");
const bridgeChannel = pageUrl.searchParams.get("channel");
const uiMode = uiModeParam === "config" ? "config" : uiModeParam === "bridge" ? "bridge" : "bridge";
const useRuntimePort = bridgeChannel === "port";
(globalThis as { ADM_THEMES_UI_MODE?: string }).ADM_THEMES_UI_MODE = uiMode;

import { reloadAutodartsTabsForThemeApply } from "@dedomed/lib/admThemeApply";
import {
  isThemesWebsiteApplyActive,
  loadAdmThemesSettings,
  saveAdmThemesPartial
} from "@dedomed/lib/admThemesSettings";

const SCRIPT_PATHS = [
  "theme-scripts/scripts/theme-presets-horizontal.js",
  "theme-scripts/scripts/mrjames-ad-template.js",
  "theme-scripts/scripts/theme-presets-vertical.js",
  "theme-scripts/scripts/theme-library-horizontal.js",
  "theme-scripts/scripts/theme-library-vertical.js",
  "theme-scripts/scripts/community-designs.js",
  "theme-scripts/scripts/tobyleif-stylebot-catalog.js",
  "theme-scripts/config.js",
  "theme-scripts/module.js"
];

function loadClassicScript(path: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const src = browser.runtime.getURL(path);
    const existing = document.querySelector(`script[data-adm-themes-src="${path}"]`);
    if (existing) {
      resolve();
      return;
    }
    const el = document.createElement("script");
    el.src = src;
    el.async = false;
    el.dataset.admThemesSrc = path;
    el.onload = () => resolve();
    el.onerror = () => reject(new Error(`Script fehlgeschlagen: ${path}`));
    document.head.appendChild(el);
  });
}

function isThemeResetPatch(partial: Record<string, unknown>) {
  return (
    partial.websiteTheme === "classic"
    && partial.websiteThemeBuilderData === "{}"
    && partial.websiteBackgroundImageDataMatch === ""
  );
}

function isThemeSelectionPatch(partial: Record<string, unknown>) {
  return partial.websiteTheme != null && String(partial.websiteTheme).trim() !== "";
}

function notifyParent(settings: Record<string, unknown>) {
  window.parent.postMessage({
    type: "adm-themes-changed",
    applyActive: isThemesWebsiteApplyActive(settings),
    theme: settings.websiteTheme,
    layout: settings.websiteLayout
  }, "*");
}

function showError(msg: string) {
  const root = document.getElementById("adm-themes-root");
  if (!root) return;
  root.innerHTML = `<p class="adm-themes-iframe-error">${msg}</p>`;
}

type ThemesModule = {
  render: (ctx?: { needs?: Record<string, boolean>; uiMode?: string }) => string;
  bind?: (api: Record<string, unknown>) => void;
  sync?: (api: Record<string, unknown>, settings: Record<string, unknown>) => void;
};

type ThemesBridge = {
  getGalleryCards: (settings: Record<string, unknown>) => Promise<unknown[]>;
  applyTheme: (api: Record<string, unknown>, themeId: string) => Promise<void>;
  toggleFavorite: (api: Record<string, unknown>, themeId: string) => Promise<void>;
  startBuilder: (api: Record<string, unknown>, root: HTMLElement) => void;
  resetAll: (api: Record<string, unknown>, root: HTMLElement) => void;
  importBuilderText: (api: Record<string, unknown>, root: HTMLElement, text: string) => Promise<void>;
};

let bridgeApi: Record<string, unknown> | null = null;
let bridgeRoot: HTMLElement | null = null;
let settingsCache: Record<string, unknown> = {};

async function mountBridge() {
  document.body.classList.add("adm-themes-embed", "adm-themes-mode-bridge");
  const mount = document.getElementById("adm-themes-root");
  if (!mount) return;

  for (const path of SCRIPT_PATHS) {
    await loadClassicScript(path);
  }

  const mod = (globalThis as { ADM_MODULES?: { themes?: ThemesModule } }).ADM_MODULES?.themes;
  const bridge = (globalThis as { ADM_THEMES_BRIDGE?: ThemesBridge }).ADM_THEMES_BRIDGE;
  if (!mod?.render || !bridge) {
    showError("Theme-Bridge konnte nicht geladen werden.");
    return;
  }

  settingsCache = await loadAdmThemesSettings();

  const api = createThemesApi(mount);

  mount.innerHTML = `<div id="adm-themes-bridge-host" class="adm-themes-bridge-host">${mod.render({ needs: { themes: true }, uiMode: "config" })}</div>`;
  const host = mount.querySelector("#adm-themes-bridge-host") as HTMLElement | null;
  api.root = host || mount;
  bridgeRoot = host || mount;
  bridgeApi = api;
  try {
    mod.bind?.(api);
    mod.sync?.(api, settingsCache);
  } catch (e) {
    console.warn("[adm-themes-bridge] bind/sync:", e);
  }

  const dispatchBridge = async (req: {
    requestId: string;
    action: string;
    themeId?: string;
    text?: string;
  }) => {
    const { requestId, action, themeId, text } = req;
    const reply = (ok: boolean, result?: unknown, error?: string) => ({
      type: "adm-themes-bridge-res",
      requestId,
      ok,
      result,
      error
    });

    if (!bridgeApi || !bridgeRoot) {
      return reply(false, undefined, "bridge_not_ready");
    }

    try {
      settingsCache = await loadAdmThemesSettings();
      switch (action) {
        case "getGalleryCards": {
          const cards = await bridge.getGalleryCards(settingsCache);
          return reply(true, cards);
        }
        case "applyTheme":
          await bridge.applyTheme(bridgeApi, String(themeId || ""));
          settingsCache = await loadAdmThemesSettings();
          notifyParent(settingsCache);
          return reply(true);
        case "toggleFavorite":
          await bridge.toggleFavorite(bridgeApi, String(themeId || ""));
          settingsCache = await loadAdmThemesSettings();
          notifyParent(settingsCache);
          return reply(true);
        case "startBuilder":
          bridge.startBuilder(bridgeApi, bridgeRoot);
          return reply(true);
        case "resetAll":
          bridge.resetAll(bridgeApi, bridgeRoot);
          settingsCache = await loadAdmThemesSettings();
          notifyParent(settingsCache);
          return reply(true);
        case "importBuilderText":
          await bridge.importBuilderText(bridgeApi, bridgeRoot, String(text || ""));
          settingsCache = await loadAdmThemesSettings();
          notifyParent(settingsCache);
          return reply(true);
        default:
          return reply(false, undefined, `unknown_action:${action}`);
      }
    } catch (e) {
      return reply(false, undefined, String((e as Error)?.message || e));
    }
  };

  if (useRuntimePort) {
    const port = browser.runtime.connect({ name: "adm-themes-bridge" });
    port.onMessage.addListener((msg: {
      type?: string;
      requestId?: string;
      action?: string;
      themeId?: string;
      text?: string;
    }) => {
      if (msg?.type !== "adm-themes-bridge-req" || !msg.requestId) return;
      void dispatchBridge({
        requestId: msg.requestId,
        action: String(msg.action || ""),
        themeId: msg.themeId,
        text: msg.text
      }).then((res) => {
        try {
          port.postMessage(res);
        } catch (e) {
          console.warn("[adm-themes-bridge] port reply failed:", e);
        }
      });
    });
    port.onDisconnect.addListener(() => {
      /* Extension-Reload — erwartbar, kein Console-Spam */
    });
  } else {
    window.addEventListener("message", (ev: MessageEvent) => {
      if (ev.data?.type !== "adm-themes-bridge-req" || !ev.data?.requestId) return;
      void dispatchBridge(ev.data).then((res) => {
        window.parent.postMessage(res, "*");
      });
    });

    const postReady = () => {
      window.parent.postMessage({ type: "adm-themes-bridge-ready" }, "*");
    };
    postReady();
    window.addEventListener("message", (ev: MessageEvent) => {
      if (ev.data?.type === "adm-themes-bridge-ping") postReady();
    });
  }
}

async function mountConfigEmbed() {
  document.body.classList.add("adm-themes-embed", "adm-themes-mode-config");
  const mount = document.getElementById("adm-themes-root");
  if (!mount) return;

  for (const path of SCRIPT_PATHS) {
    await loadClassicScript(path);
  }

  const mod = (globalThis as { ADM_MODULES?: { themes?: ThemesModule } }).ADM_MODULES?.themes;
  if (!mod?.render) {
    showError("Theme-Config konnte nicht geladen werden.");
    return;
  }

  settingsCache = await loadAdmThemesSettings();
  const api = createThemesApi(mount);
  mount.innerHTML = mod.render({ needs: { themes: true }, uiMode: "config" });
  api.root = mount;
  mod.bind?.(api);
  mod.sync?.(api, settingsCache);
}

function createThemesApi(mount: HTMLElement) {
  return {
    root: mount,
    t: (key: string) => key,
    send: async () => ({ ok: false }),
    getSettings: () => settingsCache,
    reloadSettingsFromStorage: async () => {
      settingsCache = await loadAdmThemesSettings();
      return settingsCache;
    },
    savePartial: async (partial: Record<string, unknown>) => {
      const patch: Record<string, unknown> = { ...partial };
      if (isThemeResetPatch(partial)) {
        patch.websiteThemeApplyActive = false;
        patch.themesEnabled = false;
        patch.websiteDesignEnabled = false;
        patch.websiteTheme = "";
      } else if (isThemeSelectionPatch(partial)) {
        patch.websiteThemeApplyActive = true;
        patch.themesEnabled = true;
        patch.websiteDesignEnabled = true;
        const mods = new Set(
          (Array.isArray(settingsCache.installedModules) ? settingsCache.installedModules : [])
            .map((m) => String(m).toLowerCase())
        );
        mods.add("themes");
        patch.installedModules = [ ...mods ];
      }

      settingsCache = await saveAdmThemesPartial(patch);
      notifyParent(settingsCache);

      if (isThemesWebsiteApplyActive(settingsCache) || isThemeResetPatch(partial)) {
        await reloadAutodartsTabsForThemeApply();
      }
      return settingsCache;
    },
    bindAuto: () => {},
    bindAutoImmediate: () => {},
    setChecked: () => {},
    setValue: () => {},
    normalizePrefix: (p: string) => p,
    parseIniSettings: () => ({}),
    toIniText: () => "",
    buildIniFiles: () => ({}),
    refreshSbStatus: async () => {},
    refreshConnectionStatuses: async () => {},
    updateWledConnectionStripUi: () => {},
    updateWledControllerConnectionBtnUi: () => {},
    normalizeInstalledModules: (m: unknown) => (Array.isArray(m) ? m : [ "themes" ]),
    tr: (settings: Record<string, unknown> | null | undefined, de: string, en: string) =>
      String(settings?.uiLanguage || "").toLowerCase() === "en" ? en : de
  };
}

const run = uiMode === "config" ? mountConfigEmbed : mountBridge;
run().catch((e) => {
  showError(String((e as Error)?.message || e));
});
