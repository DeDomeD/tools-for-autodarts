<template>
  <div class="flex w-full items-center justify-between gap-3 rounded-md border border-white/10 bg-black/20 px-3 py-2">
    <span class="min-w-0 flex-1 text-sm font-medium text-white">{{ title }}</span>
    <AppToggle
      :model-value="modelValue"
      :size="size"
      @update:model-value="$emit('update:modelValue', $event)"
    />
  </div>
</template>

<script setup lang="ts">
import AppToggle from "@/components/AppToggle.vue";

withDefaults(defineProps<{
  modelValue: boolean;
  title: string;
  size?: "xs" | "sm" | "md";
}>(), {
  size: "sm",
});

defineEmits<{ "update:modelValue": [value: boolean] }>();
</script>
