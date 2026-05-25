/**
 * Theme-Bridge über chrome.runtime.Port (Extension-Seite themes-panel.html).
 * Kein iframe auf play.autodarts.io — umgeht Seiten-CSP.
 */

export type ThemesBridgeAction =
  | "getGalleryCards"
  | "applyTheme"
  | "toggleFavorite"
  | "startBuilder"
  | "resetAll"
  | "importBuilderText";

const BRIDGE_PORT_NAME = "adm-themes-bridge";
const BRIDGE_PAGE_PATH = "themes-panel.html?mode=bridge&channel=port";

let bridgePort: Browser.runtime.Port | null = null;
let bridgeReady = false;
const readyWaiters: Array<() => void> = [];
const pending = new Map<
  string,
  { resolve: (v: unknown) => void; reject: (e: Error) => void; timer: number }
>();

function resolveReady() {
  if (bridgeReady) return;
  bridgeReady = true;
  readyWaiters.splice(0).forEach((fn) => fn());
}

function clearReady() {
  bridgeReady = false;
  bridgePort = null;
  for (const [, entry] of pending) {
    clearTimeout(entry.timer);
    entry.reject(new Error("Theme-Bridge getrennt"));
  }
  pending.clear();
}

function onPortMessage(msg: {
  type?: string;
  requestId?: string;
  ok?: boolean;
  result?: unknown;
  error?: string;
}) {
  if (msg?.type !== "adm-themes-bridge-res") return;
  const requestId = String(msg.requestId || "");
  const entry = pending.get(requestId);
  if (!entry) return;
  pending.delete(requestId);
  clearTimeout(entry.timer);
  if (msg.ok) entry.resolve(msg.result);
  else entry.reject(new Error(String(msg.error || "bridge_error")));
}

export function setupThemesBridgePortListener() {
  browser.runtime.onConnect.addListener((port) => {
    if (port.name !== BRIDGE_PORT_NAME) return;
    bridgePort = port;
    resolveReady();
    port.onMessage.addListener(onPortMessage);
    port.onDisconnect.addListener(() => {
      if (bridgePort === port) clearReady();
    });
  });
}

function waitForBridgeReady(timeoutMs: number) {
  if (bridgeReady && bridgePort) return Promise.resolve();
  return new Promise<void>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error("Theme-Bridge Timeout")), timeoutMs);
    readyWaiters.push(() => {
      clearTimeout(t);
      resolve();
    });
  });
}

function isRuntimeAlive() {
  try {
    return !!browser.runtime?.id;
  } catch {
    return false;
  }
}

async function findBridgeTabId() {
  if (!isRuntimeAlive()) return null;
  try {
    const prefix = browser.runtime.getURL("themes-panel.html");
    const tabs = await browser.tabs.query({});
    const hit = tabs.find((tab) => String(tab.url || "").startsWith(prefix));
    return hit?.id ?? null;
  } catch {
    return null;
  }
}

export async function ensureThemesBridgePage(timeoutMs = 35000) {
  if (bridgeReady && bridgePort) return;

  let tabId = await findBridgeTabId();
  if (tabId == null) {
    if (!isRuntimeAlive()) throw new Error("Extension neu laden (Kontext ungültig)");
    const created = await browser.tabs.create({
      url: browser.runtime.getURL(BRIDGE_PAGE_PATH),
      active: false
    });
    tabId = created.id ?? null;
  }

  try {
    await waitForBridgeReady(timeoutMs);
    return;
  } catch (firstErr) {
    if (tabId != null) {
      try {
        await browser.tabs.reload(tabId);
        await waitForBridgeReady(timeoutMs);
        return;
      } catch {
        /* fall through */
      }
    }
    throw firstErr;
  }
}

function postToBridge(payload: Record<string, unknown>, timeoutMs = 45000) {
  const requestId = `adm-bg-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  return new Promise<unknown>((resolve, reject) => {
    const timer = setTimeout(() => {
      if (!pending.delete(requestId)) return;
      reject(new Error(`Theme-Bridge Timeout (${payload.action})`));
    }, timeoutMs);

    pending.set(requestId, {
      resolve,
      reject,
      timer
    });

    const port = bridgePort;
    if (!port) {
      clearTimeout(timer);
      pending.delete(requestId);
      reject(new Error("Theme-Bridge nicht verbunden"));
      return;
    }

    try {
      port.postMessage({ type: "adm-themes-bridge-req", requestId, ...payload });
    } catch (e) {
      clearTimeout(timer);
      pending.delete(requestId);
      reject(e instanceof Error ? e : new Error(String(e)));
    }
  });
}

export async function themesBridgeCall(
  action: ThemesBridgeAction,
  extra: { themeId?: string; text?: string } = {}
) {
  await ensureThemesBridgePage();
  return postToBridge({ action, ...extra });
}

export async function handleThemesBridgeMessage(message: {
  type?: string;
  action?: ThemesBridgeAction;
  themeId?: string;
  text?: string;
}) {
  if (message.type === "ADM_THEMES_BRIDGE_ENSURE") {
    try {
      await ensureThemesBridgePage();
      return { ok: true };
    } catch (e) {
      return { ok: false, error: String((e as Error)?.message || e) };
    }
  }

  if (message.type !== "ADM_THEMES_BRIDGE_CALL") return undefined;

  const action = message.action;
  if (!action) return { ok: false, error: "missing_action" };

  try {
    const result = await themesBridgeCall(action, {
      themeId: message.themeId,
      text: message.text
    });
    return { ok: true, result };
  } catch (e) {
    return { ok: false, error: String((e as Error)?.message || e) };
  }
}
