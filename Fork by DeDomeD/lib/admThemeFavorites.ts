import { loadAdmThemesSettings, saveAdmThemesPartial } from "@dedomed/lib/admThemesSettings";

function parseFavoriteIds(raw: unknown) {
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

export async function toggleThemeFavorite(themeId: string) {
  const settings = await loadAdmThemesSettings();
  const id = String(themeId || "").trim().toLowerCase();
  if (!id) return;
  const current = parseFavoriteIds(settings.websiteCommunityFavorites);
  const next = current.includes(id) ? current.filter((x) => x !== id) : [id, ...current];
  await saveAdmThemesPartial({ websiteCommunityFavorites: JSON.stringify(next) });
}
