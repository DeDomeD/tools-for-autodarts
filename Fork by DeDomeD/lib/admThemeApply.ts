import { findCommunityTheme } from "@dedomed/lib/admGalleryCards";
import { saveAdmThemesPartial, loadAdmThemesSettings } from "@dedomed/lib/admThemesSettings";
import {
  clearThemeInjectionCache,
  injectThemeContentOnAllAutodartsTabs
} from "@dedomed/lib/admThemesScriptLoader";
import { extractStylebotPackFromRootJson } from "@dedomed/lib/stylebotPackPreview";
import type { ThemeLayout } from "@dedomed/lib/themeConfigCatalog";

function isToolsTabUrl(url: string | undefined) {
  return String(url || "").includes("/tools");
}

export async function reloadAutodartsTabsForThemeApply() {
  const tabs = await browser.tabs.query({ url: "*://play.autodarts.io/*" });
  for (const tab of tabs) {
    if (tab.id == null || isToolsTabUrl(tab.url)) continue;
    clearThemeInjectionCache(tab.id);
    await browser.tabs.reload(tab.id);
  }
}

function normalizeLayout(raw: unknown): ThemeLayout {
  return String(raw || "").toLowerCase() === "vertical" ? "vertical" : "horizontal";
}

function parseCustomThemesList(raw: unknown, layout: ThemeLayout) {
  try {
    const arr = JSON.parse(String(raw || "[]"));
    if (!Array.isArray(arr)) return [] as Record<string, unknown>[];
    return arr.filter((x) => x && typeof x === "object") as Record<string, unknown>[];
  } catch {
    return [];
  }
}

function upsertCustomThemeList(list: Record<string, unknown>[], entry: Record<string, unknown>) {
  const id = String(entry.id || "").toLowerCase();
  const idx = list.findIndex((t) => String(t.id || "").toLowerCase() === id);
  if (idx >= 0) {
    list[idx] = { ...list[idx], ...entry };
  } else {
    list.push(entry);
  }
  return list;
}

function resolveStylebotPackUrl(theme: {
  stylebotPackUrl?: string;
  sourceUrl?: string;
  id?: string;
}) {
  const direct = String(theme.stylebotPackUrl || "").trim();
  if (direct) return direct;
  const src = String(theme.sourceUrl || "").trim();
  if (src && /\.json(\?|$)/i.test(src)) return src;
  const id = String(theme.id || "").toLowerCase();
  if (id.startsWith("tobyleif-")) {
    const slug = id.slice("tobyleif-".length);
    const base = "https://tobyleif.com/autodarts/";
    if (slug) {
      return `${base}${slug.replace(/-/g, "")}.json`;
    }
  }
  return "";
}

async function fetchStylebotPackCss(packUrl: string) {
  const res = await fetch(packUrl, { credentials: "omit", cache: "force-cache" });
  if (!res.ok) throw new Error(`Stylebot-Pack HTTP ${res.status}`);
  const text = await res.text();
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error("Stylebot-Pack ist keine gültige JSON-Datei.");
  }
  const ex = extractStylebotPackFromRootJson(json);
  let css = String(ex.css || "").trim();
  css = css.replace(/(^|[\r\n])\s*\/\/[^\r\n]*/g, "$1");
  const layoutFromJson =
    ex.layoutFromJson === "vertical" || ex.layoutFromJson === "horizontal"
      ? ex.layoutFromJson
      : "";
  if (!css.trim()) {
    throw new Error("Stylebot-JSON enthält kein nutzbares CSS.");
  }
  return { css, layoutFromJson, playIo: ex.playIo };
}

/** Theme auf play.autodarts.io anwenden (wie ADM applyCommunityTheme), ohne Bridge-Tab. */
export async function applyGalleryThemeInBackground(
  themeId: string,
  layoutHint?: ThemeLayout,
  options?: { skipTabReload?: boolean }
) {
  const id = String(themeId || "").trim().toLowerCase();
  if (!id) return;

  const settings = await loadAdmThemesSettings();
  const theme = await findCommunityTheme(id, settings);
  if (!theme) {
    throw new Error(`Theme nicht gefunden: ${id}`);
  }

  const mods = new Set(
    (Array.isArray(settings.installedModules) ? settings.installedModules : []).map((m) =>
      String(m).toLowerCase()
    )
  );
  mods.add("themes");

  const baseFlags = {
    websiteThemeApplyActive: true,
    themesEnabled: true,
    websiteDesignEnabled: true,
    installedModules: [ ...mods ],
    websiteThemeBuilderData: "{}",
    websiteBackgroundImageDataMatch: "",
    websiteBackgroundImageData: "",
    websiteBackgroundImageDataMenu: ""
  };

  if (theme.catalogPreset) {
    await saveAdmThemesPartial({
      ...baseFlags,
      websiteLayout: "horizontal",
      websiteTheme: id
    });
    await finishThemeApply(options);
    return;
  }

  if (theme.stylebotImport) {
    const packUrl = resolveStylebotPackUrl(theme);
    if (!packUrl) throw new Error("Keine Stylebot-Pack-URL für dieses Theme.");

    const { css, layoutFromJson, playIo } = await fetchStylebotPackCss(packUrl);
    let layout = layoutHint ? normalizeLayout(layoutHint) : normalizeLayout(theme.layout);
    if (layoutFromJson === "vertical" || layoutFromJson === "horizontal") {
      layout = layoutFromJson;
    }

    const listKey =
      layout === "vertical" ? "websiteCustomThemesVertical" : "websiteCustomThemesHorizontal";
    const list = parseCustomThemesList(settings[listKey], layout);
    const prevSlot = list.find((t) => String(t.id || "").toLowerCase() === id);

    const entry: Record<string, unknown> = {
      id,
      label: String(theme.label || id).trim() || id,
      layout,
      css,
      builderData: {},
      backgroundImageDataMatch: "",
      backgroundSize: "cover",
      author: String(theme.author || "tobyleif").trim() || "tobyleif",
      sourceName: "tobyleif",
      sourceUrl: packUrl,
      stylebotPackUrl: packUrl,
      description: String(theme.description || "").trim(),
      savedAt: Number.isFinite(Number(prevSlot?.savedAt)) ? Number(prevSlot?.savedAt) : Date.now(),
      galleryScreenshot: "",
      galleryScreenshotRef: "",
      stylebotImport: true,
      stylebotGalleryThumbUrl: String(theme.stylebotGalleryThumbUrl || prevSlot?.stylebotGalleryThumbUrl || "").trim()
    };
    if (theme.preview && typeof theme.preview === "object") {
      entry.preview = theme.preview;
    }
    if (playIo && typeof playIo === "object") {
      entry.playAutodartsIo = playIo;
      entry["play.autodarts.io"] = playIo;
    }

    await saveAdmThemesPartial({
      ...baseFlags,
      websiteLayout: layout,
      websiteTheme: id,
      [listKey]: JSON.stringify(upsertCustomThemeList(list, entry))
    });
    await finishThemeApply(options);
    return;
  }

  const layout = layoutHint ? normalizeLayout(layoutHint) : normalizeLayout(theme.layout);
  const listKey =
    layout === "vertical" ? "websiteCustomThemesVertical" : "websiteCustomThemesHorizontal";
  const list = parseCustomThemesList(settings[listKey], layout);
  const prev =
    list.find((t) => String(t.id || "").toLowerCase() === id) || {};

  const entry: Record<string, unknown> = {
    ...prev,
    id,
    layout,
    label: String(theme.label || prev.label || id).trim() || id,
    css: String(theme.css || prev.css || "").trim(),
    builderData:
      theme.builderData && typeof theme.builderData === "object"
        ? theme.builderData
        : prev.builderData || {},
    backgroundImageDataMatch: String(
      theme.backgroundImageDataMatch ?? prev.backgroundImageDataMatch ?? ""
    ).trim(),
    savedAt: Number.isFinite(Number(theme.savedAt)) ? Number(theme.savedAt) : Number(prev.savedAt) || Date.now(),
    stylebotImport: !!(theme.stylebotImport || prev.stylebotImport)
  };

  await saveAdmThemesPartial({
    ...baseFlags,
    websiteLayout: layout,
    websiteTheme: id,
    [listKey]: JSON.stringify(upsertCustomThemeList(list, entry))
  });
  await finishThemeApply(options);
}

async function finishThemeApply(options?: { skipTabReload?: boolean }) {
  clearThemeInjectionCache();
  if (!options?.skipTabReload) {
    try {
      await reloadAutodartsTabsForThemeApply();
    } catch (e) {
      console.warn("[adm-themes] Tab-Reload fehlgeschlagen:", e);
    }
  }
  try {
    await injectThemeContentOnAllAutodartsTabs();
  } catch (e) {
    console.warn("[adm-themes] Theme-Script-Injection fehlgeschlagen:", e);
  }
}

/** @deprecated — UI nutzt admThemeApplyClient */
export async function applyGalleryThemeFromTools(themeId: string, layoutHint?: ThemeLayout) {
  await applyGalleryThemeInBackground(themeId, layoutHint);
}

/** Einfaches Anwenden für Config-Kacheln (HUE, Dark, …). */
export async function applyThemeFromTools(themeId: string, layout: ThemeLayout) {
  await applyGalleryThemeInBackground(themeId, layout);
}

export async function clearGalleryThemeInBackground(options?: { skipTabReload?: boolean }) {
  await saveAdmThemesPartial({
    websiteThemeApplyActive: false,
    themesEnabled: false,
    websiteDesignEnabled: false,
    websiteTheme: "",
    websiteThemeBuilderData: "{}"
  });

  clearThemeInjectionCache();
  if (!options?.skipTabReload) {
    try {
      await reloadAutodartsTabsForThemeApply();
    } catch (e) {
      console.warn("[adm-themes] Tab-Reload beim Deaktivieren fehlgeschlagen:", e);
    }
  }
  try {
    await injectThemeContentOnAllAutodartsTabs();
  } catch (e) {
    console.warn("[adm-themes] Theme-Script-Injection beim Deaktivieren fehlgeschlagen:", e);
  }
}

/** @deprecated — UI nutzt admThemeApplyClient */
export async function clearThemeFromTools() {
  await clearGalleryThemeInBackground();
}

export function isThemeTileActive(
  settings: Record<string, unknown>,
  themeId: string,
  layout: ThemeLayout
) {
  if (settings.websiteThemeApplyActive !== true) return false;
  const activeId = String(settings.websiteTheme || "").toLowerCase();
  const activeLayout = String(settings.websiteLayout || "horizontal").toLowerCase();
  return activeId === themeId.toLowerCase() && activeLayout === layout;
}
