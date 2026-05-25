<template>
  <div
    class="adt-container h-56 transition-transform hover:-translate-y-0.5"
    data-feature-index="themes-config"
  >
    <div class="relative z-10 flex h-full flex-col justify-between">
      <div>
        <h3 class="mb-1 flex items-center font-bold uppercase">
          {{ tile.label }}
          <span
            class="ml-2 rounded px-1.5 py-0.5 text-[10px] font-semibold normal-case tracking-normal text-white/50"
          >
            {{ layoutLabel }}
          </span>
        </h3>
        <p class="w-2/3 text-white/70">
          {{ tile.description }}
        </p>
      </div>
      <div class="flex">
        <div
          class="absolute inset-y-0 left-12 right-0 cursor-pointer"
          @click="onCardClick"
        />
        <AppToggle
          :model-value="enabled"
          @update:model-value="onToggle"
        />
      </div>
    </div>
    <div class="gradient-mask-left absolute inset-y-0 right-0 w-2/3">
      <div
        class="size-full opacity-80"
        :style="{ background: tile.previewBg }"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import AppToggle from "@/components/AppToggle.vue";
import { isThemeTileActive } from "@dedomed/lib/admThemeApply";
import { applyThemeFromTools, clearThemeFromTools } from "@dedomed/lib/admThemeApplyClient";
import type { ThemeConfigTile } from "@dedomed/lib/themeConfigCatalog";

const props = defineProps<{
  tile: ThemeConfigTile;
  settings: Record<string, unknown>;
}>();

const emit = defineEmits<{ changed: [] }>();

const enabled = computed(() =>
  isThemeTileActive(props.settings, props.tile.id, props.tile.layout)
);

const layoutLabel = computed(() =>
  props.tile.layout === "vertical" ? "Vertikal" : "Horizontal"
);

async function refreshAfterChange() {
  emit("changed");
  window.postMessage({ type: "adm-themes-changed" }, "*");
}

async function onToggle(next: boolean) {
  if (next) {
    await applyThemeFromTools(props.tile.id, props.tile.layout);
  } else if (enabled.value) {
    await clearThemeFromTools();
  }
  await refreshAfterChange();
}

async function onCardClick() {
  await onToggle(!enabled.value);
}

</script>
