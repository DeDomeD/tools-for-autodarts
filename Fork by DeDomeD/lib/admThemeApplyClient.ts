/** Theme anwenden/zurücksetzen — läuft im Background (Tabs/Scripting nicht im Content-Script). */

import { safeRuntimeSendMessage } from "@dedomed/lib/extensionRuntime";
import type { ThemeLayout } from "@dedomed/lib/themeConfigCatalog";

type ApplyReply = { ok?: boolean; error?: string };

export async function applyGalleryThemeFromTools(
  themeId: string,
  layoutHint?: ThemeLayout,
  options?: { skipTabReload?: boolean }
) {
  const res = await safeRuntimeSendMessage<ApplyReply>({
    type: "ADM_APPLY_GALLERY_THEME",
    themeId,
    layout: layoutHint,
    skipTabReload: options?.skipTabReload === true
  });
  if (!res?.ok) {
    throw new Error(String(res?.error || "Theme konnte nicht angewendet werden."));
  }
}

export async function applyThemeFromTools(themeId: string, layout: ThemeLayout) {
  await applyGalleryThemeFromTools(themeId, layout);
}

export async function clearThemeFromTools(options?: { skipTabReload?: boolean }) {
  const res = await safeRuntimeSendMessage<ApplyReply>({
    type: "ADM_CLEAR_GALLERY_THEME",
    skipTabReload: options?.skipTabReload === true
  });
  if (!res?.ok) {
    throw new Error(String(res?.error || "Theme konnte nicht deaktiviert werden."));
  }
}
