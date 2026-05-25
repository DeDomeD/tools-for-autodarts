<template>
  <template v-if="!$attrs['data-feature-index']">
    <div v-if="config" class="adt-container min-h-56 space-y-4">
      <div>
        <h3 class="mb-1 font-bold uppercase">
          Settings — OBS WebSocket
        </h3>
        <p class="text-sm text-white/70">
          Verbindung zu OBS (WebSocket v5). Wird von OBS-Features in Autodarts Tools genutzt.
        </p>
      </div>

      <div class="flex flex-wrap gap-2">
        <ConnectionStatusButton label="OBS" :status="obsStatus" @retry="retryObs" />
      </div>

      <div class="flex items-center justify-between gap-3">
        <span class="text-sm text-white/80">Aktiv</span>
        <AppToggle v-model="config.obsEnabled" />
      </div>

      <AppInput v-model="config.obsUrl" label="WebSocket-URL" placeholder="ws://127.0.0.1:4455/" />
      <AppInput v-model="config.obsPassword" label="Passwort" type="password" placeholder="optional" />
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
            OBS WebSocket
            <AdmFeatureTags />
            <span class="icon-[material-symbols--settings-alert-outline-rounded] ml-2 size-5" />
          </h3>
          <p class="w-2/3 text-white/70">
            OBS per WebSocket verbinden und Status prüfen.
          </p>
        </div>
        <div class="flex">
          <div @click="$emit('toggle', 'connections-obs')" class="absolute inset-y-0 left-12 right-0 cursor-pointer" />
          <AppToggle
            @update:model-value="toggleFeature"
            v-model="config.obsEnabled"
          />
        </div>
      </div>
      <div
        class="gradient-mask-left absolute inset-y-0 right-0 flex w-2/3 items-center justify-end overflow-hidden bg-gradient-to-bl from-slate-950/95 via-slate-900/70 to-indigo-950/80"
      >
        <img :src="imageUrl" alt="OBS Studio" class="mr-2 h-44 w-auto max-w-[90%] object-contain opacity-95 drop-shadow-2xl">
      </div>
    </div>
  </template>
</template>

<script setup lang="ts">
import AdmFeatureTags from "@dedomed/components/AdmFeatureTags.vue";
import { DEFAULT_CONNECTION_SETTINGS, type ConnectionStatus } from "@dedomed/lib/connectionTypes";
import ConnectionStatusButton from "./ConnectionStatusButton.vue";
import AppInput from "@/components/AppInput.vue";
import AppToggle from "@/components/AppToggle.vue";
import { AutodartsToolsConfig, type IConfig } from "@/utils/storage";

const emit = defineEmits([ "toggle", "settingChange" ]);

const imageUrl = browser.runtime.getURL("/images/obs-connection.png");
const config = ref<IConfig>();
const obsStatus = ref<ConnectionStatus>({
  state: "unknown",
  url: "",
  lastError: "",
  attempts: 0,
  exhausted: false
});

let pollTimer: ReturnType<typeof setInterval> | null = null;

async function syncConnections() {
  if (!config.value) return;
  await browser.runtime.sendMessage({
    type: "ADM_SYNC_CONNECTIONS",
    config: {
      obsEnabled: config.value.obsEnabled,
      obsUrl: config.value.obsUrl || DEFAULT_CONNECTION_SETTINGS.obsUrl,
      obsPassword: config.value.obsPassword,
      sbEnabled: config.value.sbEnabled,
      sbUrl: config.value.sbUrl || DEFAULT_CONNECTION_SETTINGS.sbUrl,
      sbPassword: config.value.sbPassword
    }
  });
}

async function pollStatus() {
  try {
    const res = await browser.runtime.sendMessage({ type: "ADM_GET_OBS_STATUS" });
    if (res?.ok && res.status) obsStatus.value = res.status;
  } catch {
    // ignore
  }
}

async function retryObs() {
  await browser.runtime.sendMessage({ type: "ADM_OBS_RETRY" });
  setTimeout(() => void pollStatus(), 200);
}

watch(
  config,
  async (_, old) => {
    if (!old || !config.value) return;
    await AutodartsToolsConfig.setValue(toRaw(config.value));
    await syncConnections();
    emit("settingChange");
  },
  { deep: true }
);

onMounted(async () => {
  config.value = await AutodartsToolsConfig.getValue();
  await syncConnections();
  await pollStatus();
  pollTimer = setInterval(() => void pollStatus(), 2000);
});

onBeforeUnmount(() => {
  if (pollTimer) clearInterval(pollTimer);
});

async function toggleFeature() {
  if (!config.value) return;
  const wasEnabled = config.value.obsEnabled;
  config.value.obsEnabled = !wasEnabled;
  if (!wasEnabled) {
    await nextTick();
    emit("toggle", "connections-obs");
  }
}
</script>
