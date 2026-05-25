/**
 * Theme-Galerie wie ADM „Alle Themes durchsuchen“ — direkt aus Storage + eingebettetem Katalog.
 * Kein iframe/Bridge nötig zum Anzeigen der Kacheln.
 */
import { EMBEDDED_TOBYLEIF_CATALOG, TOBYLEIF_STYLEBOT_BASE, type TobyleifCatalogRow } from "@dedomed/data/tobyleifCatalog";
import { loadAdmThemesSettings } from "@dedomed/lib/admThemesSettings";
import type { GalleryThemeCard, ThemeLayout } from "@dedomed/lib/galleryThemeCard";

type ThemePreview = {
  bg?: string;
  panel?: string;
  accent?: string;
  accentSoft?: string;
  glow?: string;
};

type RawTheme = {
  id: string;
  label: string;
  layout: ThemeLayout;
  description?: string;
  author?: string;
  sourceName?: string;
  preview?: ThemePreview;
  galleryScreenshot?: string;
  galleryScreenshotRef?: string;
  stylebotGalleryThumbUrl?: string;
  stylebotPackUrl?: string;
  sourceUrl?: string;
  css?: string;
  builderData?: Record<string, unknown>;
  backgroundImageDataMatch?: string;
  savedAt?: number;
  localSaved?: boolean;
  stylebotImport?: boolean;
  catalogPreset?: boolean;
};

const BUILTIN_PRESETS: RawTheme[] = [
  {
    id: "hue",
    label: "HUE",
    layout: "horizontal",
    author: "DeDomeD",
    description: "Arena-Farbverlauf mit drei einstellbaren Hue-Werten.",
    catalogPreset: true,
    savedAt: 2,
    preview: {
      bg: "linear-gradient(135deg, #142032 0%, #163450 50%, #17351d 100%)",
      panel: "rgba(20,30,45,.78)",
      accent: "#5be3ff",
      accentSoft: "rgba(91,227,255,.18)",
      glow: "rgba(91,227,255,.22)"
    }
  },
  {
    id: "minimal",
    label: "Dark",
    layout: "horizontal",
    author: "DeDomeD",
    description: "Reduziertes dunkles Erscheinungsbild für die Match-Ansicht.",
    catalogPreset: true,
    savedAt: 1,
    preview: {
      bg: "linear-gradient(180deg, #0b0f15 0%, #121821 100%)",
      panel: "rgba(17,24,39,.86)",
      accent: "#d6e4ff",
      accentSoft: "rgba(214,228,255,.12)",
      glow: "rgba(214,228,255,.16)"
    }
  },
  {
    id: "mrjames-ad-template",
    label: "AD Template (MrJames)",
    layout: "horizontal",
    author: "MrJames",
    description: "Stylebot-Port „AD Template“ (MrJames) — im Extension-Bundle.",
    catalogPreset: true,
    stylebotImport: true,
    savedAt: 5,
    preview: {
      bg: "radial-gradient(120% 90% at 50% 0%, rgba(120,0,0,.9), rgba(0,0,0,.95))",
      panel: "rgba(0,0,0,.55)",
      accent: "#ff4a3a",
      accentSoft: "rgba(255,74,58,.28)",
      glow: "rgba(255,60,40,.4)"
    }
  }
];

function normalizeLayout(raw: unknown): ThemeLayout {
  return String(raw || "").toLowerCase() === "vertical" ? "vertical" : "horizontal";
}

function parseJsonIdList(raw: unknown) {
  try {
    const arr = JSON.parse(String(raw || "[]"));
    if (!Array.isArray(arr)) return [] as string[];
    const seen = new Set<string>();
    return arr
      .map((x) => String(x || "").trim().toLowerCase())
      .filter((id) => {
        if (!id || seen.has(id)) return false;
        seen.add(id);
        return true;
      })
      .map((id) => (id === "tools-glass" ? "stream-glass" : id));
  } catch {
    return [];
  }
}

function getCommunityFavorites(settings: Record<string, unknown>) {
  return parseJsonIdList(settings.websiteCommunityFavorites);
}

function parseCustomThemes(raw: unknown, listLayout: ThemeLayout): RawTheme[] {
  try {
    const arr = JSON.parse(String(raw || "[]"));
    if (!Array.isArray(arr)) return [];
    return arr
      .filter((x) => x && typeof x === "object")
      .map((x) => {
        const o = x as Record<string, unknown>;
        const layout = normalizeLayout(
          o.layout != null && String(o.layout).trim() !== "" ? o.layout : listLayout
        );
        const id = String(o.id || "").toLowerCase();
        if (!id) return null;
        const pv = o.preview && typeof o.preview === "object" ? (o.preview as ThemePreview) : {};
        return {
          id,
          label: String(o.label || o.name || id).trim() || id,
          layout,
          description: String(o.description || "").trim() || "Im Theme-Builder gespeichert.",
          author: String(o.author || o.sourceName || "Lokal").trim() || "Lokal",
          sourceName: String(o.sourceName || "").trim(),
          preview: pv,
          galleryScreenshot: String(o.galleryScreenshot || "").trim(),
          galleryScreenshotRef: String(o.galleryScreenshotRef || "").trim(),
          stylebotGalleryThumbUrl: String(o.stylebotGalleryThumbUrl || o.stylebotThumbUrl || "").trim(),
          stylebotPackUrl: String(o.stylebotPackUrl || o.sourceUrl || "").trim(),
          sourceUrl: String(o.sourceUrl || o.stylebotPackUrl || "").trim(),
          css: String(o.css || "").trim(),
          builderData:
            o.builderData && typeof o.builderData === "object"
              ? (o.builderData as Record<string, unknown>)
              : undefined,
          backgroundImageDataMatch: String(o.backgroundImageDataMatch || "").trim(),
          savedAt: Number.isFinite(Number(o.savedAt)) ? Number(o.savedAt) : 0,
          localSaved: true,
          stylebotImport: !!o.stylebotImport
        } satisfies RawTheme;
      })
      .filter((t): t is RawTheme => !!t);
  } catch {
    return [];
  }
}

function parseTobyleifCatalogRows(settings: Record<string, unknown>): TobyleifCatalogRow[] {
  try {
    const raw = String(settings.websiteThemeTobyleifCatalogRemoteJson || "").trim();
    if (!raw) return EMBEDDED_TOBYLEIF_CATALOG;
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr) || !arr.length) return EMBEDDED_TOBYLEIF_CATALOG;
    return arr
      .filter((r) => r && typeof r === "object" && String((r as TobyleifCatalogRow).file || "").trim())
      .map((r) => {
        const row = r as TobyleifCatalogRow;
        return {
          file: String(row.file).trim(),
          layout: normalizeLayout(row.layout),
          name: String(row.name || row.file).trim(),
          thumb: row.thumb,
          preview: row.preview
        };
      });
  } catch {
    return EMBEDDED_TOBYLEIF_CATALOG;
  }
}

function parseLiveThumbMap(settings: Record<string, unknown>) {
  try {
    const raw = String(settings.websiteThemeTobyleifLiveThumbByIdJson || "{}").trim();
    const obj = JSON.parse(raw);
    return obj && typeof obj === "object" ? (obj as Record<string, { ref?: string }>) : {};
  } catch {
    return {};
  }
}

function tobyleifPreviewForName(name: string): ThemePreview {
  const n = name.toLowerCase();
  if (/\bweiss\b|weiß/.test(n)) {
    return {
      bg: "linear-gradient(145deg, #eef2f7 0%, #d8e0ea 42%, #c5d0de 100%)",
      panel: "rgba(248, 250, 252, 0.82)",
      accent: "#1e293b",
      accentSoft: "rgba(30, 41, 59, 0.18)",
      glow: "rgba(255, 255, 255, 0.45)"
    };
  }
  if (/\bschwarz\b/.test(n) || /\bblack\b/.test(n) || n.includes("black")) {
    return {
      bg: "linear-gradient(155deg, #0a0c10 0%, #151922 55%, #1f2633 100%)",
      panel: "rgba(12, 16, 24, 0.82)",
      accent: "#94a3b8",
      accentSoft: "rgba(148, 163, 184, 0.2)",
      glow: "rgba(148, 163, 184, 0.25)"
    };
  }
  return {
    bg: "linear-gradient(150deg, #0d1524 0%, #16243a 52%, #1f3350 100%)",
    panel: "rgba(11, 18, 28, 0.78)",
    accent: "#19c7ff",
    accentSoft: "rgba(25, 199, 255, 0.18)",
    glow: "rgba(25, 199, 255, 0.22)"
  };
}

function tobyleifThemes(settings: Record<string, unknown>): RawTheme[] {
  const liveMap = parseLiveThumbMap(settings);
  const base = TOBYLEIF_STYLEBOT_BASE.replace(/\/?$/, "/");
  const out: RawTheme[] = [];
  let idx = 0;
  for (const row of parseTobyleifCatalogRows(settings)) {
    const file = String(row.file || "").trim();
    if (!file) continue;
    const slug = file
      .replace(/\.json$/i, "")
      .replace(/[^a-z0-9]+/gi, "-")
      .replace(/^-+|-+$/g, "")
      .toLowerCase() || "pack";
    const id = `tobyleif-${slug}`;
    const liveRef = String(liveMap[id]?.ref || "").trim();
    const packUrl = /^https?:\/\//i.test(file) ? file.trim() : `${base}${file.replace(/^\//, "")}`;
    out.push({
      id,
      label: String(row.name || slug).trim() || slug,
      layout: normalizeLayout(row.layout),
      author: "tobyleif",
      description: "Stylebot-Paket von tobyleif.com/autodarts (JSON).",
      preview: row.preview && Object.keys(row.preview).length
        ? row.preview
        : tobyleifPreviewForName(String(row.name || "")),
      stylebotGalleryThumbUrl: String(row.thumb || "").trim(),
      stylebotPackUrl: packUrl,
      galleryScreenshotRef: liveRef,
      savedAt: 1000 + idx,
      stylebotImport: true
    });
    idx += 1;
  }
  return out;
}

export function getCommunityThemes(settings: Record<string, unknown>): RawTheme[] {
  const locals = [
    ...parseCustomThemes(settings.websiteCustomThemesHorizontal, "horizontal"),
    ...parseCustomThemes(settings.websiteCustomThemesVertical, "vertical")
  ];
  const byId = new Map<string, RawTheme>();
  for (const t of BUILTIN_PRESETS) byId.set(t.id, t);
  for (const t of tobyleifThemes(settings)) byId.set(t.id, t);
  for (const t of locals) byId.set(t.id, t);
  return Array.from(byId.values());
}

function isUserBuilderTheme(t: RawTheme) {
  return !!(t.localSaved && !t.stylebotImport && !t.catalogPreset);
}

function isThemeActive(theme: RawTheme, settings: Record<string, unknown>) {
  const layout = normalizeLayout(settings.websiteLayout);
  const active = String(settings.websiteTheme || "").toLowerCase();
  return layout === theme.layout && active === theme.id;
}

function toGalleryCard(theme: RawTheme, settings: Record<string, unknown>): GalleryThemeCard {
  const pv = theme.preview || {};
  const thumb = String(theme.stylebotGalleryThumbUrl || "").trim();
  const shot = String(theme.galleryScreenshot || "").trim();
  const desc =
    String(theme.description || "").trim() ||
    String(theme.author || "").trim() ||
    "";
  let previewImageUrl = "";
  if (thumb.startsWith("http://") || thumb.startsWith("https://")) previewImageUrl = thumb;
  else if (shot.startsWith("data:image/") && shot.length < 52000) previewImageUrl = shot;
  const bgMatch = String(theme.backgroundImageDataMatch || "").trim();
  let backgroundImageUrl = "";
  if (bgMatch.startsWith("data:image/") || bgMatch.startsWith("http://") || bgMatch.startsWith("https://")) {
    backgroundImageUrl = bgMatch;
  }
  return {
    id: theme.id,
    label: theme.label || theme.id,
    layout: theme.layout,
    description: desc.slice(0, 160),
    previewBg: String(pv.bg || "linear-gradient(180deg, #16243a 0%, #0b0f15 100%)"),
    previewPanel: String(pv.panel || "rgba(17,24,39,.86)"),
    previewAccent: String(pv.accent || "#19c7ff"),
    previewAccentSoft: String(pv.accentSoft || "rgba(25,199,255,.18)"),
    previewGlow: String(pv.glow || "rgba(25,199,255,.22)"),
    previewImageUrl,
    backgroundImageUrl,
    previewImageRef: String(theme.galleryScreenshotRef || "").trim(),
    stylebotThumbUrl: thumb,
    stylebotPackUrl: String(theme.stylebotPackUrl || "").trim(),
    active: isThemeActive(theme, settings),
    favorite: getCommunityFavorites(settings).includes(theme.id)
  };
}

function sortCommunityCards(themes: RawTheme[], settings: Record<string, unknown>) {
  const fav = new Set(getCommunityFavorites(settings));
  return [ ...themes ].sort((a, b) => {
    const aOwn = isUserBuilderTheme(a) ? 1 : 0;
    const bOwn = isUserBuilderTheme(b) ? 1 : 0;
    if (aOwn !== bOwn) return bOwn - aOwn;
    const aFav = fav.has(a.id) ? 1 : 0;
    const bFav = fav.has(b.id) ? 1 : 0;
    if (aFav !== bFav) return bFav - aFav;
    const aT = Number(a.savedAt) || 0;
    const bT = Number(b.savedAt) || 0;
    if (a.localSaved && b.localSaved && aT !== bT) return bT - aT;
    return String(a.label).localeCompare(String(b.label));
  });
}

export async function findCommunityTheme(themeId: string, settings?: Record<string, unknown>) {
  const st = settings ?? (await loadAdmThemesSettings());
  const id = String(themeId || "").trim().toLowerCase();
  if (!id) return null;
  return getCommunityThemes(st).find((t) => t.id === id) ?? null;
}

/** Alle Galerie-Themes wie in ADM (HUE, Dark, MrJames, Tobyleif, eigene Builder-Themes). */
export async function getAdmGalleryCards(settings?: Record<string, unknown>) {
  const st = settings ?? await loadAdmThemesSettings();
  const themes = sortCommunityCards(getCommunityThemes(st), st);
  return themes.map((t) => toGalleryCard(t, st));
}
