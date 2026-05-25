/** Themes-Einstellungen (chrome.storage.local.settings, ADM-Format). */

const STORAGE_KEY = "settings";

const THEMES_DEFAULTS: Record<string, unknown> = {
  themesEnabled: false,
  websiteDesignEnabled: false,
  websiteThemeApplyActive: false,
  installedModules: [],
  websiteLayout: "horizontal",
  websiteTheme: "",
  websiteArenaPrimaryHue: 210,
  websiteArenaSecondaryHue: 155,
  websiteArenaTertiaryHue: 125,
  websiteDartboardGlowEnabled: true,
  websiteThemeBuilderEnabled: false,
  websiteThemeBuilderData: "{}",
  websiteCustomThemesHorizontal: "[]",
  websiteCustomThemesVertical: "[]",
  websiteCommunityFavorites: "[]",
  websiteFavoriteBubbleEnabled: false,
  websiteFavoriteRandomOnNewGame: false,
  websiteThemeBuilderTargets: "[]",
  websiteBackgroundImageData: "",
  websiteBackgroundImageDataMatch: "",
  websiteBackgroundImageDataMenu: "",
  websiteBackgroundSize: "cover",
  websiteHideLeftMenuByDefault: false,
  websiteThemeTobyleifAutoUpdate: false,
  websiteThemeTobyleifCatalogRemoteJson: "",
  websiteThemeTobyleifCatalogMetaJson: "{}",
  websiteThemeTobyleifLiveThumbByIdJson: "{}"
};

function mergeThemesDefaults(raw: Record<string, unknown> | null | undefined) {
  const base = { ...THEMES_DEFAULTS, ...(raw || {}) };
  base.websiteHideLeftMenuByDefault = false;
  if (base.websiteThemeApplyActive !== true) {
    base.websiteThemeApplyActive = false;
    base.themesEnabled = false;
    base.websiteDesignEnabled = false;
  }
  return base;
}

export async function loadAdmThemesSettings(): Promise<Record<string, unknown>> {
  const items = await browser.storage.local.get(STORAGE_KEY);
  const raw = items[STORAGE_KEY];
  if (!raw || typeof raw !== "object") {
    return mergeThemesDefaults({});
  }
  return mergeThemesDefaults(raw as Record<string, unknown>);
}

export async function saveAdmThemesPartial(partial: Record<string, unknown>) {
  const current = await loadAdmThemesSettings();
  const next = mergeThemesDefaults({ ...current, ...partial });
  next.websiteHideLeftMenuByDefault = false;
  await browser.storage.local.set({ [STORAGE_KEY]: next });
  return next;
}

/** Theme wirkt auf play.autodarts.io nur nach Auswahl in der Galerie. */
export function isThemesWebsiteApplyActive(settings: Record<string, unknown>) {
  if (settings.websiteThemeApplyActive !== true) return false;
  const theme = String(settings.websiteTheme || "").trim();
  return theme.length > 0;
}
