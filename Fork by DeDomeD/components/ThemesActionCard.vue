<template>
  <div class="adt-container h-56 transition-transform hover:-translate-y-0.5">
    <div class="relative z-10 flex h-full flex-col justify-between p-1">
      <div>
        <h3 class="mb-1 flex flex-wrap items-center font-bold uppercase">
          {{ title }}
          <AdmFeatureTags />
        </h3>
        <p class="w-2/3 text-white/70">
          {{ description }}
        </p>
        <slot name="body" />
      </div>
      <div class="mt-4 flex flex-wrap gap-2">
        <slot name="actions" />
      </div>
    </div>
    <div
      v-if="previewBg"
      class="gradient-mask-left absolute inset-y-0 right-0 w-2/3"
    >
      <div
        class="size-full opacity-80"
        :style="{ background: previewBg }"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import AdmFeatureTags from "@dedomed/components/AdmFeatureTags.vue";

defineProps<{
  title: string;
  description: string;
  previewBg?: string;
}>();
</script>
