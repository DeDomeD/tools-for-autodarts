import type { IConfig } from "@/utils/storage";

export interface IObsZoomSettings {
  enabled: boolean;
  obsZoomSceneName: string;
  obsZoomTargetSource: string;
  obsZoomDurationMs: number;
  obsZoomStrength: number;
  obsZoomMoveEasingType: number;
  obsZoomMoveEasingFunction: number;
  obsZoomIncludeSingles: boolean;
  obsZoomIncludeDoubles: boolean;
  obsZoomIncludeTriples: boolean;
  checkoutTriggerThreshold: number;
  obsZoomBullOffZoom: boolean;
  obsZoomStickyTriple20: boolean;
  obsZoomStickyTriple19: boolean;
  obsZoomCustomCheckoutLines: string;
  obsZoomPlayerNamesList: string;
  obsZoomLastTestTrigger: string;
  obsZoomEffectsJson: string;
}

export const defaultObsZoomSettings: IObsZoomSettings = {
  enabled: false,
  obsZoomSceneName: "",
  obsZoomTargetSource: "",
  obsZoomDurationMs: 450,
  obsZoomStrength: 150,
  obsZoomMoveEasingType: 3,
  obsZoomMoveEasingFunction: 2,
  obsZoomIncludeSingles: true,
  obsZoomIncludeDoubles: true,
  obsZoomIncludeTriples: true,
  checkoutTriggerThreshold: 170,
  obsZoomBullOffZoom: false,
  obsZoomStickyTriple20: false,
  obsZoomStickyTriple19: false,
  obsZoomCustomCheckoutLines: "",
  obsZoomPlayerNamesList: "",
  obsZoomLastTestTrigger: "T20",
  obsZoomEffectsJson: "[]"
};

export const OBS_ZOOM_CUSTOM_CHECKOUT_PRESETS = [
  "40 : S20 D10",
  "36 : S20 D8",
  "32 : S16 D8",
  "170 : T20 T20 Bull",
  "130 : T20 S20 Bull"
];

export function pickObsZoomSettings(config: IConfig | null | undefined): IObsZoomSettings {
  const raw = (config?.obsZoom || {}) as Partial<IObsZoomSettings>;
  return {
    enabled: raw.enabled === true,
    obsZoomSceneName: String(raw.obsZoomSceneName || ""),
    obsZoomTargetSource: String(raw.obsZoomTargetSource || ""),
    obsZoomDurationMs: Number.isFinite(Number(raw.obsZoomDurationMs))
      ? Math.trunc(Number(raw.obsZoomDurationMs))
      : 450,
    obsZoomStrength: Number.isFinite(Number(raw.obsZoomStrength))
      ? Math.trunc(Number(raw.obsZoomStrength))
      : 150,
    obsZoomMoveEasingType: Number.isFinite(Number(raw.obsZoomMoveEasingType))
      ? Math.trunc(Number(raw.obsZoomMoveEasingType))
      : 3,
    obsZoomMoveEasingFunction: Number.isFinite(Number(raw.obsZoomMoveEasingFunction))
      ? Math.trunc(Number(raw.obsZoomMoveEasingFunction))
      : 2,
    obsZoomIncludeSingles: raw.obsZoomIncludeSingles !== false,
    obsZoomIncludeDoubles: raw.obsZoomIncludeDoubles !== false,
    obsZoomIncludeTriples: raw.obsZoomIncludeTriples !== false,
    checkoutTriggerThreshold: Number.isFinite(Number(raw.checkoutTriggerThreshold))
      ? Math.trunc(Number(raw.checkoutTriggerThreshold))
      : 170,
    obsZoomBullOffZoom: raw.obsZoomBullOffZoom === true,
    obsZoomStickyTriple20: raw.obsZoomStickyTriple20 === true,
    obsZoomStickyTriple19: raw.obsZoomStickyTriple19 === true,
    obsZoomCustomCheckoutLines: String(raw.obsZoomCustomCheckoutLines || ""),
    obsZoomPlayerNamesList: String(raw.obsZoomPlayerNamesList || ""),
    obsZoomLastTestTrigger: String(raw.obsZoomLastTestTrigger || "T20").trim() || "T20",
    obsZoomEffectsJson: String(raw.obsZoomEffectsJson || "[]")
  };
}

/** Flat shape for ADM obs-zoom engine + obs-client (getSettings). */
export function obsZoomToEngineSettings(config: IConfig | null | undefined) {
  const z = pickObsZoomSettings(config);
  return {
    installedModules: [ "obszoom" ],
    obsEnabled: config?.obsEnabled !== false,
    obsUrl: String(config?.obsUrl || "ws://127.0.0.1:4455/").trim(),
    obsPassword: String(config?.obsPassword || ""),
    sbEnabled: config?.sbEnabled !== false,
    sbUrl: String(config?.sbUrl || "ws://127.0.0.1:8080/").trim(),
    sbPassword: String(config?.sbPassword || ""),
    ...z
  };
}
