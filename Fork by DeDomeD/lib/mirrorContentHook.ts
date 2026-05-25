/**
 * Mirrors console output from content-script worlds into the service-worker ring buffer.
 * (Tools features log in content scripts — SW-only hook is not enough.)
 */

import { entryFromConsole } from "./mirrorFormat";
import { isExtensionContextAlive, notifyExtensionReloadOnce, safeRuntimeSendMessage } from "./extensionRuntime";

let hooked = false;
let disabled = false;
let origConsole: {
  log: typeof console.log;
  info: typeof console.info;
  warn: typeof console.warn;
  error: typeof console.error;
} | null = null;

const queue: { category: string; segments: { css: string; text: string }[] }[] = [];
let flushTimer: ReturnType<typeof setTimeout> | null = null;
const FLUSH_MS = 80;
const MAX_BATCH = 48;

function disableMirrorHook() {
  if (!hooked || disabled) return;
  disabled = true;
  if (flushTimer != null) {
    clearTimeout(flushTimer);
    flushTimer = null;
  }
  queue.length = 0;
  if (origConsole) {
    console.log = origConsole.log;
    console.info = origConsole.info;
    console.warn = origConsole.warn;
    console.error = origConsole.error;
  }
  notifyExtensionReloadOnce();
}

function scheduleFlush() {
  if (disabled || !isExtensionContextAlive()) {
    disableMirrorHook();
    return;
  }
  if (flushTimer != null) return;
  flushTimer = setTimeout(() => {
    flushTimer = null;
    flushQueue();
  }, FLUSH_MS);
}

function flushQueue() {
  if (disabled || !queue.length) return;
  if (!isExtensionContextAlive()) {
    disableMirrorHook();
    return;
  }
  const entries = queue.splice(0, MAX_BATCH);
  void safeRuntimeSendMessage({ type: "ADM_MIRROR_PUSH_BATCH", entries }).then((ok) => {
    if (ok === null && !isExtensionContextAlive()) {
      disableMirrorHook();
      return;
    }
    if (queue.length) scheduleFlush();
  });
}

function enqueue(level: string, args: unknown[]) {
  if (disabled || !isExtensionContextAlive()) return;
  const entry = entryFromConsole(level, args);
  if (!entry) return;
  queue.push(entry);
  if (queue.length >= MAX_BATCH * 2) flushQueue();
  else scheduleFlush();
}

export function installMirrorContentConsoleHook() {
  if (hooked) return;
  if (!isExtensionContextAlive()) {
    notifyExtensionReloadOnce();
    return;
  }
  hooked = true;
  disabled = false;

  origConsole = {
    log: console.log.bind(console),
    info: console.info.bind(console),
    warn: console.warn.bind(console),
    error: console.error.bind(console)
  };

  console.log = (...args: unknown[]) => {
    origConsole!.log(...args);
    enqueue("log", args);
  };
  console.info = (...args: unknown[]) => {
    origConsole!.info(...args);
    enqueue("info", args);
  };
  console.warn = (...args: unknown[]) => {
    origConsole!.warn(...args);
    enqueue("warn", args);
  };
  console.error = (...args: unknown[]) => {
    origConsole!.error(...args);
    enqueue("error", args);
  };
}
