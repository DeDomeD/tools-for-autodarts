/** Toolbar-Auge: Logger-Popout öffnen oder fokussieren. */
export async function openDedomedLoggerFromToolbar() {
  await browser.runtime.sendMessage({ type: "ADM_OPEN_LOGGER_WINDOW" });
}
