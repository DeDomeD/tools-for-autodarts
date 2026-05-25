<template>
  <template v-if="!$attrs['data-feature-index']">
    <div v-if="config?.wledMatrix" class="adt-container min-h-56 space-y-4">
      <div>
        <h3 class="mb-1 font-bold uppercase">
          Settings — WLED Matrizen
        </h3>
        <p class="text-sm text-white/70">
          Zeigt Restpunkte und Zug-Pfeil auf LED-Matrizen (WLED JSON oder PixelIt). Controller unter
          <strong class="text-white/90">Connections → WLED</strong> anlegen.
        </p>
      </div>

      <div class="flex flex-wrap gap-2">
        <AppButton size="sm" auto type="secondary" @click="openConnectionsWled">
          WLED Controller
        </AppButton>
      </div>

      <AppSelect
        v-model="config.wledMatrix.output"
        label="Ausgabe"
        :options="outputOptions"
      />

      <div class="space-y-3 rounded-md border border-white/15 bg-black/20 p-3">
        <LabeledToggleRow v-model="config.wledMatrix.showScores" title="Punkte anzeigen (Restscore)" />
        <LabeledToggleRow v-model="config.wledMatrix.showPlayerTurn" title="Zug-Anzeige (Pfeil → Punkte)" />
      </div>

      <div v-if="config.wledMatrix.output === 'pixelit'" class="space-y-3">
        <AppInput
          v-model="config.wledMatrix.player0Url"
          label="PixelIt Spieler 1 — Basis-URL"
          placeholder="http://192.168.178.50"
        />
        <AppInput
          v-model="config.wledMatrix.player1Url"
          label="PixelIt Spieler 2 — Basis-URL"
          placeholder="http://192.168.178.50"
        />
      </div>

      <div v-else class="space-y-4">
        <p class="text-xs text-white/60">
          Pro Spieler eine Matrix (Segment auf dem WLED-Controller). Serpentine / Orientierung wie in ADM.
        </p>

        <div
          v-for="(disp, idx) in config.wledMatrix.displays"
          :key="disp.id"
          class="space-y-3 rounded-md border border-white/15 bg-black/25 p-3"
        >
          <div class="flex items-center justify-between gap-2">
            <h4 class="text-sm font-semibold text-white/90">
              {{ disp.segmentLabel || `Matrix ${idx + 1}` }}
            </h4>
            <AppButton
              v-if="config.wledMatrix.displays.length > 1"
              size="xs"
              auto
              type="danger"
              @click="removeDisplay(idx)"
            >
              Entfernen
            </AppButton>
          </div>

          <AppInput v-model="disp.segmentLabel" label="Bezeichnung (Logger)" />

          <AppSelect
            v-model="disp.controllerId"
            label="WLED Controller"
            :options="controllerOptions"
          />

          <div class="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <AppInput v-model.number="disp.segmentId" label="Segment-ID" type="number" min="0" max="31" />
            <AppInput v-model.number="disp.w" label="Breite" type="number" :min="1" :max="128" />
            <AppInput v-model.number="disp.h" label="Höhe" type="number" :min="1" :max="128" />
            <AppSelect
              :model-value="orientationForDisplay(disp)"
              label="Orientierung"
              :options="orientationOptions"
              @update:model-value="setDisplayOrientation(idx, $event)"
            />
          </div>

          <LabeledToggleRow v-model="disp.serpentine" title="Serpentine (Zickzack-Verkabelung)" />

          <AppButton size="sm" auto @click="openMatrixConfig(idx)">
            Matrix Config (Raster)
          </AppButton>
        </div>

        <AppButton size="sm" auto type="secondary" @click="addDisplay">
          Matrix hinzufügen
        </AppButton>

        <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <AppInput v-model="config.wledMatrix.fgHex" label="Zahlen-Farbe (Hex)" />
          <AppInput v-model="config.wledMatrix.arrowHex" label="Pfeil-Farbe (Hex)" />
        </div>
      </div>

      <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <AppInput
          v-model.number="config.wledMatrix.minIntervalMs"
          label="Min. Abstand je Matrix (ms)"
          type="number"
          min="0"
          max="60000"
        />
        <AppInput
          v-model.number="config.wledMatrix.arrowMs"
          label="Pause Pfeil → Punkte (ms)"
          type="number"
          min="120"
          max="5000"
        />
      </div>
    </div>
  </template>

  <template v-else>
    <div
      v-if="config"
      class="adt-container h-56 transition-transform hover:-translate-y-0.5"
    >
      <div class="relative z-10 flex h-full flex-col justify-between">
        <div>
          <h3 class="mb-1 flex flex-wrap items-center font-bold uppercase">
            WLED Matrizen
            <AdmFeatureTags />
            <span class="icon-[material-symbols--settings-alert-outline-rounded] ml-2 size-5" />
          </h3>
          <p class="w-2/3 text-white/70">
            Restscores und Zug-Pfeil auf LED-Matrizen — wie in Autodarts Modules.
          </p>
        </div>
        <div class="flex">
          <div
            @click="$emit('toggle', 'wled-matrix')"
            class="absolute inset-y-0 left-12 right-0 cursor-pointer"
          />
          <AppToggle
            @update:model-value="toggleFeature"
            v-model="config.wledMatrix.enabled"
          />
        </div>
      </div>
      <div class="gradient-mask-left absolute inset-y-0 right-0 w-2/3">
        <img :src="imageUrl" alt="WLED Matrix" class="size-full object-cover opacity-80">
      </div>
    </div>
  </template>
</template>

<script setup lang="ts">
import AdmFeatureTags from "@dedomed/components/AdmFeatureTags.vue";
import {
  defaultWledMatrixSettings,
  normalizeWledMatrixDisplay,
  type IWledMatrixDisplay
} from "@dedomed/lib/wledMatrix/wledMatrixConfig";
import AppToggle from "@/components/AppToggle.vue";
import LabeledToggleRow from "@/components/LabeledToggleRow.vue";
import { AutodartsToolsConfig, type IConfig } from "@/utils/storage";

const emit = defineEmits<{ toggle: [id: string]; settingChange: [] }>();

const config = ref<IConfig>();
const imageUrl = browser.runtime.getURL("/images/ad_wled_logo.png");

const outputOptions = [
  { label: "WLED (JSON, Einzel-LEDs)", value: "wled_leds" },
  { label: "PixelIt (/api/screen)", value: "pixelit" }
];

const orientationOptions = [
  { label: "Horizontal", value: "horizontal" },
  { label: "Horizontal gespiegelt", value: "horizontal_mirror" },
  { label: "Vertikal (Spalten)", value: "vertical" },
  { label: "Vertikal gespiegelt", value: "vertical_mirror" }
];

function orientationForDisplay(d: IWledMatrixDisplay) {
  if (d.scanMode === "cols") return d.mirrorX ? "vertical_mirror" : "vertical";
  return d.mirrorX ? "horizontal_mirror" : "horizontal";
}

function setDisplayOrientation(idx: number, v: string) {
  const d = config.value?.wledMatrix?.displays[idx];
  if (!d) return;
  const po = parseOrientation(v);
  d.scanMode = po.scanMode;
  d.mirrorX = po.mirrorX;
}

function parseOrientation(v: string) {
  const o = String(v || "horizontal");
  if (o === "vertical" || o === "vertical_mirror") {
    return { scanMode: "cols" as const, mirrorX: o.includes("mirror") };
  }
  return { scanMode: "rows" as const, mirrorX: o.includes("mirror") };
}

const controllerOptions = computed(() => {
  const list = config.value?.wledConnections?.controllers || [];
  if (!list.length) {
    return [{ label: "— zuerst WLED unter Connections —", value: "" }];
  }
  return list.map(c => ({
    label: c.name ? `${c.name} (${c.url})` : c.url || c.id,
    value: c.id
  }));
});

function ensureWledMatrix() {
  if (!config.value) return;
  if (!config.value.wledMatrix) {
    config.value.wledMatrix = structuredClone(defaultWledMatrixSettings);
  }
  if (!Array.isArray(config.value.wledMatrix.displays) || !config.value.wledMatrix.displays.length) {
    const ctrls = config.value.wledConnections?.controllers || [];
    config.value.wledMatrix.displays = defaultWledMatrixSettings.displays.map((d, i) =>
      normalizeWledMatrixDisplay(
        { ...d, controllerId: ctrls[i]?.id || ctrls[0]?.id || "" },
        ctrls,
        i
      )
    );
  }
}

function addDisplay() {
  ensureWledMatrix();
  const ctrls = config.value!.wledConnections?.controllers || [];
  const idx = config.value!.wledMatrix.displays.length;
  config.value!.wledMatrix.displays.push(
    normalizeWledMatrixDisplay(
      {
        id: `m_${Date.now()}`,
        segmentLabel: `Matrix ${idx + 1}`,
        controllerId: ctrls[0]?.id || ""
      },
      ctrls,
      idx
    )
  );
}

function removeDisplay(idx: number) {
  config.value?.wledMatrix?.displays.splice(idx, 1);
}

function openMatrixConfig(displayIndex: number) {
  const url = browser.runtime.getURL(`/adm-matrix-config.html?d=${displayIndex}`);
  window.open(url, "_blank", "width=720,height=640");
}

function openConnectionsWled() {
  emit("toggle", "connections-wled");
}

onMounted(async () => {
  config.value = await AutodartsToolsConfig.getValue();
  ensureWledMatrix();
});

watch(
  config,
  async (_, old) => {
    if (!old || !config.value) return;
    ensureWledMatrix();
    await AutodartsToolsConfig.setValue(toRaw(config.value));
    emit("settingChange");
  },
  { deep: true }
);

async function toggleFeature() {
  if (!config.value) return;
  ensureWledMatrix();
  const was = config.value.wledMatrix.enabled;
  config.value.wledMatrix.enabled = !was;
  if (!was) {
    await nextTick();
    emit("toggle", "wled-matrix");
  }
}
</script>
