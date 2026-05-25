import type { ConnectionStatus } from "./connectionTypes";
import { workerModuleStatusLog } from "./workerModuleStatusLog";

export type WledControllerConfig = {
  id: string;
  name: string;
  url: string;
  enabled: boolean;
};

export type WledConnectionsSettings = {
  enabled: boolean;
  controllers: WledControllerConfig[];
};

const POLL_MS = 4000;
const PROBE_TIMEOUT_MS = 2800;

let globalEnabled = false;
let controllers: WledControllerConfig[] = [];
const statuses = new Map<string, ConnectionStatus>();
let pollTimer: ReturnType<typeof setInterval> | null = null;
let polling = false;

function emptyStatus(url = ""): ConnectionStatus {
  return { state: "unknown", url, lastError: "", attempts: 0, exhausted: false };
}

export function normalizeWledBaseUrl(raw: string): string {
  let s = String(raw || "").trim();
  if (!s) return "";
  if (!/^https?:\/\//i.test(s)) s = `http://${s}`;
  return s.replace(/\/+$/, "");
}

async function probeWled(url: string): Promise<boolean> {
  const base = normalizeWledBaseUrl(url);
  if (!base) return false;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), PROBE_TIMEOUT_MS);
  try {
    const res = await fetch(`${base}/json/info`, { signal: controller.signal, cache: "no-store" });
    if (!res.ok) return false;
    const ct = res.headers.get("content-type") || "";
    if (ct.includes("json")) return true;
    try {
      await res.json();
      return true;
    } catch {
      return false;
    }
  } catch {
    return false;
  } finally {
    clearTimeout(timeout);
  }
}

function setControllerStatus(id: string, next: Partial<ConnectionStatus>) {
  const prev = statuses.get(id) || emptyStatus();
  const merged: ConnectionStatus = {
    state: next.state ?? prev.state,
    url: next.url !== undefined ? next.url : prev.url,
    lastError: next.lastError !== undefined ? next.lastError : prev.lastError,
    attempts: next.attempts ?? prev.attempts,
    exhausted: next.exhausted ?? prev.exhausted
  };
  statuses.set(id, merged);

  if (globalEnabled && merged.state === "connected" && prev.state !== "connected") {
    workerModuleStatusLog.wled(true, merged.url);
  } else if (globalEnabled && merged.state === "disconnected" && prev.state === "connected") {
    workerModuleStatusLog.wled(false, merged.url);
  }
}

async function pollOnce() {
  if (!globalEnabled || polling) return;
  polling = true;
  try {
    const active = controllers.filter(c => c.enabled && normalizeWledBaseUrl(c.url));
    for (const c of active) {
      const base = normalizeWledBaseUrl(c.url);
      setControllerStatus(c.id, { state: "connecting", url: base, lastError: "" });
      const ok = await probeWled(c.url);
      setControllerStatus(c.id, {
        state: ok ? "connected" : "disconnected",
        url: base,
        lastError: ok ? "" : "offline"
      });
    }
    for (const [id] of statuses) {
      if (!active.some(c => c.id === id)) statuses.delete(id);
    }
  } finally {
    polling = false;
  }
}

function stopPolling() {
  if (pollTimer) clearInterval(pollTimer);
  pollTimer = null;
}

function startPolling() {
  stopPolling();
  if (!globalEnabled) return;
  void pollOnce();
  pollTimer = setInterval(() => void pollOnce(), POLL_MS);
}

export function pickWledConnectionsSettings(config: Record<string, unknown> | null | undefined): WledConnectionsSettings {
  const wc = (config?.wledConnections || {}) as Record<string, unknown>;
  const list = Array.isArray(wc.controllers) ? wc.controllers : [];
  return {
    enabled: wc.enabled === true,
    controllers: list
      .map((raw) => {
        const c = raw as Record<string, unknown>;
        return {
          id: String(c.id || "").trim() || `wled-${Date.now()}`,
          name: String(c.name || "").trim() || "WLED",
          url: String(c.url || "").trim(),
          enabled: c.enabled !== false
        };
      })
      .filter(c => c.url || c.name)
  };
}

export function applyWledControllersSettings(settings: WledConnectionsSettings) {
  globalEnabled = settings.enabled;
  controllers = settings.controllers.map(c => ({ ...c }));

  for (const c of controllers) {
    if (!statuses.has(c.id)) statuses.set(c.id, emptyStatus(normalizeWledBaseUrl(c.url)));
  }

  if (!globalEnabled) {
    stopPolling();
    for (const c of controllers) {
      setControllerStatus(c.id, { state: "disconnected", lastError: "disabled" });
    }
    return;
  }

  startPolling();
}

export function startWledControllersFromSettings(settings: WledConnectionsSettings) {
  applyWledControllersSettings(settings);
}

export function getWledControllerStatuses(): Record<string, ConnectionStatus> {
  const out: Record<string, ConnectionStatus> = {};
  for (const c of controllers) {
    out[c.id] = { ...(statuses.get(c.id) || emptyStatus(normalizeWledBaseUrl(c.url))) };
  }
  return out;
}

export async function retryWledController(id: string) {
  const c = controllers.find(x => x.id === id);
  if (!c) return false;
  const base = normalizeWledBaseUrl(c.url);
  setControllerStatus(id, { state: "connecting", url: base, lastError: "" });
  const ok = await probeWled(c.url);
  setControllerStatus(id, {
    state: ok ? "connected" : "disconnected",
    url: base,
    lastError: ok ? "" : "offline"
  });
  return ok;
}

export async function testWledControllerUrl(url: string) {
  return probeWled(url);
}
