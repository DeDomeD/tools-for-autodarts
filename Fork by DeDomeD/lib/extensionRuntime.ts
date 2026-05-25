/** Sichere Extension-API-Aufrufe (nach Reload: „Extension context invalidated“). */

let reloadHintShown = false;

export function isExtensionContextAlive() {
  try {
    return typeof browser !== "undefined" && !!browser.runtime?.id;
  } catch {
    return false;
  }
}

/** Einmal pro Tab: Hinweis nach Extension-Reload (Content Script bleibt alt). */
export function notifyExtensionReloadOnce() {
  if (reloadHintShown || isExtensionContextAlive()) return;
  reloadHintShown = true;
  try {
    console.warn(
      "[Autodarts Tools] Extension wurde neu geladen — bitte play.autodarts.io einmal neu laden (F5)."
    );
  } catch {
    // ignore
  }
}

export async function safeRuntimeSendMessage<T = unknown>(message: Record<string, unknown>) {
  if (!isExtensionContextAlive()) {
    notifyExtensionReloadOnce();
    return null;
  }
  try {
    return (await browser.runtime.sendMessage(message)) as T;
  } catch {
    notifyExtensionReloadOnce();
    return null;
  }
}
