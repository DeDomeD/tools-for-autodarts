import "@dedomed/assets/adm-matrix-config.css";
import { wledMatrixToEngineSettings } from "@dedomed/lib/wledMatrix/wledMatrixConfig";
import { AutodartsToolsConfig } from "@/utils/storage";

declare global {
  // eslint-disable-next-line no-var
  var __ADM_MATRIX_SETTINGS_LOADER__: (() => Promise<Record<string, unknown>>) | undefined;
}

globalThis.__ADM_MATRIX_SETTINGS_LOADER__ = async () =>
  wledMatrixToEngineSettings(await AutodartsToolsConfig.getValue());

await import("@dedomed/lib/wledMatrix/matrix-config-legacy.js");
