/**
 * Connection status lines (OBS / Streamerbot / WLED) — same idea as ADM worker-status-log.js.
 */

import { workerMirrorLog } from "./workerMirrorLog";

const STYLE_OK = "color:#16a34a;font-weight:600";
const STYLE_BAD = "color:#dc2626;font-weight:600";

function endpointLabel(url: string) {
  const raw = String(url || "").trim();
  if (!raw) return "?";
  try {
    const u = new URL(raw);
    const port = u.port || (u.protocol === "wss:" || u.protocol === "https:" ? "443" : "80");
    return `${u.hostname}:${port}`;
  } catch {
    return raw.replace(/^wss?:\/\//i, "").replace(/\/+$/, "") || "?";
  }
}

function printLine(restText: string, ok: boolean) {
  const t = String(restText ?? "");
  let category = "MISC";
  if (/^OBS\b/i.test(t)) category = "OBS";
  else if (/^Streamerbot\b/i.test(t)) category = "SB";
  else if (/^WLED\b/i.test(t)) category = "WLED";
  const bodyStyle = ok ? STYLE_OK : STYLE_BAD;
  workerMirrorLog.pushEntry({
    category,
    segments: [{ css: bodyStyle, text: t }]
  });
}

let lastObsState: boolean | null = null;
let lastObsEndpoint = "";
let lastSbState: boolean | null = null;
let lastSbEndpoint = "";
const lastWledByEndpoint = new Map<string, boolean>();

export const workerModuleStatusLog = {
  extensionReady() {
    try {
      const ver = browser.runtime.getManifest().version;
      printLine(ver ? `Extension ready · v${ver}` : "Extension ready", true);
    } catch {
      printLine("Extension ready", true);
    }
  },

  obs(connected: boolean, url?: string) {
    const next = !!connected;
    const ep = endpointLabel(url || "");
    if (lastObsState === next && lastObsEndpoint === ep) return;
    lastObsState = next;
    lastObsEndpoint = ep;
    printLine(`OBS ${next ? "Connected" : "Disconnected"} ${ep}`, next);
  },

  streamerbot(connected: boolean, url?: string) {
    const next = !!connected;
    const ep = endpointLabel(url || "");
    if (lastSbState === next && lastSbEndpoint === ep) return;
    lastSbState = next;
    lastSbEndpoint = ep;
    printLine(`Streamerbot ${next ? "Connected" : "Disconnected"} ${ep}`, next);
  },

  wled(connected: boolean, url?: string) {
    const next = !!connected;
    const ep = endpointLabel(url || "");
    if (lastWledByEndpoint.get(ep) === next) return;
    lastWledByEndpoint.set(ep, next);
    printLine(`WLED Controller ${next ? "Connected" : "Disconnected"} ${ep}`, next);
  }
};
