/**
 * Hooks console in the service worker and mirrors lines into workerMirrorLog.
 */

import { entryFromConsole } from "./mirrorFormat";
import { workerMirrorLog } from "./workerMirrorLog";
import { workerModuleStatusLog } from "./workerModuleStatusLog";

let hooked = false;

function pushConsoleLine(level: string, args: unknown[]) {
  const entry = entryFromConsole(level, args);
  if (!entry) return;
  workerMirrorLog.pushEntry(entry);
}

export function installMirrorConsoleHook() {
  if (hooked) return;
  hooked = true;

  const orig = {
    log: console.log.bind(console),
    info: console.info.bind(console),
    warn: console.warn.bind(console),
    error: console.error.bind(console)
  };

  console.log = (...args: unknown[]) => {
    orig.log(...args);
    pushConsoleLine("log", args);
  };
  console.info = (...args: unknown[]) => {
    orig.info(...args);
    pushConsoleLine("info", args);
  };
  console.warn = (...args: unknown[]) => {
    orig.warn(...args);
    pushConsoleLine("warn", args);
  };
  console.error = (...args: unknown[]) => {
    orig.error(...args);
    pushConsoleLine("error", args);
  };

  workerModuleStatusLog.extensionReady();
}
