/** Built-in Themes für Config-Kacheln (horizontal + vertikal). */

export type ThemeLayout = "horizontal" | "vertical";

export interface ThemeConfigTile {
  id: string;
  label: string;
  layout: ThemeLayout;
  description: string;
  /** CSS background für die Kachel-Vorschau (rechts). */
  previewBg: string;
}

export const THEME_CONFIG_TILES: ThemeConfigTile[] = [
  {
    id: "classic",
    label: "Classic",
    layout: "horizontal",
    description: "Originales Autodarts-Blau mit klassischen Panels.",
    previewBg: "linear-gradient(180deg, #2f3f8d 0%, #2c5fad 55%, #245aa3 100%)"
  },
  {
    id: "hue",
    label: "HUE",
    layout: "horizontal",
    description: "Arena-Farbverlauf mit einstellbaren Hue-Werten.",
    previewBg: "linear-gradient(135deg, #142032 0%, #163450 50%, #17351d 100%)"
  },
  {
    id: "minimal",
    label: "Dark",
    layout: "horizontal",
    description: "Dunkles Minimal-Layout mit reduzierten Schatten.",
    previewBg: "linear-gradient(180deg, #0b0f15 0%, #121821 100%)"
  },
  {
    id: "mrjames-ad-template",
    label: "AD Template",
    layout: "horizontal",
    description: "MrJames Stylebot-Template mit rotem Match-Look.",
    previewBg: "radial-gradient(120% 90% at 50% 0%, rgba(120,0,0,.9), rgba(0,0,0,.95))"
  },
  {
    id: "stack",
    label: "Stack",
    layout: "vertical",
    description: "Vertikales Layout mit blauem Verlauf.",
    previewBg: "linear-gradient(180deg, #1f2b54 0%, #2e4e89 52%, #2f6aaa 100%)"
  },
  {
    id: "focus",
    label: "Focus",
    layout: "vertical",
    description: "Kompaktes vertikales Fokus-Layout.",
    previewBg: "linear-gradient(180deg, #101827 0%, #0f1e33 100%)"
  },
  {
    id: "slate",
    label: "Slate",
    layout: "vertical",
    description: "Gedämpftes Slate-Theme für vertikale Ansicht.",
    previewBg: "linear-gradient(180deg, #202737 0%, #2a3247 45%, #38415b 100%)"
  }
];
