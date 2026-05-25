/**
 * OBS WebSocket client (connection layer ported from Autodarts Modules).
 */

import { sha256Base64 } from "./cryptoBase64";
import type { ConnectionStatus } from "./connectionTypes";
import { workerModuleStatusLog } from "./workerModuleStatusLog";

const RECONNECT_DELAY_MS = 2000;
const MAX_AUTO_RETRIES = 5;
const HEARTBEAT_MS = 15000;
const REACHABILITY_TIMEOUT_MS = 1200;

let socket: WebSocket | null = null;
let connecting = false;
let identified = false;
let verified = false;
let heartbeatTimer: ReturnType<typeof setInterval> | null = null;
let requestCounter = 0;
let retryTimer: ReturnType<typeof setTimeout> | null = null;
let retryAttempts = 0;
let retryExhausted = false;
let enabled = true;
let url = "";
let password = "";

const pendingRequests = new Map<
  string,
  { resolve: (v: unknown) => void; reject: (e: Error) => void; timer: ReturnType<typeof setTimeout> }
>();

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
  if (status.state === "connected" && prev !== "connected") workerModuleStatusLog.obs(true, u);
  else if (status.state === "disconnected" && (prev === "connected" || prev === "connecting")) {
    workerModuleStatusLog.obs(false, u);
  }
}

export function getObsStatus(): ConnectionStatus {
  return { ...status };
}

function clearRetryTimer() {
  if (retryTimer) clearTimeout(retryTimer);
  retryTimer = null;
}

function clearHeartbeat() {
  if (heartbeatTimer) clearInterval(heartbeatTimer);
  heartbeatTimer = null;
}

function clearPending(reason: string) {
  for (const p of pendingRequests.values()) {
    clearTimeout(p.timer);
    p.reject(new Error(reason));
  }
  pendingRequests.clear();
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

async function buildObsAuthentication(pw: string, salt: string, challenge: string) {
  const secret = await sha256Base64(`${pw}${salt}`);
  return sha256Base64(`${secret}${challenge}`);
}

function nextRequestId() {
  requestCounter += 1;
  return `obs-${Date.now()}-${requestCounter}`;
}

function sendRequest(requestType: string, requestData: Record<string, unknown> = {}) {
  if (!socket || socket.readyState !== WebSocket.OPEN || !identified) return false;
  const requestId = nextRequestId();
  socket.send(
    JSON.stringify({
      op: 6,
      d: { requestType, requestId, requestData }
    })
  );
  return requestId;
}

function startHeartbeat() {
  clearHeartbeat();
  heartbeatTimer = setInterval(() => {
    if (!socket || socket.readyState !== WebSocket.OPEN || !identified) return;
    if (!sendRequest("GetVersion")) setStatus({ state: "disconnected", lastError: "heartbeat_failed" });
  }, HEARTBEAT_MS);
}

function scheduleRetry(reason: string) {
  if (!enabled || retryTimer) return;
  if (retryAttempts >= MAX_AUTO_RETRIES) {
    retryExhausted = true;
    setStatus({ state: "disconnected", lastError: reason, exhausted: true });
    return;
  }
  retryTimer = setTimeout(() => {
    retryTimer = null;
    void ensureObsConnection();
  }, RECONNECT_DELAY_MS);
}

export function stopObsConnection(reason = "manual") {
  clearRetryTimer();
  clearHeartbeat();
  connecting = false;
  identified = false;
  verified = false;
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
  clearPending(reason);
  if (reason === "manual" || reason === "disabled") {
    retryAttempts = 0;
    retryExhausted = false;
  }
  setStatus({ state: "disconnected", lastError: reason });
}

export async function ensureObsConnection(force = false) {
  if (!enabled) {
    stopObsConnection("disabled");
    return false;
  }
  if (force) {
    retryAttempts = 0;
    retryExhausted = false;
  }
  if (retryExhausted && !force) return false;
  if (socket && identified && socket.readyState === WebSocket.OPEN && verified) {
    setStatus({ state: "connected", lastError: "" });
    return true;
  }
  if (connecting) return false;

  connecting = true;
  identified = false;
  verified = false;
  retryAttempts += 1;
  retryExhausted = false;
  setStatus({ state: "connecting", url, lastError: "", attempts: retryAttempts });

  if (!(await canReachEndpoint(url))) {
    connecting = false;
    setStatus({ state: "disconnected", lastError: "connect_failed" });
    scheduleRetry("connect_failed");
    return false;
  }

  return new Promise<boolean>((resolve) => {
    let settled = false;
    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      resolve(ok);
    };

    try {
      socket = new WebSocket(url, "obswebsocket.json");
    } catch {
      connecting = false;
      setStatus({ state: "disconnected", lastError: "connect_failed" });
      scheduleRetry("connect_failed");
      finish(false);
      return;
    }

    socket.onopen = () => {
      identified = false;
      verified = false;
      setStatus({ state: "connecting", url, lastError: "" });
    };

    socket.onmessage = async (event) => {
      let data: { op?: number; messageType?: string; d?: Record<string, unknown>; authentication?: unknown; rpcVersion?: number };
      try {
        data = JSON.parse(String(event.data || ""));
      } catch {
        return;
      }

      if (Number(data?.op) === 0 || data?.messageType === "Hello") {
        const hello = (data.d || data) as Record<string, unknown>;
        const identify: { op: number; d: Record<string, unknown> } = {
          op: 1,
          d: { rpcVersion: Number(hello?.rpcVersion || 1) }
        };
        const auth = (hello?.authentication || data?.authentication) as { salt?: string; challenge?: string } | undefined;
        if (auth?.salt && auth?.challenge) {
          if (!password) {
            stopObsConnection("auth_required");
            scheduleRetry("auth_required");
            finish(false);
            return;
          }
          try {
            identify.d.authentication = await buildObsAuthentication(password, auth.salt, auth.challenge);
          } catch {
            stopObsConnection("auth_failed");
            scheduleRetry("auth_failed");
            finish(false);
            return;
          }
        }
        try {
          const legacyIdentify = {
            messageType: "Identify",
            rpcVersion: identify.d.rpcVersion,
            ...(identify.d.authentication ? { authentication: identify.d.authentication } : {})
          };
          socket?.send(JSON.stringify(Number(data?.op) === 0 ? identify : legacyIdentify));
        } catch {
          stopObsConnection("identify_failed");
          scheduleRetry("identify_failed");
          finish(false);
        }
        return;
      }

      if (Number(data?.op) === 2 || data?.messageType === "Identified") {
        identified = true;
        retryAttempts = 0;
        retryExhausted = false;
        clearRetryTimer();
        sendRequest("GetVersion");
        startHeartbeat();
        return;
      }

      if (Number(data?.op) === 7 && (data.d as { requestType?: string })?.requestType === "GetVersion") {
        const ok = !!(data.d as { requestStatus?: { result?: boolean } })?.requestStatus?.result;
        if (ok) {
          verified = true;
          connecting = false;
          setStatus({ state: "connected", url, lastError: "" });
          finish(true);
        } else {
          verified = false;
          setStatus({ state: "disconnected", lastError: "request_failed" });
          finish(false);
        }
      }

      if (Number(data?.op) === 7) {
        const requestId = String((data.d as { requestId?: string })?.requestId || "").trim();
        const pending = requestId ? pendingRequests.get(requestId) : undefined;
        if (pending) {
          pendingRequests.delete(requestId);
          clearTimeout(pending.timer);
          const ok = !!(data.d as { requestStatus?: { result?: boolean } })?.requestStatus?.result;
          if (ok) pending.resolve(data.d);
          else pending.reject(new Error("obs_request_failed"));
        }
      }
    };

    socket.onerror = () => {
      if (identified) setStatus({ state: "disconnected", lastError: "socket_error" });
    };

    socket.onclose = () => {
      const wasId = identified;
      socket = null;
      clearPending(wasId ? "socket_closed" : "connect_failed");
      clearHeartbeat();
      connecting = false;
      identified = false;
      verified = false;
      setStatus({ state: "disconnected", lastError: wasId ? "socket_closed" : "connect_failed" });
      if (enabled) scheduleRetry(wasId ? "socket_closed" : "connect_failed");
      finish(false);
    };
  });
}

export function configureObsConnection(next: { enabled?: boolean; url?: string; password?: string }) {
  if (next.enabled !== undefined) enabled = next.enabled !== false;
  if (next.url !== undefined) url = String(next.url || "").trim();
  if (next.password !== undefined) password = String(next.password || "");
  status.url = url;
}

export function refreshObsConnection() {
  stopObsConnection("manual");
  if (enabled) void ensureObsConnection(true);
}

export function retryObsConnection() {
  return ensureObsConnection(true);
}
