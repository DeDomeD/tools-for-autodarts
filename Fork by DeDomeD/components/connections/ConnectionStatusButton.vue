<template>
  <button
    type="button"
    class="flex min-w-[140px] flex-1 items-center justify-between rounded-md border px-3 py-2.5 text-left transition-colors"
    :class="statusClass"
    @click="$emit('retry')"
  >
    <span class="font-semibold text-white">{{ label }}</span>
    <span class="text-xs" :class="textClass">{{ statusLabel }}</span>
  </button>
</template>

<script setup lang="ts">
import type { ConnectionStatus } from "@dedomed/lib/connectionTypes";

const props = defineProps<{
  label: string;
  status: ConnectionStatus;
}>();

defineEmits<{ retry: [] }>();

const statusLabel = computed(() => {
  const s = props.status?.state || "unknown";
  if (s === "connected") return "Verbunden";
  if (s === "connecting") return "Verbindet…";
  if (props.status?.exhausted) return "Abgebrochen";
  if (props.status?.lastError) return props.status.lastError;
  return "Getrennt";
});

const statusClass = computed(() => {
  const s = props.status?.state;
  if (s === "connected") return "border-emerald-500/40 bg-emerald-500/10";
  if (s === "connecting") return "border-blue-400/40 bg-blue-500/10";
  return "border-white/15 bg-white/5 hover:bg-white/10";
});

const textClass = computed(() => {
  const s = props.status?.state;
  if (s === "connected") return "text-emerald-300";
  if (s === "connecting") return "text-blue-300";
  return "text-white/50";
});
</script>
