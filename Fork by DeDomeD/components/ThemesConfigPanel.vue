<template>
  <div class="contents">
    <ThemesActionCard
      title="Theme Builder"
      description="Startet den Builder auf der Match-Seite, um eigene Layouts zu erstellen und zu speichern."
      preview-bg="linear-gradient(135deg, #1a2744 0%, #2d4a7a 50%, #1e3a5f 100%)"
    >
      <template #actions>
        <AppButton
          type="success"
          @click="startBuilder"
        >
          Builder starten
        </AppButton>
      </template>
    </ThemesActionCard>

    <ThemesActionCard
      title="Hintergrundbild"
      description="Eigene Bilder für Spielansicht und Menü — Cover, Contain oder Auto."
      preview-bg="linear-gradient(180deg, #0f172a 0%, #334155 100%)"
    >
      <template #actions>
        <AppButton @click="bgExpanded = !bgExpanded">
          {{ bgExpanded ? "Einstellungen ausblenden" : "Einstellungen anzeigen" }}
        </AppButton>
      </template>
      <template
        v-if="bgExpanded"
        #body
      >
        <iframe
          class="mt-4 block h-[420px] w-full rounded-md border border-white/10 bg-black/20"
          :src="bgIframeSrc"
          title="Hintergrundbild-Einstellungen"
        />
      </template>
    </ThemesActionCard>

    <ThemesActionCard
      title="Builder-Theme importieren"
      description="Importiert .adm-builder-theme.json oder ältere .autodarts-theme.json aus dem Theme-Builder."
      preview-bg="linear-gradient(160deg, #1e293b, #0f766e)"
    >
      <template #actions>
        <input
          ref="importInput"
          type="file"
          accept=".json,.adm-builder-theme.json,application/json"
          class="hidden"
          @change="onImportFile"
        >
        <AppButton @click="importInput?.click()">
          Datei wählen …
        </AppButton>
      </template>
    </ThemesActionCard>

    <ThemesActionCard
      title="Alles zurücksetzen"
      description="Classic (horizontal), keine Hintergründe, Builder und Glow-Defaults — Galerie-Themes bleiben."
      preview-bg="linear-gradient(180deg, #2f3f8d 0%, #245aa3 100%)"
    >
      <template #actions>
        <AppButton
          type="danger"
          @click="onReset"
        >
          Zurücksetzen
        </AppButton>
      </template>
    </ThemesActionCard>
  </div>
</template>

<script setup lang="ts">
import { ref } from "vue";
import AppButton from "@/components/AppButton.vue";
import ThemesActionCard from "@dedomed/components/ThemesActionCard.vue";
import {
  bridgeImportBuilderText,
  bridgeResetAll,
  bridgeStartBuilder
} from "@dedomed/lib/admThemesBridge";

const importInput = ref<HTMLInputElement | null>(null);
const bgExpanded = ref(false);
const bgIframeSrc = `${browser.runtime.getURL("themes-panel.html")}?mode=config`;

async function startBuilder() {
  await bridgeStartBuilder();
}

async function onReset() {
  if (!window.confirm("Theme-Einstellungen wirklich zurücksetzen?")) return;
  await bridgeResetAll();
}

async function onImportFile(ev: Event) {
  const input = ev.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = "";
  if (!file) return;
  try {
    const text = await file.text();
    await bridgeImportBuilderText(text);
  } catch (e) {
    window.alert(String((e as Error)?.message || e));
  }
}
</script>
