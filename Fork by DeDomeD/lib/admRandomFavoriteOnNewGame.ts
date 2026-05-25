import { applyGalleryThemeFromTools } from "@dedomed/lib/admThemeApplyClient";
import { getAdmGalleryCards } from "@dedomed/lib/admGalleryCards";
import { loadAdmThemesSettings } from "@dedomed/lib/admThemesSettings";
import { AutodartsToolsGameData } from "@/utils/game-data-storage";

const WATCH_KEY = "__admRandomFavOnNewGameWatch";

let lastMatchId = "";

function pickRandomFavorite() {
  return Math.random();
}

export function setupRandomFavoriteOnNewGameWatch() {
  const w = window as Window & { [WATCH_KEY]?: boolean };
  if (w[WATCH_KEY]) return;
  w[WATCH_KEY] = true;

  AutodartsToolsGameData.watch(async (gameData) => {
    const settings = await loadAdmThemesSettings();
    if (settings.websiteFavoriteBubbleEnabled !== true) return;
    if (settings.websiteFavoriteRandomOnNewGame !== true) return;

    const matchId = String(gameData?.match?.id || "").trim();
    if (!matchId || matchId === lastMatchId) return;
    lastMatchId = matchId;

    const favorites = (await getAdmGalleryCards(settings)).filter((c) => c.favorite);
    if (!favorites.length) return;

    const idx = Math.floor(pickRandomFavorite() * favorites.length);
    const pick = favorites[idx];
    if (!pick) return;

    try {
      await applyGalleryThemeFromTools(pick.id, pick.layout, { skipTabReload: true });
      sessionStorage.setItem("adm.ingame.selectedFavoriteTheme", `${pick.layout}:${pick.id}`);
    } catch (e) {
      console.warn("[adm-fav-themes] random apply failed:", e);
    }
  });
}

export function resetRandomFavoriteMatchTracker() {
  lastMatchId = "";
}
