<template>
  <template v-if="!$attrs['data-feature-index']">
    <div v-if="config" class="adt-container min-h-56 space-y-4">
      <div>
        <h3 class="mb-1 font-bold uppercase">
          Settings — WLED Controller
        </h3>
        <p class="text-sm text-white/70">
          Mehrere WLED-Controller (IP oder Hostname) speichern und Erreichbarkeit prüfen.
          Effekte im Spiel konfigurierst du weiter unter „Sounds &amp; Animations“ → WLED.
        </p>
      </div>

      <div class="flex flex-wrap gap-2">
        <ConnectionStatusButton
          v-for="ctrl in enabledControllers"
          :key="ctrl.id"
          :label="ctrl.name || ctrl.url"
          :status="statusFor(ctrl.id)"
          @retry="retryOne(ctrl.id)"
        />
        <p v-if="!enabledControllers.length" class="text-sm text-white/50">
          Noch keine aktiven Controller — unten hinzufügen.
        </p>
      </div>

      <div class="space-y-3">
        <div
          v-for="(ctrl, index) in config.wledConnections.controllers"
          :key="ctrl.id"
          class="rounded-md border border-white/15 bg-black/20 p-3 space-y-2"
        >
          <div class="flex items-center justify-between gap-2">
            <div class="flex items-center gap-2 text-sm text-white/80">
              <span>Aktiv</span>
              <AppToggle v-model="ctrl.enabled" size="sm" />
            </div>
            <AppButton type="danger" size="xs" auto @click="removeController(index)">
              <span class="icon-[pixelarticons--trash]" />
            </AppButton>
          </div>
          <AppInput v-model="ctrl.name" label="Name" placeholder="Wohnzimmer" size="sm" />
          <AppInput
            v-model="ctrl.url"
            label="Adresse"
            placeholder="192.168.0.69 oder wled-device.local"
            helper-text="Ohne http:// — wird automatisch ergänzt"
            size="sm"
          />
        </div>

        <div class="rounded-md border border-dashed border-white/25 p-3 space-y-2">
          <p class="text-xs font-semibold uppercase text-white/60">
            Controller hinzufügen
          </p>
          <AppInput v-model="newController.name" label="Name" placeholder="Neuer WLED" size="sm" />
          <AppInput v-model="newController.url" label="Adresse" placeholder="192.168.0.69" size="sm" />
          <AppButton type="success" size="sm" auto @click="addController">
            <span class="icon-[pixelarticons--plus] mr-1" />
            Hinzufügen
          </AppButton>
        </div>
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
            WLED Controller
            <AdmFeatureTags />
            <span class="icon-[material-symbols--settings-alert-outline-rounded] ml-2 size-5" />
          </h3>
          <p class="w-2/3 text-white/70">
            {{ controllerSummary }}
          </p>
        </div>
        <div class="flex">
          <div @click="$emit('toggle', 'connections-wled')" class="absolute inset-y-0 left-12 right-0 cursor-pointer" />
          <AppToggle
            @update:model-value="toggleFeature"
            v-model="config.wledConnections.enabled"
          />
        </div>
      </div>
      <div
        class="gradient-mask-left absolute inset-y-0 right-0 flex w-2/3 items-center justify-end overflow-hidden bg-gradient-to-bl from-orange-950/90 via-slate-900/60 to-amber-950/70"
      >
        <img :src="imageUrl" alt="WLED" class="mr-2 h-40 w-auto max-w-[85%] object-contain opacity-90 drop-shadow-2xl">
      </div>
    </div>
  </template>
</template>

<script setup lang="ts">
import AdmFeatureTags from "@dedomed/components/AdmFeatureTags.vue";
import type { ConnectionStatus } from "@dedomed/lib/connectionTypes";
import ConnectionStatusButton from "./ConnectionStatusButton.vue";
import AppButton from "@/components/AppButton.vue";
import AppInput from "@/components/AppInput.vue";
import AppToggle from "@/components/AppToggle.vue";
import { AutodartsToolsConfig, type IConfig, type IWledController } from "@/utils/storage";

const emit = defineEmits([ "toggle", "settingChange" ]);

const imageUrl = browser.runtime.getURL("/images/ad_wled_logo.png");
const config = ref<IConfig>();
const statusMap = ref<Record<string, ConnectionStatus>>({});
const newController = reactive({ name: "", url: "" });

let pollTimer: ReturnType<typeof setInterval> | null = null;

const enabledControllers = computed(() =>
  config.value?.wledConnections?.controllers?.filter(c => c.enabled) || []
);

const controllerSummary = computed(() => {
  const n = config.value?.wledConnections?.controllers?.length || 0;
  if (!n) return "Mehrere WLED-Geräte verwalten und Status prüfen.";
  const on = enabledControllers.value.length;
  return `${n} Controller · ${on} aktiv`;
});

function statusFor(id: string): ConnectionStatus {
  return statusMap.value[id] || {
    state: "unknown",
    url: "",
    lastError: "",
    attempts: 0,
    exhausted: false
  };
}

function makeId() {
  return `wled-${Date.now()}-${Math.floor(Math.random() * 9999)}`;
}

function ensureWledConnections() {
  if (!config.value) return;
  if (!config.value.wledConnections) {
    config.value.wledConnections = { enabled: false, controllers: [] };
  }
  if (!Array.isArray(config.value.wledConnections.controllers)) {
    config.value.wledConnections.controllers = [];
  }
}

function addController() {
  ensureWledConnections();
  const url = newController.url.trim();
  if (!url) return;
  const entry: IWledController = {
    id: makeId(),
    name: newController.name.trim() || url,
    url,
    enabled: true
  };
  config.value!.wledConnections.controllers.push(entry);
  newController.name = "";
  newController.url = "";
}

function removeController(index: number) {
  config.value?.wledConnections?.controllers.splice(index, 1);
}

async function syncWled() {
  if (!config.value) return;
  try {
    await browser.runtime.sendMessage({
      type: "ADM_SYNC_WLED_CONTROLLERS",
      config: toRaw(config.value)
    });
  } catch {
    // ignore
  }
}

async function pollStatuses() {
  try {
    const res = await browser.runtime.sendMessage({ type: "ADM_GET_WLED_STATUSES" });
    if (res?.ok && res.statuses) statusMap.value = res.statuses;
  } catch {
    // ignore
  }
}

async function retryOne(id: string) {
  await browser.runtime.sendMessage({ type: "ADM_WLED_RETRY", id });
  setTimeout(() => void pollStatuses(), 300);
}

watch(
  config,
  async (_, old) => {
    if (!old || !config.value) return;
    await AutodartsToolsConfig.setValue(toRaw(config.value));
    await syncWled();
    emit("settingChange");
  },
  { deep: true }
);

onMounted(async () => {
  config.value = await AutodartsToolsConfig.getValue();
  ensureWledConnections();
  await syncWled();
  await pollStatuses();
  pollTimer = setInterval(() => void pollStatuses(), 2000);
});

onBeforeUnmount(() => {
  if (pollTimer) clearInterval(pollTimer);
});

async function toggleFeature() {
  if (!config.value) return;
  ensureWledConnections();
  const wasEnabled = config.value.wledConnections.enabled;
  config.value.wledConnections.enabled = !wasEnabled;
  if (!wasEnabled) {
    await nextTick();
    emit("toggle", "connections-wled");
  }
}
</script>
