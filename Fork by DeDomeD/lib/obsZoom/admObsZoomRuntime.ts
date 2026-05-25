import { sha256Base64 } from "@dedomed/lib/cryptoBase64";
import { obsZoomToEngineSettings } from "@dedomed/lib/obsZoom/obsZoomConfig";
import type { IConfig } from "@/utils/storage";

type AdmGlobal = {
  ADM?: {
    getSettings?: () => Record<string, unknown>;
    sha256Base64?: typeof sha256Base64;
    obsZoom?: {
      handleActionTrigger?: (key: string, payload?: Record<string, unknown>) => void;
      triggerTestInput?: (
        trigger: string,
        payload?: Record<string, unknown>
      ) => Promise<Record<string, unknown>>;
    };
    createObsMoveFilters?: (
      scene: string,
      source: string,
      opts: Record<string, unknown>
    ) => Promise<unknown>;
    deleteObsMoveFilters?: (
      scene: string,
      source: string,
      opts: Record<string, unknown>
    ) => Promise<unknown>;
    getObsScenes?: () => Promise<string[]>;
    getObsSceneSources?: (scene: string) => Promise<string[]>;
    exportObsMoveFilterSettings?: (scene: string) => Promise<unknown>;
    importObsMoveFilterSettings?: (doc: unknown) => Promise<unknown>;
    getObsMoveFilterBackup?: (scene: string) => Promise<unknown>;
    importObsMoveFilterBackup?: (backup: unknown) => Promise<unknown>;
    retryObsConnection?: () => Promise<boolean>;
  };
};

let configProvider: () => IConfig | null = () => null;
let booted = false;

function adm(): NonNullable<AdmGlobal["ADM"]> {
  const g = globalThis as AdmGlobal;
  if (!g.ADM) g.ADM = {};
  return g.ADM;
}

export function configureObsZoomRuntime(getConfig: () => IConfig | null) {
  configProvider = getConfig;
}

export async function ensureObsZoomRuntime() {
  if (booted) return;
  booted = true;
  const a = adm();
  a.getSettings = () => obsZoomToEngineSettings(configProvider());
  a.sha256Base64 = sha256Base64;
  await import("@dedomed/lib/obsZoom/obsZoomObsClient.js");
  await import("@dedomed/lib/obsZoom/obsZoomEngineCore.js");
}

export async function syncObsZoomRuntime(config: IConfig | null) {
  await ensureObsZoomRuntime();
  adm().getSettings = () => obsZoomToEngineSettings(config);
}

export function getAdmObsZoom() {
  return adm().obsZoom;
}

export function getAdmObsApi() {
  return adm();
}
