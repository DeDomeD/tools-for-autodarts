import { toggleThemeFavorite } from "@dedomed/lib/admThemeFavorites";
import { isExtensionContextAlive, safeRuntimeSendMessage } from "@dedomed/lib/extensionRuntime";
import type { GalleryThemeCard } from "@dedomed/lib/galleryThemeCard";
import type { ThemesBridgeAction } from "@dedomed/integrations/themesBridge";

type BridgeCallPayload = {
  type: "ADM_THEMES_BRIDGE_CALL";
  action: ThemesBridgeAction;
  themeId?: string;
  text?: string;
};

type BridgeReply = {
  ok?: boolean;
  result?: unknown;
  error?: string;
};

async function runtimeBridgeCall<T>(action: ThemesBridgeAction, extra: Partial<BridgeCallPayload> = {}) {
  if (!isExtensionContextAlive()) {
    throw new Error("Extension neu laden (Seite aktualisieren)");
  }
  const res = await safeRuntimeSendMessage<BridgeReply>({
    type: "ADM_THEMES_BRIDGE_CALL",
    action,
    ...extra
  });

  if (!res?.ok) {
    throw new Error(String(res?.error || "Theme-Bridge Fehler"));
  }
  return res.result as T;
}

/** Stellt sicher, dass die Extension-Bridge-Seite läuft (kein Seiten-iframe). */
export async function waitForAdmThemesBridge(timeoutMs = 35000) {
  void timeoutMs;
  if (!isExtensionContextAlive()) {
    throw new Error("Extension neu laden (Seite aktualisieren)");
  }
  const res = await safeRuntimeSendMessage<BridgeReply>({ type: "ADM_THEMES_BRIDGE_ENSURE" });
  if (!res?.ok) {
    throw new Error(String(res?.error || "Theme-Bridge Timeout"));
  }
}

/** @deprecated Port-Bridge — noop für Abwärtskompatibilität */
export function attachAdmThemesBridge(_frame: HTMLIFrameElement | null) {}

/** @deprecated */
export function pingAdmThemesBridge() {}

export async function bridgeGetGalleryCards() {
  const { getAdmGalleryCards } = await import("@dedomed/lib/admGalleryCards");
  return getAdmGalleryCards();
}

export async function bridgeApplyTheme(themeId: string, layout?: "horizontal" | "vertical") {
  const { applyGalleryThemeFromTools } = await import("@dedomed/lib/admThemeApplyClient");
  await applyGalleryThemeFromTools(themeId, layout);
}

export async function bridgeToggleFavorite(themeId: string) {
  await toggleThemeFavorite(themeId);
}

export async function bridgeStartBuilder() {
  await waitForAdmThemesBridge();
  await runtimeBridgeCall("startBuilder");
}

export async function bridgeResetAll() {
  await waitForAdmThemesBridge();
  await runtimeBridgeCall("resetAll");
}

export async function bridgeImportBuilderText(text: string) {
  await waitForAdmThemesBridge();
  await runtimeBridgeCall("importBuilderText", { text });
}
