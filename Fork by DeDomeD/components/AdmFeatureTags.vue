<template>
  <span
    class="inline-flex flex-wrap items-center"
    :class="compact ? 'ml-1.5 gap-1' : 'ml-2 gap-1.5'"
  >
    <span
      v-for="label in tagLabels"
      :key="label"
      class="shrink-0 rounded bg-amber-500/80 px-1.5 py-0.5 text-xs font-medium text-black"
    >
      {{ label }}
    </span>
  </span>
</template>

<script setup lang="ts">
/** Gleiches Design wie upstream „BETA“-Badge auf Feature-Kacheln. */
withDefaults(
  defineProps<{
    /** Kleinere Abstände (z. B. unter Toolbar-Buttons). */
    compact?: boolean;
  }>(),
  { compact: false }
);

const tagLabels = [ "DDD", "ALPHA" ] as const;
</script>
