import { galleryThumbDelete, galleryThumbGet, galleryThumbPut } from "@dedomed/lib/galleryThumbStore";
import {
  applyGalleryThemeInBackground,
  clearGalleryThemeInBackground
} from "@dedomed/lib/admThemeApply";
import { fetchStylebotPackPreviewUrl } from "@dedomed/lib/stylebotPackPreview";
import { handleThemesBridgeMessage, setupThemesBridgePortListener } from "@dedomed/integrations/themesBridge";
import { installMirrorConsoleHook } from "@dedomed/lib/mirrorConsoleHook";
import { openAdmLoggerWindow } from "@dedomed/lib/openLoggerWindow";
import { workerMirrorLog, type MirrorSegment } from "@dedomed/lib/workerMirrorLog";
import { isAutodartsPlayUrl } from "@dedomed/lib/autodartsHost";
import {
  handleDedomedConnectionsMessage,
  setupDedomedConnections,
  syncDedomedConnections
} from "@dedomed/integrations/connections";
import {
  handleObsZoomMessage,
  setupObsZoomFromConfig
} from "@dedomed/integrations/obsZoomIntegration";
import { configureObsZoomRuntime, syncObsZoomRuntime } from "@dedomed/lib/obsZoom/admObsZoomRuntime";
import { setupDedomedGameDataTriggerMirror } from "@dedomed/integrations/installGameDataTriggerMirror";
import { AutodartsToolsConfig, type IConfig } from "@/utils/storage";

let cachedForkConfig: IConfig | null = null;

/** Service-Worker: Logger + Verbindungen beim Start. */
export function setupDedomedForkBackground(config?: Record<string, unknown> | null) {
  cachedForkConfig = (config || null) as IConfig;
  installMirrorConsoleHook();
  setupThemesBridgePortListener();
  configureObsZoomRuntime(() => cachedForkConfig);
  void setupObsZoomFromConfig(cachedForkConfig);
  setupDedomedConnections(config);
  setupDedomedGameDataTriggerMirror();

  browser.storage.onChanged.addListener((changes, area) => {
    if (area !== "local" || !changes["local:config-2-0-0"]) return;
    void AutodartsToolsConfig.getValue().then((next) => {
      cachedForkConfig = next;
      void syncObsZoomRuntime(next);
      syncDedomedConnections(next as Record<string, unknown>);
    });
  });
}

export function syncDedomedForkConnections(config: Record<string, unknown> | null | undefined) {
  syncDedomedConnections(config);
}

function pushMirrorEntries(entries: unknown) {
  if (!Array.isArray(entries)) return;
  for (const raw of entries) {
    if (!raw || typeof raw !== "object") continue;
    const ent = raw as { segments?: MirrorSegment[]; category?: string };
    if (!Array.isArray(ent.segments) || !ent.segments.length) continue;
    workerMirrorLog.pushEntry({
      segments: ent.segments,
      category: ent.category
    });
  }
}

/**
 * ADM-Nachrichten aus Content/Logger-Fenster.
 * @returns Antwort oder `undefined`, wenn der Typ nicht zu DeDomeD gehört.
 */
export async function handleDedomedForkMessage(
  message: {
    type?: string;
    afterId?: number;
    entries?: unknown;
    segments?: MirrorSegment[];
    category?: string;
    skipTabReload?: boolean;
  },
  sender?: browser.runtime.MessageSender
): Promise<unknown> {
  if (message.type === "ADM_MIRROR_PUSH_BATCH") {
    pushMirrorEntries(message.entries);
    return { ok: true };
  }

  if (message.type === "ADM_MIRROR_PUSH") {
    if (message.segments?.length) {
      workerMirrorLog.pushEntry({
        segments: message.segments,
        category: message.category
      });
    }
    return { ok: true };
  }

  if (message.type === "ADM_GET_MIRROR_DELTA") {
    const afterId = Number(message.afterId);
    const snap = workerMirrorLog.getSince(Number.isFinite(afterId) ? afterId : -1);
    return { ok: true, ...snap };
  }

  if (message.type === "ADM_CLEAR_MIRROR_LOG") {
    workerMirrorLog.clear();
    return { ok: true };
  }

  if (message.type === "ADM_OPEN_LOGGER_WINDOW") {
    return openAdmLoggerWindow();
  }

  const themesReply = await handleThemesBridgeMessage(message as {
    type?: string;
    action?: string;
    themeId?: string;
    text?: string;
  });
  if (themesReply !== undefined) return themesReply;

  if (message.type === "ADM_INJECT_THEMES_ON_SENDER_TAB") {
    const tabId = (sender as browser.runtime.MessageSender)?.tab?.id;
    if (tabId == null) return { ok: false, error: "no tab" };
    try {
      const tab = await browser.tabs.get(tabId);
      if (!isAutodartsPlayUrl(tab.url)) {
        return { ok: false, error: "not_autodarts" };
      }
      const { clearThemeInjectionCache, injectThemeContentOnTab } = await import(
        "@dedomed/lib/admThemesScriptLoader"
      );
      clearThemeInjectionCache(tabId);
      await injectThemeContentOnTab(tabId);
      return { ok: true };
    } catch (e) {
      return { ok: false, error: String((e as Error)?.message || e) };
    }
  }

  if (message.type === "ADM_APPLY_GALLERY_THEME") {
    const themeId = String((message as { themeId?: string }).themeId || "").trim();
    const layout = (message as { layout?: string }).layout;
    const skipTabReload = (message as { skipTabReload?: boolean }).skipTabReload === true;
    try {
      await applyGalleryThemeInBackground(
        themeId,
        layout === "vertical" ? "vertical" : layout === "horizontal" ? "horizontal" : undefined,
        { skipTabReload }
      );
      return { ok: true };
    } catch (e) {
      return { ok: false, error: String((e as Error)?.message || e) };
    }
  }

  if (message.type === "ADM_CLEAR_GALLERY_THEME") {
    const skipTabReload = (message as { skipTabReload?: boolean }).skipTabReload === true;
    try {
      await clearGalleryThemeInBackground({ skipTabReload });
      return { ok: true };
    } catch (e) {
      return { ok: false, error: String((e as Error)?.message || e) };
    }
  }

  if (message.type === "ADM_STYLEBOT_PACK_PREVIEW") {
    const packUrl = String((message as { packUrl?: string }).packUrl || "").trim();
    try {
      const url = await fetchStylebotPackPreviewUrl(packUrl);
      return { ok: !!url, url };
    } catch (e) {
      return { ok: false, error: String((e as Error)?.message || e) };
    }
  }

  if (message.type === "ADM_GALLERY_THUMB_GET") {
    const ref = String((message as { ref?: string }).ref || "").trim();
    try {
      const dataUrl = await galleryThumbGet(ref);
      if (dataUrl.startsWith("data:image/")) {
        return { ok: true, dataUrl };
      }
      return { ok: false };
    } catch (e) {
      return { ok: false, error: String((e as Error)?.message || e) };
    }
  }

  if (message.type === "ADM_GALLERY_THUMB_PUT") {
    const ref = String((message as { ref?: string }).ref || "").trim();
    const dataUrl = String((message as { dataUrl?: string }).dataUrl || "").trim();
    try {
      await galleryThumbPut(ref, dataUrl);
      return { ok: true };
    } catch (e) {
      return { ok: false, error: String((e as Error)?.message || e) };
    }
  }

  if (message.type === "ADM_GALLERY_THUMB_DELETE") {
    const ref = String((message as { ref?: string }).ref || "").trim();
    try {
      await galleryThumbDelete(ref);
      return { ok: true };
    } catch (e) {
      return { ok: false, error: String((e as Error)?.message || e) };
    }
  }

  const connReply = await handleDedomedConnectionsMessage(message);
  if (connReply !== undefined) return connReply;

  const obsZoomReply = await handleObsZoomMessage(message);
  if (obsZoomReply !== undefined) return obsZoomReply;

  if (message.type === "ADM_SYNC_CONNECTIONS") {
    const cfg = (message as { config?: Record<string, unknown> }).config;
    if (cfg) cachedForkConfig = cfg as IConfig;
    syncDedomedConnections(cfg);
    await syncObsZoomRuntime((cfg || cachedForkConfig) as IConfig);
    return { ok: true };
  }

  if (message.type === "ADM_SYNC_WLED_CONTROLLERS") {
    syncDedomedConnections((message as { config?: Record<string, unknown> }).config);
    return { ok: true };
  }

  return undefined;
}
