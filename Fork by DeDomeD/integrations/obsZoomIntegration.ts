import {
  ensureObsZoomRuntime,
  getAdmObsApi,
  getAdmObsZoom,
  syncObsZoomRuntime
} from "@dedomed/lib/obsZoom/admObsZoomRuntime";
import { pickObsZoomSettings } from "@dedomed/lib/obsZoom/obsZoomConfig";
import { AutodartsToolsConfig, type IConfig } from "@/utils/storage";

export async function setupObsZoomFromConfig(config: IConfig | null) {
  const z = pickObsZoomSettings(config);
  if (!z.enabled) return;
  await syncObsZoomRuntime(config);
}

function obsZoomError(error: unknown) {
  return String((error as Error)?.message || error || "unknown_error");
}

function firstFilterError(errors: unknown[]) {
  const first = errors[0];
  if (!first || typeof first !== "object") return "filter_errors";
  const row = first as { filterName?: string; error?: string };
  const name = String(row.filterName || "").trim();
  const err = String(row.error || "").trim();
  if (name && err) return `${name}: ${err}`;
  return err || "filter_errors";
}

async function prepareObsZoomRuntime(): Promise<IConfig> {
  const config = await AutodartsToolsConfig.getValue();
  await syncObsZoomRuntime(config);
  return config;
}

function assertObsConnectionAllowed(config: IConfig) {
  if (config.obsEnabled === false) {
    throw new Error("obs_disabled");
  }
}

const filterOptionsFromMessage = (message: {
  includeSingles?: boolean;
  includeDoubles?: boolean;
  includeTriples?: boolean;
}) => ({
  includeBase: true,
  includeSingles: message.includeSingles !== false,
  includeDoubles: message.includeDoubles !== false,
  includeTriples: message.includeTriples !== false
});

export async function handleObsZoomMessage(message: {
  type?: string;
  sceneName?: string;
  sourceName?: string;
  trigger?: string;
  payload?: Record<string, unknown>;
  mode?: string;
  duration?: number;
  easing?: number;
  easingFunction?: number;
  includeSingles?: boolean;
  includeDoubles?: boolean;
  includeTriples?: boolean;
  doc?: unknown;
  backup?: unknown;
}): Promise<unknown> {
  const type = String(message?.type || "");
  if (!type.startsWith("OBS_") && type !== "OBS_ZOOM_TRIGGER_TEST") return undefined;

  try {
    const config = await prepareObsZoomRuntime();
    assertObsConnectionAllowed(config);
    await ensureObsZoomRuntime();
    const api = getAdmObsApi();

    if (!api.createObsMoveFilters && message.type.startsWith("OBS_")) {
      throw new Error("obs_zoom_runtime_missing");
    }

    if (message.type === "OBS_GET_SCENES") {
      const scenes = await api.getObsScenes?.();
      return { ok: true, scenes: scenes || [] };
    }
    if (message.type === "OBS_GET_SCENE_SOURCES") {
      const sources = await api.getObsSceneSources?.(String(message.sceneName || ""));
      return { ok: true, sources: sources || [] };
    }
    if (message.type === "OBS_CREATE_MOVE_FILTERS") {
      const filterOpts = filterOptionsFromMessage(message);
      const result = (await api.createObsMoveFilters?.(
        String(message.sceneName || ""),
        String(message.sourceName || ""),
        {
          mode: message.mode,
          duration: message.duration,
          easing: message.easing,
          easingFunction: message.easingFunction,
          ...filterOpts
        }
      )) as {
        errors?: unknown[];
        created?: number;
        updated?: number;
        verified?: number;
        moveFilterKind?: string;
      } | undefined;
      const errors = Array.isArray(result?.errors) ? result.errors : [];
      const verified = Number(result?.verified) || 0;
      const ok = verified > 0;
      return {
        ok,
        ...(result || {}),
        error: ok ? undefined : firstFilterError(errors) || "filters_not_verified"
      };
    }
    if (message.type === "OBS_DELETE_MOVE_FILTERS") {
      const filterOpts = filterOptionsFromMessage(message);
      const result = (await api.deleteObsMoveFilters?.(
        String(message.sceneName || ""),
        String(message.sourceName || ""),
        filterOpts
      )) as { errors?: unknown[]; deleted?: number; verified?: number } | undefined;
      const errors = Array.isArray(result?.errors) ? result.errors : [];
      const deleted = Number(result?.deleted) || 0;
      const ok = errors.length === 0 || deleted > 0;
      return {
        ok,
        ...(result || {}),
        error: ok ? undefined : firstFilterError(errors)
      };
    }
    if (message.type === "OBS_EXPORT_MOVE_FILTER_SETTINGS") {
      const payload = await api.exportObsMoveFilterSettings?.(String(message.sceneName || ""));
      return { ok: true, payload };
    }
    if (message.type === "OBS_IMPORT_MOVE_FILTER_SETTINGS") {
      const result = await api.importObsMoveFilterSettings?.(message.doc);
      return { ok: true, ...(result as object) };
    }
    if (message.type === "OBS_EXPORT_MOVE_FILTER_BACKUP") {
      const result = await api.getObsMoveFilterBackup?.(String(message.sceneName || ""));
      return { ok: true, ...(result as object) };
    }
    if (message.type === "OBS_IMPORT_MOVE_FILTER_BACKUP") {
      const result = await api.importObsMoveFilterBackup?.(message.backup);
      return { ok: true, ...(result as object) };
    }
    if (message.type === "OBS_ZOOM_TRIGGER_TEST") {
      const zoom = pickObsZoomSettings(config);
      if (!zoom.obsZoomSceneName) {
        return { ok: false, error: "missing_scene_name" };
      }
      if (!zoom.obsZoomTargetSource) {
        return { ok: false, error: "missing_source_name" };
      }
      const connected = await api.retryObsConnection?.();
      if (!connected) {
        return { ok: false, error: "obs_not_connected" };
      }
      const result = await getAdmObsZoom()?.triggerTestInput?.(
        String(message.trigger || ""),
        {
          ...(message.payload || {}),
          effect: "manual_test"
        }
      );
      return {
        ok: !!result?.ok,
        ...(result || {}),
        error: result?.ok ? undefined : String(result?.error || result?.reason || "filter_not_found")
      };
    }
    if (message.type === "OBS_RETRY") {
      const ok = await api.retryObsConnection?.();
      return { ok: !!ok };
    }
  } catch (error) {
    return { ok: false, error: obsZoomError(error) };
  }

  return undefined;
}
