<template>
  <div
    class="adm-logger flex h-full min-h-0 flex-col"
    role="application"
    aria-labelledby="adm-logger-title"
    @keydown.esc="closeWindow"
  >
    <header class="flex shrink-0 items-center justify-between gap-3 border-b border-white/10 bg-[var(--adm-bg-elevated)] px-4 py-3">
      <div class="flex min-w-0 flex-1 items-center gap-3">
        <span class="icon-[pixelarticons--book-open] shrink-0 text-2xl text-white/80" aria-hidden="true" />
        <div class="min-w-0">
          <h1 id="adm-logger-title" class="truncate text-lg font-bold text-white lg:text-xl">
            Worker Log
          </h1>
          <p class="truncate text-xs text-white/60">
            Wie früher ADM — Filter-Stufen pro Kategorie (Klick = 0→1→2)
          </p>
        </div>
      </div>
      <div class="flex shrink-0 items-center gap-2">
        <AppButton size="sm" auto title="Sichtbare Zeilen als TXT" @click="downloadTxt">
          <span class="icon-[pixelarticons--download] mr-1.5 text-base" />
          <span>Download</span>
        </AppButton>
        <AppButton size="sm" auto title="Log leeren" @click="clearLog">
          <span class="icon-[pixelarticons--trash] mr-1.5 text-base" />
          <span>Leeren</span>
        </AppButton>
        <AppButton
          size="sm"
          auto
          title="Fenster schließen"
          class="aspect-square !min-w-10 !px-0"
          @click="closeWindow"
        >
          <span class="icon-[pixelarticons--close] text-xl" aria-label="Fenster schließen" />
        </AppButton>
      </div>
    </header>

    <section class="adt-container mx-4 mt-4 shrink-0 space-y-3 !p-4">
      <div class="flex flex-wrap items-center gap-2" role="toolbar" aria-label="Kategorien">
        <button
          v-for="cat in mirrorCats"
          :key="cat"
          type="button"
          :class="catButtonClass(cat)"
          :title="MIRROR_CAT_TITLES[cat]"
          @click="cycleCat(cat)"
        >
          <span class="text-xs font-bold tracking-wide">{{ MIRROR_CAT_LABELS[cat] }}</span>
          <span class="flex gap-0.5" aria-hidden="true">
            <i
              v-for="idx in 3"
              :key="idx"
              class="h-0.5 w-1.5 rounded-sm transition-colors"
              :class="meterOn(cat, idx - 1) ? 'bg-blue-400 shadow-[0_0_6px_rgba(66,153,225,0.45)]' : 'bg-white/15'"
            />
          </span>
        </button>
      </div>
      <AppInput
        v-model="filterText"
        placeholder="Filter (z. B. obs wled -error)…"
        class="!mb-0"
      />
    </section>

    <section class="adt-container mx-4 mb-4 mt-3 flex min-h-0 flex-1 flex-col overflow-hidden !p-0">
      <div
        ref="viewportRef"
        class="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-3 font-mono text-xs leading-relaxed text-white/85"
        role="log"
      >
        <p v-if="!visibleEntries.length" class="py-8 text-center text-sm text-white/50">
          Noch keine sichtbaren Log-Zeilen — Filter lockern oder warten, bis der Hintergrund meldet.
        </p>
        <div
          v-for="{ ent, cat } in visibleEntries"
          :key="ent.id"
          class="border-b border-white/[0.06] py-1.5 last:border-b-0"
          :class="logLineClass(cat)"
          :data-mirror-cat="cat"
        >
          <template v-if="ent.segments?.length">
            <span
              v-for="(seg, si) in ent.segments"
              :key="`${ent.id}-${si}`"
              :style="seg.css || undefined"
            >{{ seg.text }}</span>
          </template>
          <template v-else>
            {{ flattenMirrorSegments(ent.segments) }}
          </template>
        </div>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import {
  cycleMirrorCatTier,
  DEFAULT_MIRROR_CAT_TIERS,
  flattenMirrorSegments,
  getMirrorVisibleEntries,
  MIRROR_CAT_LABELS,
  MIRROR_CAT_TITLES,
  normalizeMirrorCatTiers,
  type MirrorCat,
  type MirrorCatTiers
} from "@dedomed/lib/mirrorFilter";
import type { MirrorLine } from "@dedomed/lib/workerMirrorLog";
import { twMerge } from "tailwind-merge";

const mirrorCats: MirrorCat[] = ["AD", "SB", "OBS", "WLED", "MISC"];
const catTiers = useStorage<MirrorCatTiers>("adm:mirrorCatTiers", DEFAULT_MIRROR_CAT_TIERS, undefined, {
  mergeDefaults: (v) => normalizeMirrorCatTiers(v)
});

const filterText = ref("");
const lines = ref<MirrorLine[]>([]);
const lastId = ref(-1);
const viewportRef = ref<HTMLElement | null>(null);
let pollTimer: ReturnType<typeof setInterval> | null = null;

const visibleEntries = computed(() =>
  getMirrorVisibleEntries(lines.value, normalizeMirrorCatTiers(catTiers.value), filterText.value)
);

function catButtonClass(cat: MirrorCat) {
  const tier = catTiers.value[cat] ?? 0;
  return twMerge(
    "inline-flex min-w-[44px] flex-col items-center gap-0.5 rounded-md border px-2 py-1.5 transition-colors duration-200",
    cat === "MISC" && "min-w-[38px]",
    tier === 0 && "border-white/20 bg-white/10 text-white/90 hover:bg-white/15",
    tier === 1 && "border-blue-400 bg-white/15 text-white shadow-sm",
    tier === 2 && "border-dashed border-white/10 bg-black/20 text-white/45 opacity-50 hover:opacity-65"
  );
}

function logLineClass(cat: MirrorCat) {
  const borders: Record<MirrorCat, string> = {
    AD: "border-l-2 border-l-cyan-400/40 pl-2",
    SB: "border-l-2 border-l-violet-400/40 pl-2",
    OBS: "border-l-2 border-l-amber-400/40 pl-2",
    WLED: "border-l-2 border-l-emerald-400/40 pl-2",
    MISC: "border-l-2 border-l-white/15 pl-2"
  };
  return borders[cat] ?? borders.MISC;
}

function closeWindow() {
  window.close();
}

function meterOn(cat: MirrorCat, index: number) {
  const tier = catTiers.value[cat] ?? 0;
  if (tier === 0) return index === 0;
  if (tier === 1) return index <= 1;
  return false;
}

function cycleCat(cat: MirrorCat) {
  const cur = catTiers.value[cat] ?? 0;
  catTiers.value = {
    ...catTiers.value,
    [cat]: cycleMirrorCatTier(cur)
  };
}

async function pollMirror() {
  try {
    const res = await browser.runtime.sendMessage({
      type: "ADM_GET_MIRROR_DELTA",
      afterId: lastId.value
    });
    if (!res?.ok) return;
    if (res.truncated) lines.value = [];
    const list = Array.isArray(res.lines) ? res.lines : [];
    for (const ent of list) {
      if (!ent || typeof ent !== "object") continue;
      lines.value.push({
        id: ent.id,
        segments: ent.segments,
        category: ent.category
      });
    }
    if (lines.value.length > 2500) {
      lines.value = lines.value.slice(-2500);
    }
    if (Number.isFinite(res.lastId)) lastId.value = res.lastId;
    await nextTick();
    scrollToBottom();
  } catch {
    // ignore
  }
}

function scrollToBottom() {
  const vp = viewportRef.value;
  if (!vp) return;
  vp.scrollTop = vp.scrollHeight;
  const last = vp.lastElementChild;
  if (last && typeof last.scrollIntoView === "function") {
    try {
      last.scrollIntoView({ block: "end", inline: "nearest" });
    } catch {
      // ignore
    }
  }
}

async function clearLog() {
  try {
    await browser.runtime.sendMessage({ type: "ADM_CLEAR_MIRROR_LOG" });
  } catch {
    // ignore
  }
  lines.value = [];
  lastId.value = -1;
}

function downloadTxt() {
  const text = visibleEntries.value.map((x) => x.plain).join("\n");
  const pad = (n: number) => String(n).padStart(2, "0");
  const d = new Date();
  const stamp = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}_${pad(d.getHours())}-${pad(d.getMinutes())}-${pad(d.getSeconds())}`;
  const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `worker-console_${stamp}.txt`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

watch(visibleEntries, async () => {
  await nextTick();
  scrollToBottom();
});

onMounted(() => {
  catTiers.value = normalizeMirrorCatTiers(catTiers.value);
  void pollMirror();
  pollTimer = setInterval(() => void pollMirror(), 450);
});

onBeforeUnmount(() => {
  if (pollTimer) clearInterval(pollTimer);
});
</script>
