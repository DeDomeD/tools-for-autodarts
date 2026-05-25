<template>
  <template v-if="!$attrs['data-feature-index']">
    <div v-if="config?.sbEffects" class="adt-container min-h-56 space-y-5">
      <div>
        <h3 class="mb-1 flex flex-wrap items-center font-bold uppercase">
          Settings — Streamer.bot Effekte
          <AdmFeatureTags />
        </h3>
        <p class="text-sm text-white/70">
          Standard-Trigger und eigene Actions — wie im ADM-Modul „Effekte“. Verbindung unter
          <strong class="text-white/90">Connections → Streamer.bot</strong>.
        </p>
      </div>

      <AppButton size="sm" auto type="secondary" @click="emit('toggle', 'connections-streamerbot')">
        Streamer.bot Verbindung
      </AppButton>

      <div class="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <LabeledToggleRow
          v-for="row in effectTriggerRows"
          :key="row.key"
          v-model="config.sbEffects[row.key]"
          :title="row.title"
        />
      </div>

      <div class="space-y-3 rounded-md border border-white/15 bg-black/20 p-3">
        <AppInput
          v-model="config.sbEffects.myAutodartsUsername"
          label="Mein Autodarts-Anzeigename"
          placeholder="z. B. dedomed_ttv"
        />
        <AppSelect
          v-model="config.sbEffects.turnStartSbMode"
          label="Zug-Start Modus"
          :options="turnModeOptions"
        />
        <AppInput
          v-model="config.sbEffects.turnStartSuffixTemplate"
          label="Vorlage Zug-Start ({name})"
          placeholder="{name} Turn"
        />
      </div>

      <div class="space-y-3 rounded-md border border-white/15 bg-black/20 p-3">
        <h4 class="font-semibold text-white/90">
          Benutzerdefinierte Effekte
        </h4>
        <p class="text-xs text-white/60">
          Name = exakter Streamer.bot Action-Name. Trigger = Autodarts-Ereignis (z. B. gameshot, t20, player_1).
        </p>
        <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <AppInput v-model="newEffect.name" label="Action-Name" placeholder="Team Winner" />
          <AppInput v-model="newEffect.trigger" label="Trigger" placeholder="gameshot" />
        </div>
        <AppButton size="sm" auto @click="addCustomEffect">
          Effekt hinzufügen
        </AppButton>

        <div v-if="customEffects.length" class="mt-3 space-y-2">
          <div
            v-for="fx in customEffects"
            :key="fx.id"
            class="flex flex-wrap items-center justify-between gap-2 rounded border border-white/10 bg-black/30 px-3 py-2 text-sm"
          >
            <div>
              <span class="font-medium text-white">{{ fx.name }}</span>
              <span class="ml-2 text-white/50">→ {{ fx.trigger }}</span>
            </div>
            <div class="flex items-center gap-2">
              <LabeledToggleRow
                :model-value="fx.enabled"
                title="Aktiv"
                @update:model-value="setFxEnabled(fx.id, $event)"
              />
              <AppButton size="xs" auto type="danger" @click="removeCustomEffect(fx.id)">
                Löschen
              </AppButton>
            </div>
          </div>
        </div>
      </div>
    </div>
  </template>

  <template v-else>
    <div v-if="config" class="adt-container h-56 transition-transform hover:-translate-y-0.5">
      <div class="relative z-10 flex h-full flex-col justify-between">
        <div>
          <h3 class="mb-1 flex flex-wrap items-center font-bold uppercase">
            Streamer.bot Effekte
            <AdmFeatureTags />
            <span class="icon-[material-symbols--settings-alert-outline-rounded] ml-2 size-5" />
          </h3>
          <p class="w-2/3 text-white/70">
            Actions bei Würfen, Checkouts und Zugwechsel — Standard-Trigger plus eigene Regeln.
          </p>
        </div>
        <div class="flex">
          <div
            @click="$emit('toggle', 'streamerbot-effects')"
            class="absolute inset-y-0 left-12 right-0 cursor-pointer"
          />
          <AppToggle v-model="config.sbEffects.enabled" @update:model-value="toggleFeature" />
        </div>
      </div>
      <div class="gradient-mask-left absolute inset-y-0 right-0 w-2/3">
        <img :src="imageUrl" alt="Streamer.bot" class="mr-2 h-44 w-auto max-w-[90%] object-contain opacity-95">
      </div>
    </div>
  </template>
</template>

<script setup lang="ts">
import AdmFeatureTags from "@dedomed/components/AdmFeatureTags.vue";
import {
  parseSbCustomEffects,
  type ISbCustomEffect
} from "@dedomed/lib/sbEffects/sbEffectsConfig";
import AppButton from "@/components/AppButton.vue";
import AppInput from "@/components/AppInput.vue";
import AppSelect from "@/components/AppSelect.vue";
import AppToggle from "@/components/AppToggle.vue";
import LabeledToggleRow from "@/components/LabeledToggleRow.vue";
import type { ISbEffectsSettings } from "@dedomed/lib/sbEffects/sbEffectsConfig";
import { AutodartsToolsConfig, type IConfig } from "@/utils/storage";

type SbEffectToggleKey = {
  [K in keyof ISbEffectsSettings]: ISbEffectsSettings[K] extends boolean ? K : never;
}[keyof ISbEffectsSettings];

const effectTriggerRows: { key: SbEffectToggleKey; title: string }[] = [
  { key: "enableMiss", title: "Miss" },
  { key: "enableDouble", title: "Double" },
  { key: "enableTriple", title: "Triple (generisch)" },
  { key: "enableBull", title: "Bull (25)" },
  { key: "enableDBull", title: "Double Bull" },
  { key: "enableT20", title: "T20" },
  { key: "enableT19", title: "T19" },
  { key: "enableT18", title: "T18" },
  { key: "enableT17", title: "T17" },
  { key: "enableHigh100", title: "High 100+" },
  { key: "enableHigh140", title: "High 140+" },
  { key: "enable180", title: "180" },
  { key: "enableNoScore", title: "No Score" },
  { key: "enableWaschmaschine", title: "Waschmaschine" },
  { key: "enableBust", title: "Bust" },
  { key: "enableWinner", title: "Winner" },
  { key: "enableMyTurnStart", title: "Mein Zug" },
  { key: "enableOpponentTurnStart", title: "Gegner Zug" },
];

const emit = defineEmits<{ toggle: [id: string]; settingChange: [] }>();

const config = ref<IConfig>();
const imageUrl = browser.runtime.getURL("/images/streamerbot-connection.png");
const newEffect = reactive({ name: "", trigger: "" });

const turnModeOptions = [
  { label: "Pro Spielername", value: "player_name" },
  { label: "Mein Zug / Gegner", value: "my_opponent" }
];

const customEffects = computed({
  get() {
    return parseSbCustomEffects(config.value?.sbEffects?.customEffectsJson || "[]");
  },
  set(list: ISbCustomEffect[]) {
    if (!config.value?.sbEffects) return;
    config.value.sbEffects.customEffectsJson = JSON.stringify(list);
  }
});

function addCustomEffect() {
  const name = String(newEffect.name || "").trim();
  const trigger = String(newEffect.trigger || "").trim().toLowerCase();
  if (!name || !trigger) return;
  const id = `fx_${Date.now()}`;
  const key = `custom_${id}`;
  const next = customEffects.value.concat([{ id, key, name, trigger, enabled: true }]);
  customEffects.value = next;
  if (config.value?.sbEffects) {
    config.value.sbEffects.actions = { ...config.value.sbEffects.actions, [key]: name };
  }
  newEffect.name = "";
  newEffect.trigger = "";
}

function setFxEnabled(id: string, enabled: boolean) {
  customEffects.value = customEffects.value.map((x) =>
    x.id === id ? { ...x, enabled: !!enabled } : x
  );
}

function removeCustomEffect(id: string) {
  const item = customEffects.value.find((x) => x.id === id);
  customEffects.value = customEffects.value.filter((x) => x.id !== id);
  if (item && config.value?.sbEffects?.actions) {
    const actions = { ...config.value.sbEffects.actions };
    delete actions[item.key];
    config.value.sbEffects.actions = actions;
  }
}

onMounted(async () => {
  config.value = await AutodartsToolsConfig.getValue();
});

watch(
  config,
  async (_, old) => {
    if (!old || !config.value) return;
    await AutodartsToolsConfig.setValue(toRaw(config.value));
    emit("settingChange");
  },
  { deep: true }
);

async function toggleFeature() {
  if (!config.value?.sbEffects) return;
  const was = config.value.sbEffects.enabled;
  config.value.sbEffects.enabled = !was;
  if (!was) {
    await nextTick();
    emit("toggle", "streamerbot-effects");
  }
}
</script>
