import type { AdmConnectionSettings } from "./connectionTypes";
import { configureObsConnection, ensureObsConnection, refreshObsConnection, stopObsConnection } from "./obsConnection";
import { configureSbConnection, ensureSbConnection, refreshSbConnection, stopSbConnection } from "./sbConnection";

let lastKey = "";

export function applyConnectionSettings(settings: AdmConnectionSettings) {
  const key = JSON.stringify(settings);
  if (key === lastKey) return;
  lastKey = key;

  configureObsConnection({
    enabled: settings.obsEnabled !== false,
    url: settings.obsUrl,
    password: settings.obsPassword
  });
  configureSbConnection({
    enabled: settings.sbEnabled !== false,
    url: settings.sbUrl,
    password: settings.sbPassword
  });

  if (settings.obsEnabled === false) stopObsConnection("disabled");
  else refreshObsConnection();

  if (settings.sbEnabled === false) stopSbConnection("disabled");
  else refreshSbConnection();
}

export function startConnectionsFromSettings(settings: AdmConnectionSettings) {
  lastKey = "";
  applyConnectionSettings(settings);
  if (settings.obsEnabled !== false) void ensureObsConnection();
  if (settings.sbEnabled !== false) void ensureSbConnection();
}
