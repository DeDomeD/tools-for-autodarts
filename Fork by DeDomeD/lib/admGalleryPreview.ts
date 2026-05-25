import { safeRuntimeSendMessage } from "@dedomed/lib/extensionRuntime";
import type { GalleryThemeCard } from "@dedomed/lib/galleryThemeCard";

export type ResolvedGalleryPreview = {
  foregroundSrc: string;
  backgroundSrc: string;
};

function pickDirectUrl(raw: string) {
  const v = String(raw || "").trim();
  if (v.startsWith("data:image/") || v.startsWith("http://") || v.startsWith("https://")) return v;
  return "";
}

async function resolveGalleryThumbRef(imageRef: string) {
  const res = await safeRuntimeSendMessage<{ ok?: boolean; dataUrl?: string }>({
    type: "ADM_GALLERY_THUMB_GET",
    ref: imageRef
  });
  if (res?.ok && String(res.dataUrl || "").startsWith("data:image/")) {
    return String(res.dataUrl);
  }
  return "";
}

async function resolveStylebotPackPreview(packUrl: string) {
  const res = await safeRuntimeSendMessage<{ ok?: boolean; url?: string }>({
    type: "ADM_STYLEBOT_PACK_PREVIEW",
    packUrl
  });
  return pickDirectUrl(String(res?.url || ""));
}

/** Vorschau inkl. optionalem Match-Hintergrundbild für Mini-Kacheln. */
export async function resolveGalleryCardPreview(
  card: GalleryThemeCard
): Promise<ResolvedGalleryPreview> {
  const backgroundSrc = pickDirectUrl(card.backgroundImageUrl || "");

  const direct = pickDirectUrl(card.previewImageUrl || "");
  if (direct) return { foregroundSrc: direct, backgroundSrc };

  const thumb = pickDirectUrl(card.stylebotThumbUrl || "");
  if (thumb) return { foregroundSrc: thumb, backgroundSrc };

  const imageRef = String(card.previewImageRef || "").trim();
  if (imageRef) {
    const fromIdb = await resolveGalleryThumbRef(imageRef);
    if (fromIdb) return { foregroundSrc: fromIdb, backgroundSrc };
  }

  const packUrl = String(card.stylebotPackUrl || "").trim();
  if (packUrl) {
    const fromPack = await resolveStylebotPackPreview(packUrl);
    if (fromPack) return { foregroundSrc: fromPack, backgroundSrc };
  }

  return { foregroundSrc: "", backgroundSrc };
}
