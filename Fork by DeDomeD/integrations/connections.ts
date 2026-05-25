import { DEFAULT_CONNECTION_SETTINGS, type AdmConnectionSettings } from "@dedomed/lib/connectionTypes";
import { applyConnectionSettings, startConnectionsFromSettings } from "@dedomed/lib/connectionsRuntime";
import { ensureObsZoomRuntime, getAdmObsApi, syncObsZoomRuntime } from "@dedomed/lib/obsZoom/admObsZoomRuntime";
import { getObsStatus, retryObsConnection } from "@dedomed/lib/obsConnection";
import { AutodartsToolsConfig } from "@/utils/storage";
import { connectSbOnceForTest, getSbStatus, retrySbConnection } from "@dedomed/lib/sbConnection";
import {
  applyWledControllersSettings,
  getWledControllerStatuses,
  pickWledConnectionsSettings,
  retryWledController,
  startWledControllersFromSettings,
  testWledControllerUrl
} from "@dedomed/lib/wledControllersRuntime";

export type { AdmConnectionSettings };

export function pickConnectionSettings(config: Record<string, unknown> | null | undefined): AdmConnectionSettings {
  const c = config || {};
  return {
    obsEnabled: c.obsEnabled !== false,
    obsUrl: String(c.obsUrl || DEFAULT_CONNECTION_SETTINGS.obsUrl).trim(),
    obsPassword: String(c.obsPassword || ""),
    sbEnabled: c.sbEnabled !== false,
    sbUrl: String(c.sbUrl || DEFAULT_CONNECTION_SETTINGS.sbUrl).trim(),
    sbPassword: String(c.sbPassword || "")
  };
}

export function setupDedomedConnections(config: Record<string, unknown> | null | undefined) {
  startConnectionsFromSettings(pickConnectionSettings(config));
  startWledControllersFromSettings(pickWledConnectionsSettings(config));
}

export function syncDedomedConnections(config: Record<string, unknown> | null | undefined) {
  applyConnectionSettings(pickConnectionSettings(config));
  applyWledControllersSettings(pickWledConnectionsSettings(config));
}

export async function handleDedomedConnectionsMessage(message: { type?: string }): Promise<unknown> {
  if (message.type === "ADM_GET_OBS_STATUS") {
    return { ok: true, status: getObsStatus() };
  }
  if (message.type === "ADM_GET_SB_STATUS") {
    return { ok: true, status: getSbStatus() };
  }
  if (message.type === "ADM_OBS_RETRY") {
    const statusOk = await retryObsConnection();
    let zoomOk = false;
    try {
      await syncObsZoomRuntime(await AutodartsToolsConfig.getValue());
      await ensureObsZoomRuntime();
      zoomOk = !!(await getAdmObsApi().retryObsConnection?.());
    } catch {
      zoomOk = false;
    }
    return { ok: !!(statusOk || zoomOk) };
  }
  if (message.type === "ADM_SB_RETRY") {
    retrySbConnection();
    return { ok: true };
  }
  if (message.type === "ADM_SB_TEST") {
    const cfg = message as { url?: string; password?: string };
    const ok = await connectSbOnceForTest(String(cfg.url || ""), String(cfg.password || ""));
    return { ok };
  }
  if (message.type === "ADM_GET_WLED_STATUSES") {
    return { ok: true, statuses: getWledControllerStatuses() };
  }
  if (message.type === "ADM_WLED_RETRY") {
    const id = String((message as { id?: string }).id || "");
    const ok = await retryWledController(id);
    return { ok };
  }
  if (message.type === "ADM_WLED_TEST_URL") {
    const ok = await testWledControllerUrl(String((message as { url?: string }).url || ""));
    return { ok };
  }
  return undefined;
}
