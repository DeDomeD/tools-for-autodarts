export type ThemeLayout = "horizontal" | "vertical";

export interface GalleryThemeCard {
  id: string;
  label: string;
  layout: ThemeLayout;
  description: string;
  previewBg: string;
  previewPanel?: string;
  previewAccent?: string;
  previewAccentSoft?: string;
  previewGlow?: string;
  /** Data-URL oder https-Thumbnail, falls vorhanden */
  previewImageUrl?: string;
  previewImageRef?: string;
  /** Match-Hintergrund (data: oder https) für Mini-Vorschau */
  backgroundImageUrl?: string;
  stylebotThumbUrl?: string;
  /** JSON-Pack-URL (tobyleif o.ä.) — Vorschau wird im Background geladen */
  stylebotPackUrl?: string;
  active: boolean;
  favorite: boolean;
}
