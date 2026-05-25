<template>
  <div
    v-if="featureEnabled && popoverOpen && anchorRect"
    class="pointer-events-none fixed z-[9999] font-sans"
    :style="popoverStyle"
  >
    <OnClickOutside
      @trigger="closePopover"
      class="pointer-events-auto flex max-w-[min(92vw,36rem)] items-center gap-2 overflow-visible rounded-md border border-white/10 bg-[var(--chakra-colors-gray-700)]/95 p-2 shadow-lg backdrop-blur-sm"
    >
      <!-- Standard: kein Theme -->
      <div
        class="relative size-10 shrink-0"
        @mouseenter="hoveredKey = '__standard__'"
        @mouseleave="hoveredKey = null"
      >
        <button
          type="button"
          class="flex size-10 items-center justify-center rounded-md border-2 transition-[border-color] hover:border-white/40"
          :class="!selectedKey ? 'border-cyan-400 ring-1 ring-cyan-400/50' : 'border-white/20'"
          title="Standard (kein Theme)"
          :disabled="applyingKey === '__standard__'"
          @click="applyStandard"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            class="text-white/80"
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="9" />
            <path d="M8 8l8 8" />
          </svg>
        </button>
        <div
          v-if="hoveredKey === '__standard__'"
          class="pointer-events-none absolute left-1/2 top-[calc(100%+6px)] z-20 -translate-x-1/2 whitespace-nowrap rounded-md border border-white/20 bg-gray-900 px-2 py-1 text-[11px] font-medium text-white shadow-lg"
        >
          Standard
        </div>
      </div>

      <div
        v-for="item in favorites"
        :key="themeKey(item)"
        class="relative size-10 shrink-0"
        @mouseenter="hoveredKey = themeKey(item)"
        @mouseleave="hoveredKey = null"
      >
        <button
          type="button"
          class="relative size-10 overflow-hidden rounded-md border-2 transition-[border-color] hover:border-white/40"
          :class="isSelected(item) ? 'border-cyan-400 ring-1 ring-cyan-400/50' : 'border-white/20'"
          :disabled="applyingKey === themeKey(item)"
          @click="applyFavorite(item)"
        >
          <div
            class="absolute inset-0 bg-cover bg-center"
            :style="tileBgStyle(item)"
          />
          <img
            v-if="item.foregroundSrc"
            :src="item.foregroundSrc"
            alt=""
            class="relative z-[1] size-full object-cover object-center opacity-90"
            referrerpolicy="no-referrer"
          >
        </button>
        <div
          v-if="hoveredKey === themeKey(item)"
          class="pointer-events-none absolute left-1/2 top-[calc(100%+6px)] z-20 max-w-[9rem] -translate-x-1/2 rounded-md border border-white/20 bg-gray-900 px-2 py-1 text-center text-[11px] font-medium leading-snug text-white shadow-lg"
        >
          <span class="block truncate">{{ item.label }}</span>
        </div>
      </div>

      <!-- Zufall bei neuem Spiel -->
      <div
        class="relative size-10 shrink-0"
        @mouseenter="hoveredKey = '__random__'"
        @mouseleave="hoveredKey = null"
      >
        <button
          type="button"
          class="flex size-10 items-center justify-center rounded-md border-2 transition-[border-color] hover:border-white/40"
          :class="randomOnNewGame ? 'border-amber-400 ring-1 ring-amber-400/50' : 'border-white/20'"
          title="Zufälliges Favoriten-Theme bei jedem neuen Spiel"
          @click="toggleRandomOnNewGame"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            class="text-white/80"
            aria-hidden="true"
          >
            <path d="M16 3h5v5M4 20 21 16M21 3l-7 7M3 21l7-7M14 14l6 6M4 4l6 6" />
          </svg>
        </button>
        <div
          v-if="hoveredKey === '__random__'"
          class="pointer-events-none absolute left-1/2 top-[calc(100%+6px)] z-20 max-w-[10rem] -translate-x-1/2 rounded-md border border-white/20 bg-gray-900 px-2 py-1 text-center text-[11px] font-medium leading-snug text-white shadow-lg"
        >
          Zufall pro Spiel
        </div>
      </div>

      <p
        v-if="!favorites.length"
        class="px-2 text-xs text-white/60"
      >
        Keine Favoriten — in Tools → Themes mit ★ markieren
      </p>
    </OnClickOutside>
  </div>
</template>

<script setup lang="ts">
import { OnClickOutside } from "@vueuse/components";
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import {
  ADT_FAV_THEMES_BUTTON_ID,
  ensureFavoriteThemesGameButton,
  registerFavoriteThemesToggle,
  startFavoriteThemesButtonWatcher
} from "@dedomed/lib/admFavoriteThemesGameButton";
import { getAdmGalleryCards } from "@dedomed/lib/admGalleryCards";
import { resolveGalleryCardPreview } from "@dedomed/lib/admGalleryPreview";
import { applyGalleryThemeFromTools, clearThemeFromTools } from "@dedomed/lib/admThemeApplyClient";
import { loadAdmThemesSettings, saveAdmThemesPartial } from "@dedomed/lib/admThemesSettings";
import type { GalleryThemeCard } from "@dedomed/lib/galleryThemeCard";

type FavoriteItem = GalleryThemeCard & {
  foregroundSrc: string;
  backgroundSrc: string;
};

const SELECTED_STORAGE_KEY = "adm.ingame.selectedFavoriteTheme";

const featureEnabled = ref(false);
const popoverOpen = ref(false);
const favorites = ref<FavoriteItem[]>([]);
const applyingKey = ref("");
const hoveredKey = ref<string | null>(null);
const selectedKey = ref<string | null>(null);
const randomOnNewGame = ref(false);
const anchorRect = ref<DOMRect | null>(null);

let unregisterToggle: (() => void) | null = null;
let buttonHandle: { setActive: (active: boolean) => void } | null = null;
let positionTimer: ReturnType<typeof setInterval> | null = null;
let storageReloadTimer: ReturnType<typeof setTimeout> | null = null;

const popoverStyle = computed(() => {
  const r = anchorRect.value;
  if (!r) return {};
  return {
    top: `${Math.round(r.bottom + 6)}px`,
    left: `${Math.round(r.left)}px`
  };
});

function themeKey(item: { layout: string; id: string }) {
  return `${item.layout}:${item.id}`;
}

function readStoredSelection(): string | null {
  try {
    const v = sessionStorage.getItem(SELECTED_STORAGE_KEY);
    return v && v.includes(":") ? v : null;
  } catch {
    return null;
  }
}

function storeSelection(key: string | null) {
  selectedKey.value = key;
  try {
    if (key) sessionStorage.setItem(SELECTED_STORAGE_KEY, key);
    else sessionStorage.removeItem(SELECTED_STORAGE_KEY);
  } catch {
    /* ignore */
  }
}

function isSelected(item: FavoriteItem) {
  const key = themeKey(item);
  if (selectedKey.value) return selectedKey.value === key;
  return item.active;
}

function tileBgStyle(item: FavoriteItem) {
  if (item.backgroundSrc) {
    return {
      backgroundImage: `url("${item.backgroundSrc.replace(/"/g, "%22")}")`,
      backgroundSize: "cover",
      backgroundPosition: "center"
    };
  }
  return { background: item.previewBg };
}

function updateAnchorRect() {
  const btn = document.getElementById(ADT_FAV_THEMES_BUTTON_ID);
  anchorRect.value = btn ? btn.getBoundingClientRect() : null;
}

async function resolveFavoriteItem(card: GalleryThemeCard): Promise<FavoriteItem> {
  const preview = await resolveGalleryCardPreview(card);
  return {
    ...card,
    foregroundSrc: preview.foregroundSrc,
    backgroundSrc: preview.backgroundSrc
  };
}

async function reloadFavorites() {
  const settings = await loadAdmThemesSettings();
  featureEnabled.value = settings.websiteFavoriteBubbleEnabled === true;
  randomOnNewGame.value = settings.websiteFavoriteRandomOnNewGame === true;

  if (!featureEnabled.value) {
    favorites.value = [];
    closePopover();
    return;
  }

  const cards = await getAdmGalleryCards(settings);
  const favCards = cards.filter((c) => c.favorite);
  favorites.value = await Promise.all(favCards.map((c) => resolveFavoriteItem(c)));

  const stored = readStoredSelection();
  if (stored) selectedKey.value = stored;
  else if (!isThemesActive(settings)) selectedKey.value = null;
  else {
    const activeFromSettings = favorites.value.find((f) => f.active);
    if (activeFromSettings) storeSelection(themeKey(activeFromSettings));
  }

  startFavoriteThemesButtonWatcher();
  buttonHandle = await ensureFavoriteThemesGameButton();
  updateAnchorRect();
}

function isThemesActive(settings: Record<string, unknown>) {
  return settings.websiteThemeApplyActive === true && String(settings.websiteTheme || "").trim().length > 0;
}

function closePopover() {
  popoverOpen.value = false;
  buttonHandle?.setActive(false);
}

function togglePopover() {
  if (!featureEnabled.value) return;
  popoverOpen.value = !popoverOpen.value;
  buttonHandle?.setActive(popoverOpen.value);
  if (popoverOpen.value) {
    void reloadFavorites();
    updateAnchorRect();
  }
}

async function applyStandard() {
  if (applyingKey.value) return;
  applyingKey.value = "__standard__";
  storeSelection(null);
  try {
    await clearThemeFromTools({ skipTabReload: true });
  } catch (e) {
    console.warn("[adm-fav-themes] clear failed:", e);
  } finally {
    applyingKey.value = "";
    closePopover();
  }
}

async function applyFavorite(item: FavoriteItem) {
  const key = themeKey(item);
  if (applyingKey.value) return;
  applyingKey.value = key;
  storeSelection(key);

  favorites.value = favorites.value.map((f) => ({
    ...f,
    active: themeKey(f) === key
  }));

  try {
    await applyGalleryThemeFromTools(item.id, item.layout, { skipTabReload: true });
  } catch (e) {
    console.warn("[adm-fav-themes] apply failed:", e);
  } finally {
    applyingKey.value = "";
    closePopover();
  }
}

async function toggleRandomOnNewGame() {
  const next = !randomOnNewGame.value;
  randomOnNewGame.value = next;
  await saveAdmThemesPartial({ websiteFavoriteRandomOnNewGame: next });
}

function onStorageChanged(
  changes: Record<string, browser.storage.StorageChange>,
  area: string
) {
  if (area !== "local" || !changes.settings) return;
  if (applyingKey.value) return;
  if (storageReloadTimer) clearTimeout(storageReloadTimer);
  storageReloadTimer = setTimeout(() => {
    storageReloadTimer = null;
    void reloadFavorites();
  }, 400);
}

function startPositionWatch() {
  stopPositionWatch();
  positionTimer = setInterval(() => {
    if (popoverOpen.value) updateAnchorRect();
  }, 200);
}

function stopPositionWatch() {
  if (positionTimer) clearInterval(positionTimer);
  positionTimer = null;
}

watch(popoverOpen, (open) => {
  if (open) startPositionWatch();
  else stopPositionWatch();
});

onMounted(() => {
  if (!selectedKey.value) selectedKey.value = readStoredSelection();

  unregisterToggle = registerFavoriteThemesToggle(togglePopover);
  void reloadFavorites();

  browser.storage.onChanged.addListener(onStorageChanged);
});

onBeforeUnmount(() => {
  browser.storage.onChanged.removeListener(onStorageChanged);
  unregisterToggle?.();
  unregisterToggle = null;
  stopPositionWatch();
  if (storageReloadTimer) clearTimeout(storageReloadTimer);
});
</script>
