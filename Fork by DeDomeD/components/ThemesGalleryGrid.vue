<template>
  <div class="space-y-4">
    <div class="adt-container space-y-3">
      <input
        v-model="search"
        type="search"
        placeholder="Name, Ersteller oder Tags suchen…"
        class="w-full rounded-md border border-white/10 bg-[var(--chakra-colors-whiteAlpha-200)] px-4 py-3 text-white outline-none placeholder:text-white/40"
      >
      <div
        class="inline-flex w-fit max-w-full flex-row flex-nowrap items-center gap-2"
        role="group"
        aria-label="Themes nach Layout filtern"
      >
        <button
          v-for="opt in layoutOptions"
          :key="opt.id"
          type="button"
          :class="[
            'inline-flex h-8 shrink-0 items-center justify-center whitespace-nowrap rounded-md px-4 text-sm font-semibold transition-colors',
            layoutFilter === opt.id
              ? 'border border-solid border-[var(--chakra-colors-borderGreen)] bg-[var(--chakra-colors-glassGreen)] text-white'
              : 'bg-[var(--chakra-colors-whiteAlpha-200)] text-[var(--chakra-colors-whiteAlpha-900)] hover:bg-[var(--chakra-colors-whiteAlpha-300)]',
          ]"
          @click="layoutFilter = opt.id"
        >
          {{ opt.label }}
        </button>
      </div>
    </div>

    <p
      v-if="loading"
      class="text-sm text-white/60"
    >
      Themes werden geladen…
    </p>
    <p
      v-else-if="loadError"
      class="text-sm text-red-300"
    >
      {{ loadError }}
    </p>

    <div
      v-else
      class="grid grid-cols-1 gap-5 lg:grid-cols-2"
    >
      <ThemeGalleryResetStandardCard @changed="reloadCards" />
      <ThemeGalleryCard
        v-for="card in filteredCards"
        :key="`${card.layout}-${card.id}`"
        :card="card"
        @changed="reloadCards"
      />
    </div>

    <p
      v-if="!loading && !loadError && filteredCards.length === 0"
      class="text-sm text-white/50"
    >
      Keine Themes für diesen Filter.
    </p>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import ThemeGalleryCard from "@dedomed/components/ThemeGalleryCard.vue";
import ThemeGalleryResetStandardCard from "@dedomed/components/ThemeGalleryResetStandardCard.vue";
import { getAdmGalleryCards } from "@dedomed/lib/admGalleryCards";
import type { GalleryThemeCard } from "@dedomed/lib/galleryThemeCard";

const cards = ref<GalleryThemeCard[]>([]);
const loading = ref(true);
const loadError = ref("");
const search = ref("");
const layoutFilter = ref<"all" | "horizontal" | "vertical">("all");

/** Reihenfolge: Alle (Standard, links) · Horizontal · Vertikal */
const layoutOptions = [
  { id: "all" as const, label: "Alle" },
  { id: "horizontal" as const, label: "Horizontal" },
  { id: "vertical" as const, label: "Vertikal" }
];

const filteredCards = computed(() => {
  const q = search.value.trim().toLowerCase();
  return cards.value.filter((c) => {
    if (layoutFilter.value !== "all" && c.layout !== layoutFilter.value) return false;
    if (!q) return true;
    const hay = `${c.label} ${c.description} ${c.id} ${c.layout}`.toLowerCase();
    return hay.includes(q);
  });
});

async function reloadCards() {
  loading.value = true;
  loadError.value = "";
  try {
    cards.value = await getAdmGalleryCards();
  } catch (e) {
    loadError.value = String((e as Error)?.message || e);
    cards.value = [];
  } finally {
    loading.value = false;
  }
}

function onMessage(ev: MessageEvent) {
  if (ev.data?.type === "adm-themes-changed") void reloadCards();
}

onMounted(() => {
  void reloadCards();
  window.addEventListener("message", onMessage);
  browser.storage.onChanged.addListener(onStorageChanged);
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
  void reloadCards();
}
</script>
