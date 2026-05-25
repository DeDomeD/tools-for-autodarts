/** Sidebar-Menü: Tools + Themes (Themes nur hier, kein eigener Tab). */

import { DEDOMED_THEMES_BRUSH_ICON } from "@dedomed/integrations/themeIcons";

/** Tab-Index nur für Sidebar „Themes“ → PageConfig zeigt ThemesPanel ohne Tab-Leiste. */
export const DEDOMED_THEMES_TAB_INDEX = 4;

export const DEDOMED_THEMES_MENU_ICON = DEDOMED_THEMES_BRUSH_ICON;

/**
 * Puzzle-Icon wie im Original „Tools for Autodarts“ (Upstream App.vue menuIcon).
 * currentColor passt zur Autodarts-Sidebar; kein Extension-PNG.
 */
export const DEDOMED_TOOLS_MENU_ICON =
  "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"16\" height=\"16\" viewBox=\"0 0 24 24\" aria-hidden=\"true\" focusable=\"false\"><path fill=\"currentColor\" d=\"M8.8 21H5q-.825 0-1.412-.587T3 19v-3.8q1.2 0 2.1-.762T6 12.5q0-1.175-.9-1.937T3 9.8V6q0-.825.588-1.412T5 4h4q0-1.05.725-1.775T11.5 1.5q1.05 0 1.775.725T14 4h4q.825 0 1.413.588T20 6v4q1.05 0 1.775.725T22.5 12.5q0 1.05-.725 1.775T20 15v4q0 .825-.587 1.413T18 21h-3.8q0-1.25-.787-2.125T11.5 18q-1.125 0-1.912.875T8.8 21\"/></svg>";

/** @deprecated Alias — bitte DEDOMED_TOOLS_MENU_ICON verwenden */
export function getDedomedToolsMenuIconHtml(): string {
  return DEDOMED_TOOLS_MENU_ICON;
}

function styleMenuIcon(svg: SVGElement | null, withLabel: boolean) {
  if (!svg) return;
  svg.style.flexShrink = "0";
  svg.style.display = "block";
  svg.style.marginLeft = "0";
  svg.style.marginRight = withLabel ? "0.5rem" : "0";
}

export function applyDedomedToolsMenuLabel(showText: boolean) {
  const menuItem = document.getElementById("autodarts-tools-menu-item");
  if (!menuItem) return;

  menuItem.style.display = "flex";
  menuItem.style.alignItems = "center";

  const icon = DEDOMED_TOOLS_MENU_ICON;

  if (!showText) {
    menuItem.innerHTML = icon;
    styleMenuIcon(menuItem.querySelector("svg"), false);
    return;
  }

  menuItem.innerHTML = icon;
  menuItem.appendChild(document.createTextNode("Tools"));
  styleMenuIcon(menuItem.querySelector("svg"), true);
}

export function applyDedomedThemesMenuLabel(showText: boolean) {
  const menuItem = document.getElementById("autodarts-tools-themes-menu-item");
  if (!menuItem) return;

  menuItem.style.display = "flex";
  menuItem.style.alignItems = "center";

  const icon = DEDOMED_THEMES_MENU_ICON;

  if (!showText) {
    menuItem.innerHTML = icon;
    styleMenuIcon(menuItem.querySelector("svg"), false);
    return;
  }

  menuItem.innerHTML = icon;
  menuItem.appendChild(document.createTextNode("Themes"));
  styleMenuIcon(menuItem.querySelector("svg"), true);
}

export function applyDedomedSidebarMenuLabels(showText: boolean) {
  applyDedomedToolsMenuLabel(showText);
  applyDedomedThemesMenuLabel(showText);
}
