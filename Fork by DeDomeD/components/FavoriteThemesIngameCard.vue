<template>
  <ThemesActionCard
    title="Favoriten ingame"
    description="Zeigt deine ★-Favoriten als Pinsel-Button oben im Spiel — schnell Themes wechseln ohne Tools zu öffnen."
    preview-bg="radial-gradient(120% 90% at 70% 20%, rgba(56,189,248,.35), rgba(15,23,42,.95))"
  >
    <template #actions>
      <AppToggle
        :model-value="enabled"
        @update:model-value="onToggle"
      />
    </template>
  </ThemesActionCard>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";
import AppToggle from "@/components/AppToggle.vue";
import ThemesActionCard from "@dedomed/components/ThemesActionCard.vue";
import { loadAdmThemesSettings, saveAdmThemesPartial } from "@dedomed/lib/admThemesSettings";

const enabled = ref(false);

async function refresh() {
  const settings = await loadAdmThemesSettings();
  enabled.value = settings.websiteFavoriteBubbleEnabled === true;
}

async function onToggle(next: boolean) {
  enabled.value = next;
  await saveAdmThemesPartial({ websiteFavoriteBubbleEnabled: next });
  window.postMessage({ type: "adm-themes-changed" }, "*");
}

function onMessage(ev: MessageEvent) {
  if (ev.data?.type !== "adm-themes-changed") return;
  void refresh();
}

onMounted(() => {
  window.addEventListener("message", onMessage);
  void refresh();
});

onBeforeUnmount(() => {
  window.removeEventListener("message", onMessage);
});
</script>
