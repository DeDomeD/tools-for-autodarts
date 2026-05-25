/**
 * Streamer.bot WebSocket client (connection layer ported from Autodarts Modules).
 */

import { sha256Base64 } from "./cryptoBase64";
import type { ConnectionStatus } from "./connectionTypes";
import { workerMirrorLog } from "./workerMirrorLog";
import { workerModuleStatusLog } from "./workerModuleStatusLog";

const RECONNECT_DELAY_MS = 2000;
const MAX_AUTO_RETRIES = 5;
const REACHABILITY_TIMEOUT_MS = 1200;

let socket: WebSocket | null = null;
let connecting = false;
let handshakeDone = false;
let authRequestId = "";
let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
let retryAttempts = 0;
let retryExhausted = false;
let enabled = true;
let url = "";
let password = "";

const actionQueue: { actionName: string; args: Record<string, unknown> }[] = [];

const status: ConnectionStatus = {
  state: "unknown",
  url: "",
  lastError: "",
  attempts: 0,
  exhausted: false
};

function setStatus(next: Partial<ConnectionStatus>) {
  const prev = status.state;
  if (next.state) status.state = next.state;
  if (next.url !== undefined) status.url = next.url;
  if (next.lastError !== undefined) status.lastError = next.lastError;
  if (next.attempts !== undefined) status.attempts = next.attempts;
  if (next.exhausted !== undefined) status.exhausted = next.exhausted;
  if (!enabled) return;
  const u = status.url;
  if (status.state === "connected" && prev !== "connected") workerModuleStatusLog.streamerbot(true, u);
  else if (status.state === "disconnected" && (prev === "connected" || prev === "connecting")) {
    workerModuleStatusLog.streamerbot(false, u);
  }
}

export function getSbStatus(): ConnectionStatus {
  return { ...status };
}

function makeId() {
  return `adm-${Date.now()}-${Math.floor(Math.random() * 999999)}`;
}

async function buildSbAuth(pw: string, salt: string, challenge: string) {
  const secret = await sha256Base64(`${pw}${salt}`);
  return sha256Base64(`${secret}${challenge}`);
}

function clearReconnectTimer() {
  if (reconnectTimer) clearTimeout(reconnectTimer);
  reconnectTimer = null;
}

function toHttpProbeUrl(raw: string) {
  try {
    const parsed = new URL(raw);
    const protocol = parsed.protocol === "wss:" ? "https:" : "http:";
    return `${protocol}//${parsed.host}/`;
  } catch {
    return "";
  }
}

async function canReachEndpoint(rawUrl: string) {
  const probe = toHttpProbeUrl(rawUrl);
  if (!probe) return false;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REACHABILITY_TIMEOUT_MS);
  try {
    await fetch(probe, { method: "GET", mode: "no-cors", cache: "no-store", signal: controller.signal });
    return true;
  } catch {
    return false;
  } finally {
    clearTimeout(timeout);
  }
}

function markConnected(targetUrl: string) {
  handshakeDone = true;
  connecting = false;
  retryAttempts = 0;
  retryExhausted = false;
  clearReconnectTimer();
  setStatus({ state: "connected", url: targetUrl, lastError: "" });
  flushSbActionQueue();
}

function flushSbActionQueue() {
  if (!socket || socket.readyState !== WebSocket.OPEN) return;
  while (actionQueue.length > 0) {
    const item = actionQueue.shift();
    if (item) sendSbDoActionNow(item.actionName, item.args);
  }
}

function sendSbDoActionNow(actionName: string, args: Record<string, unknown> = {}) {
  if (!socket || socket.readyState !== WebSocket.OPEN) return;
  const name = String(actionName || "").trim();
  if (!name) return;
  try {
    socket.send(JSON.stringify({
      request: "DoAction",
      id: makeId(),
      action: { name },
      args
    }));
    pushMirrorSbActionSummary(name);
  } catch (e) {
    workerMirrorLog.pushEntry({
      category: "SB",
      segments: [
        { css: "color:#f87171;font-weight:700", text: "[ADM] SB DoAction failed: " },
        { css: "color:#fca5a5", text: String(e) }
      ]
    });
  }
}

/** Fire a Streamer.bot action by name (queued until WS is connected). */
export function fireSbDoAction(actionName: string, args: Record<string, unknown> = {}) {
  if (!enabled) return;
  const name = String(actionName || "").trim();
  if (!name) return;
  if (socket?.readyState === WebSocket.OPEN && handshakeDone) {
    sendSbDoActionNow(name, args);
    return;
  }
  actionQueue.push({ actionName: name, args });
  void ensureSbConnection();
}

function scheduleReconnect(reason: string) {
  if (!enabled || reconnectTimer) return;
  if (retryAttempts >= MAX_AUTO_RETRIES) {
    retryExhausted = true;
    setStatus({ state: "disconnected", lastError: reason, exhausted: true });
    return;
  }
  reconnectTimer = setTimeout(() => {
    reconnectTimer = null;
    void ensureSbConnection();
  }, RECONNECT_DELAY_MS);
}

export function stopSbConnection(reason = "manual") {
  clearReconnectTimer();
  connecting = false;
  handshakeDone = false;
  if (socket) {
    try {
      socket.onopen = null;
      socket.onmessage = null;
      socket.onclose = null;
      socket.onerror = null;
      socket.close();
    } catch {
      // ignore
    }
    socket = null;
  }
  if (reason === "manual" || reason === "disabled") {
    retryAttempts = 0;
    retryExhausted = false;
  }
  setStatus({ state: "disconnected", lastError: reason });
}

export async function ensureSbConnection() {
  if (!enabled) {
    stopSbConnection("disabled");
    return;
  }
  if (socket && (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING)) return;
  if (connecting) return;

  connecting = true;
  handshakeDone = false;
  authRequestId = "";
  clearReconnectTimer();
  retryAttempts += 1;
  retryExhausted = false;
  setStatus({ state: "connecting", url, lastError: "", attempts: retryAttempts });

  if (!(await canReachEndpoint(url))) {
    setStatus({ state: "disconnected", lastError: "connect_failed" });
    connecting = false;
    socket = null;
    scheduleReconnect("connect_failed");
    return;
  }

  try {
    socket = new WebSocket(url);
  } catch (e) {
    setStatus({ state: "disconnected", lastError: String(e) });
    connecting = false;
    socket = null;
    scheduleReconnect("create_failed");
    return;
  }

  socket.onopen = () => {
    setStatus({ state: "connecting", url, lastError: "" });
    flushSbActionQueue();
  };

  socket.onmessage = async (event) => {
    let data: { request?: string; authentication?: { salt?: string; challenge?: string }; id?: string; status?: string; error?: string };
    try {
      data = JSON.parse(String(event.data || ""));
    } catch {
      return;
    }

    if (data.request === "Hello") {
      const auth = data.authentication;
      if (!auth?.salt || !auth?.challenge) {
        markConnected(url);
        return;
      }
      if (!password) {
        setStatus({ state: "disconnected", lastError: "auth_required" });
        try {
          socket?.close();
        } catch {
          // ignore
        }
        return;
      }
      try {
        authRequestId = makeId();
        const authentication = await buildSbAuth(password, auth.salt, auth.challenge);
        socket?.send(JSON.stringify({ request: "Authenticate", id: authRequestId, authentication }));
      } catch (e) {
        setStatus({ state: "disconnected", lastError: String(e) });
        try {
          socket?.close();
        } catch {
          // ignore
        }
      }
      return;
    }

    if (authRequestId && data.id === authRequestId) {
      if (String(data.status || "").toLowerCase() === "ok") markConnected(url);
      else {
        setStatus({ state: "disconnected", lastError: String(data.error || "auth_failed") });
        try {
          socket?.close();
        } catch {
          // ignore
        }
      }
    }
  };

  socket.onerror = (e) => {
    setStatus({ state: "disconnected", lastError: String((e as Event)?.type || "error") });
  };

  socket.onclose = () => {
    setStatus({ state: "disconnected", lastError: "" });
    connecting = false;
    handshakeDone = false;
    socket = null;
    scheduleReconnect("ws_close");
  };
}

export function configureSbConnection(next: { enabled?: boolean; url?: string; password?: string }) {
  if (next.enabled !== undefined) enabled = next.enabled !== false;
  if (next.url !== undefined) url = String(next.url || "").trim();
  if (next.password !== undefined) password = String(next.password || "");
  status.url = url;
}

export function refreshSbConnection() {
  stopSbConnection("manual");
  if (enabled) void ensureSbConnection();
}

export function retrySbConnection() {
  retryAttempts = 0;
  retryExhausted = false;
  clearReconnectTimer();
  if (socket) {
    try {
      socket.close();
    } catch {
      // ignore
    }
    socket = null;
  }
  connecting = false;
  void ensureSbConnection();
}

export async function connectSbOnceForTest(testUrl: string, testPassword = "", timeoutMs = 1200) {
  return new Promise<boolean>((resolve) => {
    let done = false;
    try {
      const ws = new WebSocket(testUrl);
      let authId = "";
      const timer = setTimeout(() => {
        if (done) return;
        done = true;
        try {
          ws.close();
        } catch {
          // ignore
        }
        resolve(false);
      }, timeoutMs);

      const finish = (ok: boolean) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        try {
          ws.close();
        } catch {
          // ignore
        }
        resolve(ok);
      };

      ws.onmessage = async (event) => {
        let data: { request?: string; authentication?: { salt?: string; challenge?: string }; id?: string; status?: string };
        try {
          data = JSON.parse(String(event.data || ""));
        } catch {
          return;
        }
        if (data.request === "Hello") {
          const auth = data.authentication;
          if (!auth?.salt || !auth?.challenge) {
            finish(true);
            return;
          }
          if (!testPassword) {
            finish(false);
            return;
          }
          try {
            authId = makeId();
            const authentication = await buildSbAuth(testPassword, auth.salt, auth.challenge);
            ws.send(JSON.stringify({ request: "Authenticate", id: authId, authentication }));
          } catch {
            finish(false);
          }
          return;
        }
        if (authId && data.id === authId) finish(String(data.status || "").toLowerCase() === "ok");
      };
      ws.onerror = () => finish(false);
    } catch {
      resolve(false);
    }
  });
}

/** Mirror log when SB fires (for future trigger integration). */
export function pushMirrorSbActionSummary(actionName: string) {
  const safe = String(actionName || "").trim();
  if (!safe) return;
  workerMirrorLog.pushEntry({
    category: "SB",
    segments: [
      { css: "background:#2563eb;color:#f8fafc;padding:2px 7px;border-radius:8px;font-weight:700;font-size:11px", text: "[ADM]" },
      { css: "color:#94a3b8;font-weight:500", text: " SB Action " },
      { css: "color:#ec4899;font-weight:700", text: safe }
    ]
  });
}
