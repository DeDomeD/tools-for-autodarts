<template>
  <div class="space-y-5">
    <p
      v-if="activeThemeLabel"
      class="text-sm text-emerald-300/90"
    >
      Aktiv auf der Website: <strong>{{ activeThemeLabel }}</strong>
      ({{ activeLayoutLabel }})
    </p>

    <AppTabs
      v-model="subTab"
      :tabs="subTabs"
    />

    <ThemesGalleryGrid v-show="subTab === 0" />

    <div
      v-show="subTab === 1"
      class="grid grid-cols-1 gap-5 lg:grid-cols-2"
    >
      <FavoriteThemesIngameCard />
      <ThemesConfigPanel />
    </div>
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";
import AppTabs from "@/components/AppTabs.vue";
import FavoriteThemesIngameCard from "@dedomed/components/FavoriteThemesIngameCard.vue";
import ThemesConfigPanel from "@dedomed/components/ThemesConfigPanel.vue";
import ThemesGalleryGrid from "@dedomed/components/ThemesGalleryGrid.vue";
import { isThemesWebsiteApplyActive, loadAdmThemesSettings } from "@dedomed/lib/admThemesSettings";

const subTabs = [ "Theme Galerie", "Config" ];
const subTab = useStorage("adt:themes-sub-tab", 0);

const activeThemeLabel = ref("");
const activeLayoutLabel = ref("");

function updateLabels(settings: Record<string, unknown>) {
  if (!isThemesWebsiteApplyActive(settings)) {
    activeThemeLabel.value = "";
    activeLayoutLabel.value = "";
    return;
  }
  activeThemeLabel.value = String(settings.websiteTheme || "");
  activeLayoutLabel.value = String(settings.websiteLayout || "horizontal") === "vertical"
    ? "Vertikal"
    : "Horizontal";
}

function onMessage(ev: MessageEvent) {
  if (ev.data?.type !== "adm-themes-changed") return;
  void loadAdmThemesSettings().then(updateLabels);
}

onMounted(async () => {
  window.addEventListener("message", onMessage);
  updateLabels(await loadAdmThemesSettings());
});

onBeforeUnmount(() => {
  window.removeEventListener("message", onMessage);
});
</script>
