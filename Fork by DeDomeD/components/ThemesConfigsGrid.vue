<template>
  <div class="space-y-4">
    <div class="adt-container">
      <p class="text-sm text-white/70">
        Schalte ein Built-in-Theme ein — es wird auf
        <strong class="text-white/90">play.autodarts.io</strong> angewendet (nicht auf dieser Tools-Seite).
        Pro Layout ist jeweils nur ein Theme aktiv.
      </p>
    </div>

    <div class="grid grid-cols-1 gap-5 lg:grid-cols-2">
      <ThemeConfigCard
        v-for="tile in tiles"
        :key="`${tile.layout}-${tile.id}`"
        :tile="tile"
        :settings="settings"
        @changed="reloadSettings"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import ThemeConfigCard from "@dedomed/components/ThemeConfigCard.vue";
import { loadAdmThemesSettings } from "@dedomed/lib/admThemesSettings";
import { THEME_CONFIG_TILES } from "@dedomed/lib/themeConfigCatalog";

const tiles = THEME_CONFIG_TILES;
const settings = ref<Record<string, unknown>>({});

async function reloadSettings() {
  settings.value = await loadAdmThemesSettings();
}

function onMessage(ev: MessageEvent) {
  if (ev.data?.type === "adm-themes-changed") void reloadSettings();
}

onMounted(async () => {
  window.addEventListener("message", onMessage);
  browser.storage.onChanged.addListener(onStorageChanged);
  await reloadSettings();
});

onBeforeUnmount(() => {
  window.removeEventListener("message", onMessage);
  browser.storage.onChanged.removeListener(onStorageChanged);
});

function onStorageChanged(
  changes: Record<string, browser.storage.StorageChange>,
  area: string
) {
  if (area !== "local" || !changes.settings) return;
  void reloadSettings();
}
</script>
