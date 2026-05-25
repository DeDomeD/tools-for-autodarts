/**
 * Fork by DeDomeD — alle Erweiterungen zu Tools for Autodarts.
 * Upstream-Dateien binden nur dünne Hooks ein; neue Features gehören hierher.
 */
export { setupDedomedForkBackground, handleDedomedForkMessage } from "./integrations/background";
export {
  applyDedomedToolsMenuLabel,
  DEDOMED_TOOLS_MENU_ICON,
  DEDOMED_THEMES_TAB_INDEX
} from "./integrations/tools-menu";
export { openDedomedLoggerFromToolbar } from "./integrations/open-logger";
