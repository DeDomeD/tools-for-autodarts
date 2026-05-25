<template>
  <template v-if="!$attrs['data-feature-index']">
    <div v-if="config?.obsZoom" class="adt-container min-h-56 space-y-5">
      <div>
        <h3 class="mb-1 flex flex-wrap items-center font-bold uppercase">
          Settings — OBS Zoom
          <AdmFeatureTags />
        </h3>
        <p class="text-sm text-white/70">
          Checkout-Zoom per OBS Move-Filter an der <strong class="text-white/90">Szene</strong>
          (Zielquelle nur im Filter). Benötigt <strong class="text-white/90">Move Transition</strong> (Exeldro).
          Verbindung unter <strong class="text-white/90">Connections → OBS</strong>.
        </p>
      </div>

      <AppButton size="sm" auto type="secondary" @click="emit('toggle', 'connections-obs')">
        OBS-Verbindung
      </AppButton>

      <div class="space-y-3 rounded-md border border-white/15 bg-black/20 p-3">
        <div class="flex flex-wrap items-end gap-3">
          <div class="min-w-[12rem] flex-1">
            <AppSelect
              v-model="config.obsZoom.obsZoomSceneName"
              label="Szene"
              :options="sceneOptions"
            />
          </div>
          <div class="min-w-[12rem] flex-1">
            <AppSelect
              v-model="config.obsZoom.obsZoomTargetSource"
              label="Zielquelle (im Filter)"
              :options="sourceOptions"
            />
          </div>
          <AppButton size="sm" auto @click="refreshScenes">
            Szenen laden
          </AppButton>
        </div>

        <div class="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <AppInput v-model.number="config.obsZoom.obsZoomDurationMs" label="Duration (ms)" type="number" min="0" />
          <AppSelect v-model.number="config.obsZoom.obsZoomMoveEasingType" label="Easing Type" :options="easingTypeOptions" />
          <AppSelect
            v-model.number="config.obsZoom.obsZoomMoveEasingFunction"
            label="Easing Function"
            :options="easingFnOptions"
          />
        </div>

        <div class="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <LabeledToggleRow v-model="config.obsZoom.obsZoomIncludeSingles" title="Single-Filter" />
          <LabeledToggleRow v-model="config.obsZoom.obsZoomIncludeDoubles" title="Double-Filter" />
          <LabeledToggleRow v-model="config.obsZoom.obsZoomIncludeTriples" title="Triple-Filter" />
        </div>

        <div class="flex flex-wrap gap-2">
          <AppButton size="sm" auto @click="createFilters">
            Filter anlegen
          </AppButton>
          <AppButton size="sm" auto type="secondary" @click="deleteFilters">
            Filter löschen
          </AppButton>
        </div>
        <p v-if="status" class="text-xs text-emerald-300/90">
          {{ status }}
        </p>
      </div>

      <div class="space-y-3 rounded-md border border-white/15 bg-black/20 p-3">
        <h4 class="font-semibold text-white/90">
          Trigger
        </h4>
        <AppInput
          v-model.number="config.obsZoom.checkoutTriggerThreshold"
          label="Checkout-Schwelle"
          type="number"
          min="2"
          max="170"
        />
        <AppTextarea
          v-model="config.obsZoom.obsZoomCustomCheckoutLines"
          label="Custom Checkout (Rest : Weg)"
          :rows="4"
          placeholder="132: Bull Bull D16"
        />
        <div class="flex flex-wrap gap-2">
          <AppButton
            v-for="preset in checkoutPresets"
            :key="preset"
            size="xs"
            auto
            type="secondary"
            @click="addCheckoutPreset(preset)"
          >
            {{ preset }}
          </AppButton>
        </div>
        <AppTextarea
          v-model="config.obsZoom.obsZoomPlayerNamesList"
          label="Nur für Spieler (ein Name pro Zeile, leer = alle)"
          :rows="3"
        />
        <div class="space-y-2">
          <LabeledToggleRow v-model="config.obsZoom.obsZoomBullOffZoom" title="Bull/Off → Cork-Zoom" />
          <LabeledToggleRow v-model="config.obsZoom.obsZoomStickyTriple20" title="Only T20 vor Checkout" />
          <LabeledToggleRow v-model="config.obsZoom.obsZoomStickyTriple19" title="Only T19 vor Checkout" />
        </div>
      </div>

      <div class="space-y-3 rounded-md border border-white/15 bg-black/20 p-3">
        <h4 class="font-semibold text-white/90">
          Test
        </h4>
        <div class="flex flex-wrap gap-2">
          <AppButton v-for="p in testPresets" :key="p" size="xs" auto @click="runTest(p)">
            {{ p }}
          </AppButton>
        </div>
        <div class="flex flex-wrap items-end gap-2">
          <AppInput v-model="config.obsZoom.obsZoomLastTestTrigger" label="Trigger" class="min-w-[12rem] flex-1" />
          <AppButton size="sm" auto @click="runTest(config.obsZoom.obsZoomLastTestTrigger)">
            Testen
          </AppButton>
        </div>
      </div>
    </div>
  </template>

  <template v-else>
    <div v-if="config" class="adt-container h-56 transition-transform hover:-translate-y-0.5">
      <div class="relative z-10 flex h-full flex-col justify-between">
        <div>
          <h3 class="mb-1 flex flex-wrap items-center font-bold uppercase">
            OBS Zoom
            <AdmFeatureTags />
            <span class="icon-[material-symbols--settings-alert-outline-rounded] ml-2 size-5" />
          </h3>
          <p class="w-2/3 text-white/70">
            Automatischer Segment-Zoom in OBS bei Checkout und Würfen — aus Autodarts Modules.
          </p>
        </div>
        <div class="flex">
          <div @click="$emit('toggle', 'obs-zoom')" class="absolute inset-y-0 left-12 right-0 cursor-pointer" />
          <AppToggle v-model="config.obsZoom.enabled" @update:model-value="toggleFeature" />
        </div>
      </div>
      <div class="gradient-mask-left absolute inset-y-0 right-0 w-2/3">
        <img :src="imageUrl" alt="OBS Zoom" class="size-full object-cover opacity-80">
      </div>
    </div>
  </template>
</template>

<script setup lang="ts">
import AdmFeatureTags from "@dedomed/components/AdmFeatureTags.vue";
import { OBS_ZOOM_CUSTOM_CHECKOUT_PRESETS } from "@dedomed/lib/obsZoom/obsZoomConfig";
import AppButton from "@/components/AppButton.vue";
import AppInput from "@/components/AppInput.vue";
import AppSelect from "@/components/AppSelect.vue";
import AppTextarea from "@/components/AppTextarea.vue";
import AppToggle from "@/components/AppToggle.vue";
import LabeledToggleRow from "@/components/LabeledToggleRow.vue";
import { AutodartsToolsConfig, type IConfig } from "@/utils/storage";

const emit = defineEmits<{ toggle: [id: string]; settingChange: [] }>();

const config = ref<IConfig>();
const imageUrl = browser.runtime.getURL("/images/obs-connection.png");
const scenes = ref<string[]>([]);
const sources = ref<string[]>([]);
const status = ref("");

const checkoutPresets = OBS_ZOOM_CUSTOM_CHECKOUT_PRESETS;
const testPresets = [ "T20", "BULL", "D10", "T19", "MAIN" ];

const easingTypeOptions = [
  { label: "None", value: 0 },
  { label: "In", value: 1 },
  { label: "Out", value: 2 },
  { label: "In Out", value: 3 }
];
const easingFnOptions = [
  { label: "Quadratic", value: 1 },
  { label: "Cubic", value: 2 },
  { label: "Quartic", value: 3 },
  { label: "Quintic", value: 4 },
  { label: "Sine", value: 5 },
  { label: "Circular", value: 6 },
  { label: "Exponential", value: 7 },
  { label: "Elastic", value: 8 },
  { label: "Bounce", value: 9 },
  { label: "Back", value: 10 }
];

const sceneOptions = computed(() => {
  const list = scenes.value.length
    ? scenes.value
    : [config.value?.obsZoom?.obsZoomSceneName || ""].filter(Boolean);
  if (!list.length) return [{ label: "— Szenen laden —", value: "" }];
  return list.map((s) => ({ label: s, value: s }));
});

const sourceOptions = computed(() => {
  const list = sources.value.length
    ? sources.value
    : [config.value?.obsZoom?.obsZoomTargetSource || ""].filter(Boolean);
  if (!list.length) return [{ label: "— Quelle wählen —", value: "" }];
  return list.map((s) => ({ label: s, value: s }));
});

function ensureObsZoom() {
  if (!config.value?.obsZoom) return;
}

async function obsCall<T extends { ok?: boolean; error?: string }>(
  type: string,
  extra: Record<string, unknown> = {}
): Promise<T> {
  return (await browser.runtime.sendMessage({ type, ...extra })) as T;
}

const obsErrorHint: Record<string, string> = {
  obs_not_connected: "OBS nicht verbunden — WebSocket-URL/Passwort prüfen, dann „Szenen laden“ erneut.",
  obs_disabled: "OBS ist in Connections deaktiviert.",
  obs_zoom_disabled: "OBS Zoom ist in den Einstellungen ausgeschaltet.",
  auth_required: "OBS verlangt ein Passwort (Connections → OBS).",
  auth_failed: "OBS-Passwort falsch.",
  connect_failed: "OBS-WebSocket nicht erreichbar (läuft OBS? Port 4455?).",
  missing_source_name: "Bitte Szene und Zielquelle wählen.",
  missing_scene_name: "Bitte eine Szene wählen.",
  filter_not_found: "Kein Move-Filter auf der Szene — zuerst „Filter anlegen“ (Szene + Zielquelle prüfen).",
  filter_errors: "OBS hat Filter abgelehnt — siehe Details in der Zeile unten.",
  filters_not_verified:
    "In OBS wurden keine Move-Filter auf der Szene gefunden — Plugin „Move Transition“ (Exeldro) installieren.",
  move_plugin_missing:
    "OBS-Plugin „Move Transition“ (Exeldro) fehlt — Filter-Typ „Move Source“ ist nicht verfügbar.",
  obs_zoom_runtime_missing: "OBS-Zoom im Extension-Hintergrund nicht geladen — Extension neu laden.",
  module_disabled: "OBS-Zoom-Modul nicht aktiv.",
  obs_request_timeout: "OBS-Anfrage Timeout — OBS antwortet nicht.",
  obs_request_not_sent: "OBS-Anfrage nicht gesendet — Verbindung prüfen.",
};

function formatObsError(code?: string) {
  const key = String(code || "").trim();
  if (obsErrorHint[key]) return obsErrorHint[key];
  if (key.includes(":")) return key;
  return key || "Unbekannter Fehler";
}

async function syncObsRuntime() {
  if (!config.value) return;
  try {
    await browser.runtime.sendMessage({
      type: "ADM_SYNC_CONNECTIONS",
      config: toRaw(config.value),
    });
  } catch {
    // ignore
  }
}

async function refreshScenes() {
  ensureObsZoom();
  status.value = "";
  await syncObsRuntime();
  await obsCall("OBS_RETRY");
  const res = await obsCall<{ ok?: boolean; scenes?: string[]; error?: string }>("OBS_GET_SCENES");
  if (!res?.ok) {
    status.value = formatObsError(res?.error);
    return;
  }
  scenes.value = Array.isArray(res.scenes) ? res.scenes.filter(Boolean) : [];
  if (scenes.value.length && !config.value?.obsZoom.obsZoomSceneName) {
    config.value!.obsZoom.obsZoomSceneName = scenes.value[0];
  }
  await loadSources();
}

async function loadSources() {
  const scene = config.value?.obsZoom?.obsZoomSceneName;
  if (!scene) return;
  const res = await obsCall<{ ok?: boolean; sources?: string[] }>("OBS_GET_SCENE_SOURCES", {
    sceneName: scene
  });
  sources.value = res?.ok && Array.isArray(res.sources) ? res.sources : [];
}

watch(
  () => config.value?.obsZoom?.obsZoomSceneName,
  () => {
    void loadSources();
  }
);

async function createFilters() {
  const z = config.value?.obsZoom;
  if (!z?.obsZoomSceneName || !z.obsZoomTargetSource) {
    status.value = "Szene und Quelle wählen.";
    return;
  }
  await syncObsRuntime();
  const res = await obsCall<{
    ok?: boolean;
    error?: string;
    created?: number;
    updated?: number;
    verified?: number;
    moveFilterKind?: string;
    errors?: { filterName?: string; error?: string }[];
  }>(
    "OBS_CREATE_MOVE_FILTERS",
    {
      sceneName: z.obsZoomSceneName,
      sourceName: z.obsZoomTargetSource,
      duration: z.obsZoomDurationMs,
      easing: z.obsZoomMoveEasingType,
      easingFunction: z.obsZoomMoveEasingFunction,
      includeSingles: z.obsZoomIncludeSingles,
      includeDoubles: z.obsZoomIncludeDoubles,
      includeTriples: z.obsZoomIncludeTriples
    }
  );
  if (res?.ok) {
    const errCount = Array.isArray(res.errors) ? res.errors.length : 0;
    status.value = `OBS bestätigt ${res.verified ?? 0} Move-Filter (${res.created ?? 0} neu, ${
      res.updated ?? 0
    } aktualisiert${res.moveFilterKind ? `, Typ ${res.moveFilterKind}` : ""}${
      errCount ? `, ${errCount} Fehler` : ""
    }).`;
  } else {
    status.value = formatObsError(res?.error);
  }
}

async function deleteFilters() {
  const z = config.value?.obsZoom;
  if (!z?.obsZoomSceneName) {
    status.value = "Szene wählen.";
    return;
  }
  await syncObsRuntime();
  const res = await obsCall<{ ok?: boolean; error?: string; deleted?: number }>("OBS_DELETE_MOVE_FILTERS", {
    sceneName: z.obsZoomSceneName,
    sourceName: z.obsZoomTargetSource,
    includeSingles: z.obsZoomIncludeSingles,
    includeDoubles: z.obsZoomIncludeDoubles,
    includeTriples: z.obsZoomIncludeTriples
  });
  status.value = res?.ok
    ? `Filter gelöscht (${res.deleted ?? 0}).`
    : formatObsError(res?.error);
}

function addCheckoutPreset(line: string) {
  const cur = String(config.value?.obsZoom?.obsZoomCustomCheckoutLines || "").trim();
  const score = line.match(/^(\d+)/)?.[1];
  const lines = cur ? cur.split(/\r?\n/) : [];
  const kept = score ? lines.filter((l) => !l.trim().startsWith(`${score}:`) && !l.trim().startsWith(`${score} `)) : lines;
  config.value!.obsZoom.obsZoomCustomCheckoutLines = [...kept, line].join("\n").trim();
}

async function runTest(trigger: string) {
  const t = String(trigger || "").trim().toUpperCase();
  if (!t) return;
  const z = config.value?.obsZoom;
  if (!z?.obsZoomSceneName || !z.obsZoomTargetSource) {
    status.value = "Szene und Zielquelle wählen.";
    return;
  }
  config.value!.obsZoom.obsZoomLastTestTrigger = t;
  if (config.value) {
    await AutodartsToolsConfig.setValue(toRaw(config.value));
  }
  await syncObsRuntime();
  await obsCall("OBS_RETRY");
  const res = await obsCall<{ ok?: boolean; error?: string; reason?: string; mode?: string; managedKey?: string }>(
    "OBS_ZOOM_TRIGGER_TEST",
    { trigger: t, payload: { source: "tools_ui" } }
  );
  status.value = res?.ok
    ? `Test OK (${res.mode || "trigger"} ${res.managedKey || t})`
    : formatObsError(res?.error || res?.reason);
}

const attrs = useAttrs();
const isSettingsPanel = computed(() => attrs["data-feature-index"] == null);

watch(isSettingsPanel, (open) => {
  if (open && config.value?.obsZoom) void refreshScenes();
});

onMounted(async () => {
  config.value = await AutodartsToolsConfig.getValue();
  ensureObsZoom();
  if (isSettingsPanel.value) void refreshScenes();
});

watch(
  config,
  async (_, old) => {
    if (!old || !config.value) return;
    await AutodartsToolsConfig.setValue(toRaw(config.value));
    await syncObsRuntime();
    emit("settingChange");
  },
  { deep: true }
);

async function toggleFeature() {
  if (!config.value?.obsZoom) return;
  const was = config.value.obsZoom.enabled;
  config.value.obsZoom.enabled = !was;
  if (!was) {
    await nextTick();
    emit("toggle", "obs-zoom");
  }
}
</script>
