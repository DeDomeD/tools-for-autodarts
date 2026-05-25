import type {
  IConfig,
  IWledController,
  IWledMatrixDisplay,
  IWledMatrixSettings,
  WledMatrixOutputMode
} from "@/utils/storage";

export type {
  IWledMatrixDisplay,
  IWledMatrixSettings,
  WledMatrixOutputMode
};

export type WledMatrixOrientation =
  | "horizontal"
  | "horizontal_mirror"
  | "vertical"
  | "vertical_mirror";

export const WLED_MATRIX_DIM_MAX = 128;
export const WLED_MATRIX_LED_MAX = 2048;

export const defaultWledMatrixSettings: IWledMatrixSettings = {
  enabled: false,
  output: "wled_leds",
  showScores: true,
  showPlayerTurn: true,
  player0Url: "",
  player1Url: "",
  minIntervalMs: 400,
  arrowMs: 600,
  fgHex: "#FFFFFF",
  arrowHex: "#00E5FF",
  displays: [
    {
      id: "m1",
      controllerId: "",
      segmentId: 0,
      w: 16,
      h: 16,
      serpentine: false,
      scanMode: "rows",
      mirrorX: false,
      segmentLabel: "Spieler 1"
    },
    {
      id: "m2",
      controllerId: "",
      segmentId: 0,
      w: 16,
      h: 16,
      serpentine: false,
      scanMode: "rows",
      mirrorX: false,
      segmentLabel: "Spieler 2"
    }
  ]
};

function clampDims(w0: number, h0: number) {
  let w = Math.max(1, Math.min(WLED_MATRIX_DIM_MAX, Math.trunc(w0) || 16));
  let h = Math.max(1, Math.min(WLED_MATRIX_DIM_MAX, Math.trunc(h0) || 16));
  while (w * h > WLED_MATRIX_LED_MAX && h > 1) h -= 1;
  while (w * h > WLED_MATRIX_LED_MAX && w > 1) w -= 1;
  return { w, h };
}

function parseOrientation(raw: unknown): {
  scanMode: "rows" | "cols";
  mirrorX: boolean;
} {
  let o = String(raw ?? "")
    .trim()
    .toLowerCase()
    .replace(/-/g, "_");
  if (!o && String((raw as { scanMode?: string })?.scanMode || "").toLowerCase() === "cols") {
    o = "vertical";
  }
  if (!o) o = "horizontal";
  if (o === "rows") o = "horizontal";
  if (o === "cols") o = "vertical";
  const mirrorX = o.includes("mirror");
  const vertical = o.startsWith("vertical");
  return { scanMode: vertical ? "cols" : "rows", mirrorX };
}

export function normalizeWledMatrixDisplay(
  raw: Partial<IWledMatrixDisplay> | null | undefined,
  controllers: IWledController[],
  idx: number
): IWledMatrixDisplay {
  const cid =
    String(raw?.controllerId || "").trim() || String(controllers[0]?.id || "").trim();
  const { w, h } = clampDims(Number(raw?.w), Number(raw?.h));
  const po = parseOrientation(raw?.orientation ?? raw?.scanMode);
  return {
    id: String(raw?.id || `m_${idx + 1}`).trim(),
    controllerId: cid,
    segmentId: Math.max(0, Math.min(31, Math.trunc(Number(raw?.segmentId) || 0))),
    w,
    h,
    serpentine: raw?.serpentine === true,
    scanMode: po.scanMode,
    mirrorX: po.mirrorX,
    segmentLabel: String(raw?.segmentLabel || "").trim()
  };
}

export function pickWledMatrixSettings(config: IConfig | null | undefined): IWledMatrixSettings {
  const raw = (config?.wledMatrix || {}) as Partial<IWledMatrixSettings>;
  const controllers = config?.wledConnections?.controllers || [];
  const displaysRaw = Array.isArray(raw.displays) ? raw.displays : [];
  let displays = displaysRaw.map((d, i) =>
    normalizeWledMatrixDisplay(d as IWledMatrixDisplay, controllers, i)
  );
  if (!displays.length) {
    displays = defaultWledMatrixSettings.displays.map((d, i) =>
      normalizeWledMatrixDisplay(
        { ...d, controllerId: controllers[i]?.id || controllers[0]?.id || "" },
        controllers,
        i
      )
    );
  }
  return {
    enabled: raw.enabled === true,
    output: raw.output === "pixelit" ? "pixelit" : "wled_leds",
    showScores: raw.showScores !== false,
    showPlayerTurn: raw.showPlayerTurn !== false,
    player0Url: String(raw.player0Url || ""),
    player1Url: String(raw.player1Url || ""),
    minIntervalMs: Number.isFinite(Number(raw.minIntervalMs))
      ? Math.trunc(Number(raw.minIntervalMs))
      : 400,
    arrowMs: Number.isFinite(Number(raw.arrowMs)) ? Math.trunc(Number(raw.arrowMs)) : 600,
    fgHex: String(raw.fgHex || "#FFFFFF"),
    arrowHex: String(raw.arrowHex || "#00E5FF"),
    displays
  };
}

/** Flat ADM engine settings object (engineCore.js). */
export function wledMatrixToEngineSettings(config: IConfig | null | undefined) {
  const m = pickWledMatrixSettings(config);
  const controllers = (config?.wledConnections?.controllers || []).map((c, i) => ({
    id: String(c.id || `ctrl_${i + 1}`).trim(),
    name: String(c.name || "").trim(),
    endpoint: String(c.url || "").trim()
  }));
  const displaysJson = m.displays.map((d) => ({
    id: d.id,
    controllerId: d.controllerId,
    segmentId: d.segmentId,
    w: d.w,
    h: d.h,
    serpentine: d.serpentine,
    orientation:
      d.scanMode === "cols"
        ? d.mirrorX
          ? "vertical_mirror"
          : "vertical"
        : d.mirrorX
          ? "horizontal_mirror"
          : "horizontal",
    segmentLabel: d.segmentLabel
  }));
  const d0 = m.displays[0];
  const d1 = m.displays[1] || m.displays[0];
  return {
    wledControllersJson: JSON.stringify(controllers),
    wledMatrixShowScores: m.showScores,
    wledMatrixShowPlayerTurn: m.showPlayerTurn,
    wledMatrixPlayer0Url: m.player0Url,
    wledMatrixPlayer1Url: m.player1Url,
    wledMatrixMinIntervalMs: m.minIntervalMs,
    wledMatrixArrowMs: m.arrowMs,
    wledMatrixOutput: m.output,
    wledMatrixWledFgHex: m.fgHex,
    wledMatrixWledArrowHex: m.arrowHex,
    wledMatrixWledDisplaysJson: JSON.stringify(displaysJson),
    wledMatrixWledControllerId0: d0?.controllerId || "",
    wledMatrixWledControllerId1: d1?.controllerId || "",
    wledMatrixWledSegmentId: d0?.segmentId ?? 0,
    wledMatrixWledWidth: d0?.w ?? 16,
    wledMatrixWledHeight: d0?.h ?? 16,
    wledMatrixWledSerpentine: d0?.serpentine === true,
    wledMatrixWledScanMode: d0?.scanMode === "cols" ? "cols" : "rows"
  };
}
