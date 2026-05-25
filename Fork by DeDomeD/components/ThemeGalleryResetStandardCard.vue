<template>
  <div class="lg:col-span-2">
    <ThemesActionCard
      title="Theme auf Standard zurücksetzen"
      description="Deaktiviert das aktive Galerie-Theme auf play.autodarts.io — zurück zum Classic-Layout ohne Custom-Styling."
      preview-bg="linear-gradient(135deg, #1e293b 0%, #475569 45%, #0f172a 100%)"
    >
      <template #actions>
        <AppButton
          type="danger"
          :disabled="!hasActiveTheme || resetting"
          @click="onReset"
        >
          {{ resetting ? "Wird zurückgesetzt…" : "Zurücksetzen" }}
        </AppButton>
      </template>
    </ThemesActionCard>
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";
import AppButton from "@/components/AppButton.vue";
import ThemesActionCard from "@dedomed/components/ThemesActionCard.vue";
import { clearThemeFromTools } from "@dedomed/lib/admThemeApplyClient";
import { isThemesWebsiteApplyActive, loadAdmThemesSettings } from "@dedomed/lib/admThemesSettings";

const emit = defineEmits<{
  changed: [];
}>();

const hasActiveTheme = ref(false);
const resetting = ref(false);

async function refresh() {
  const settings = await loadAdmThemesSettings();
  hasActiveTheme.value = isThemesWebsiteApplyActive(settings);
}

async function onReset() {
  if (!hasActiveTheme.value || resetting.value) return;
  resetting.value = true;
  try {
    await clearThemeFromTools();
    window.postMessage({ type: "adm-themes-changed" }, "*");
    emit("changed");
  } catch (e) {
    window.alert(String((e as Error)?.message || e));
  } finally {
    resetting.value = false;
    await refresh();
  }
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
