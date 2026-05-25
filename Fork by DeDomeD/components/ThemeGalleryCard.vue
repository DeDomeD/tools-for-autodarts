<template>
  <div
    class="adt-container h-56 transition-transform hover:-translate-y-0.5"
    data-feature-index="themes-gallery"
  >
    <div class="relative z-10 flex h-full flex-col justify-between">
      <div class="pr-8">
        <h3 class="mb-1 flex items-center gap-2 font-bold uppercase">
          <span class="truncate">{{ safeCard.label }}</span>
          <span class="shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold normal-case text-white/50">
            {{ layoutLabel }}
          </span>
        </h3>
        <p class="line-clamp-3 w-2/3 text-sm text-white/70">
          {{ safeCard.description || "Theme für play.autodarts.io" }}
        </p>
      </div>
      <div class="flex items-center gap-3">
        <button
          type="button"
          class="rounded-md px-2 py-1 text-lg leading-none transition-colors hover:bg-white/10"
          :class="safeCard.favorite ? 'text-amber-300' : 'text-white/40'"
          :title="safeCard.favorite ? 'Favorit entfernen' : 'Als Favorit markieren'"
          @click.stop="onFavorite"
        >
          {{ safeCard.favorite ? "★" : "☆" }}
        </button>
        <AppToggle
          :model-value="safeCard.active"
          @update:model-value="onToggle"
        />
      </div>
    </div>
    <div
      class="absolute inset-y-0 left-12 right-0 cursor-pointer"
      @click="onCardClick"
    />
    <div class="gradient-mask-left pointer-events-none absolute inset-y-0 right-0 w-2/3 overflow-hidden">
      <ThemeGalleryMatchPreview
        :layout="safeCard.layout"
        :preview-bg="safeCard.previewBg"
        :preview-panel="safeCard.previewPanel"
        :preview-accent="safeCard.previewAccent"
        :preview-accent-soft="safeCard.previewAccentSoft"
        :preview-glow="safeCard.previewGlow"
        :background-src="backgroundSrc || undefined"
        :photo-src="previewSrc || undefined"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from "vue";
import AppToggle from "@/components/AppToggle.vue";
import ThemeGalleryMatchPreview from "@dedomed/components/ThemeGalleryMatchPreview.vue";
import { applyGalleryThemeFromTools, clearThemeFromTools } from "@dedomed/lib/admThemeApplyClient";
import { resolveGalleryCardPreview } from "@dedomed/lib/admGalleryPreview";
import { bridgeToggleFavorite } from "@dedomed/lib/admThemesBridge";
import type { GalleryThemeCard } from "@dedomed/lib/galleryThemeCard";

const props = defineProps<{ card: GalleryThemeCard }>();

const safeCard = computed(() => ({
  id: String(props.card?.id || ""),
  label: String(props.card?.label || props.card?.id || "Theme"),
  layout: props.card?.layout === "vertical" ? "vertical" as const : "horizontal" as const,
  description: String(props.card?.description || ""),
  previewBg: String(props.card?.previewBg || "linear-gradient(180deg, #16243a 0%, #0b0f15 100%)"),
  previewPanel: String(props.card?.previewPanel || "rgba(17,24,39,.86)"),
  previewAccent: String(props.card?.previewAccent || "#19c7ff"),
  previewAccentSoft: String(props.card?.previewAccentSoft || "rgba(25,199,255,.18)"),
  previewGlow: String(props.card?.previewGlow || "rgba(25,199,255,.22)"),
  active: !!props.card?.active,
  favorite: !!props.card?.favorite
}));
const emit = defineEmits<{ changed: [] }>();

const previewSrc = ref("");
const backgroundSrc = ref("");

const layoutLabel = computed(() =>
  safeCard.value.layout === "vertical" ? "Vertikal" : "Horizontal"
);

async function refreshPreview() {
  const resolved = await resolveGalleryCardPreview(props.card);
  previewSrc.value = resolved.foregroundSrc;
  backgroundSrc.value = resolved.backgroundSrc;
}

function notify() {
  emit("changed");
  window.postMessage({ type: "adm-themes-changed" }, "*");
}

const applyError = ref("");

async function onToggle(next: boolean) {
  applyError.value = "";
  try {
    if (next) {
      await applyGalleryThemeFromTools(safeCard.value.id, safeCard.value.layout);
    } else if (safeCard.value.active) {
      await clearThemeFromTools();
    }
    notify();
  } catch (e) {
    applyError.value = String((e as Error)?.message || e);
  }
}

async function onCardClick() {
  await onToggle(!safeCard.value.active);
}

async function onFavorite() {
  await bridgeToggleFavorite(safeCard.value.id);
  notify();
}

watch(() => props.card, () => {
  void refreshPreview();
}, { immediate: true, deep: true });
</script>
