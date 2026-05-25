<template>
  <div
    class="adm-tools-gallery-match-preview communityGalleryPreviewShell communityPreview communityPreview--galleryMock communityPreview--compactHero"
    :class="layout === 'vertical' ? 'communityPreview--scoreTop' : 'communityPreview--scoreSide'"
    :style="shellStyle"
  >
    <div
      v-if="backgroundSrc"
      class="communityPreviewPhotoHost communityPreviewPhotoHost--bg"
    >
      <img
        class="communityPreviewImage"
        :src="backgroundSrc"
        alt=""
        loading="lazy"
        referrerpolicy="no-referrer"
      >
    </div>
    <div
      v-if="photoSrc && !photoFailed"
      class="communityPreviewPhotoHost"
    >
      <img
        class="communityPreviewImage"
        :src="photoSrc"
        alt=""
        loading="lazy"
        referrerpolicy="no-referrer"
        @error="photoFailed = true"
      >
    </div>

    <div
      class="communityPreviewGameMock communityPreviewGameMock--noTopLabel"
      aria-hidden="true"
    >
      <div
        class="communityPreviewFallback"
        :class="layout === 'vertical' ? 'communityPreviewFallback--scoreTop' : 'communityPreviewFallback--scoreSide'"
      >
        <div class="communityPreviewTop">
          <span class="communityDot" />
          <span class="communityPill" />
          <span class="communityChip wide" />
        </div>

        <template v-if="layout === 'vertical'">
          <div class="communityPreviewScoreTopRow">
            <div class="communityPreviewPlayer active">
              <span class="communityAvatar" />
              <span class="communityLine" />
              <span class="communityLine short" />
              <span class="communityScore" />
            </div>
            <div class="communityPreviewPlayer">
              <span class="communityAvatar" />
              <span class="communityLine" />
              <span class="communityLine short" />
              <span class="communityScore dim" />
            </div>
          </div>
          <div class="communityPreviewBoardRingWrap">
            <div
              class="communityPreviewDartboard"
              v-html="dartboardSvg"
            />
          </div>
        </template>

        <template v-else>
          <div class="communityPreviewScoreSideStage">
            <div class="communityPreviewScoreSideCol">
              <div class="communityPreviewPlayer active tall">
                <span class="communityAvatar" />
                <span class="communityLine" />
                <span class="communityLine short" />
                <span class="communityScore" />
              </div>
            </div>
            <div class="communityPreviewBoardRingWrap">
              <div
                class="communityPreviewDartboard"
                v-html="dartboardSvg"
              />
            </div>
            <div class="communityPreviewScoreSideCol">
              <div class="communityPreviewPlayer tall">
                <span class="communityAvatar" />
                <span class="communityLine" />
                <span class="communityLine short" />
                <span class="communityScore dim" />
              </div>
            </div>
          </div>
        </template>

        <div class="communityPreviewFooter">
          <span class="communityChip" />
          <span class="communityChip" />
          <span class="communityChip wide" />
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { galleryMiniDartboardSvg } from "@dedomed/lib/galleryMiniDartboard";

const props = withDefaults(
  defineProps<{
    layout: "horizontal" | "vertical";
    previewBg: string;
    previewPanel?: string;
    previewAccent?: string;
    previewAccentSoft?: string;
    previewGlow?: string;
    backgroundSrc?: string;
    photoSrc?: string;
  }>(),
  {
    previewPanel: "rgba(17,24,39,.86)",
    previewAccent: "#19c7ff",
    previewAccentSoft: "rgba(25,199,255,.18)",
    previewGlow: "rgba(25,199,255,.22)"
  }
);

const photoFailed = ref(false);
const dartboardSvg = galleryMiniDartboardSvg();

const shellStyle = computed(() => ({
  "--preview-bg": props.previewBg,
  "--preview-panel": props.previewPanel,
  "--preview-accent": props.previewAccent,
  "--preview-accent-soft": props.previewAccentSoft,
  "--preview-glow": props.previewGlow
}));

watch(
  () => props.photoSrc,
  () => {
    photoFailed.value = false;
  }
);
</script>

<style src="@dedomed/assets/theme-gallery-match-preview.css"></style>
