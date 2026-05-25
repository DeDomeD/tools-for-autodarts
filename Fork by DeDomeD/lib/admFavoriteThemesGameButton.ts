import { DEDOMED_THEMES_BRUSH_ICON_TOOLBAR } from "@dedomed/integrations/themeIcons";
import { waitForElement } from "@/utils";

export const ADT_FAV_THEMES_BUTTON_ID = "adt-fav-themes-button";
export const ADM_FAV_THEMES_TOGGLE_EVENT = "adm:fav-themes-toggle";

const STREAM_BTN_ID = "adt-stream-mode-button";
const WAIT_MS = 20_000;

export type FavoriteThemesButtonHandle = {
  button: HTMLElement;
  setActive: (active: boolean) => void;
};

type ButtonState = {
  callbacks: Set<() => void>;
  mountPromise: Promise<FavoriteThemesButtonHandle | null> | null;
  watcherStop: (() => void) | null;
};

function getState(): ButtonState {
  const w = window as Window & { __admFavThemesBtn?: ButtonState };
  if (!w.__admFavThemesBtn) {
    w.__admFavThemesBtn = { callbacks: new Set(), mountPromise: null, watcherStop: null };
  }
  return w.__admFavThemesBtn;
}

export function registerFavoriteThemesToggle(callback: () => void) {
  getState().callbacks.add(callback);
  return () => getState().callbacks.delete(callback);
}

function emitToggle() {
  for (const cb of getState().callbacks) {
    try {
      cb();
    } catch (e) {
      console.warn("[adm-fav-themes] toggle callback:", e);
    }
  }
  window.dispatchEvent(new CustomEvent(ADM_FAV_THEMES_TOGGLE_EVENT));
}

export function dedupeFavoriteThemesButtons() {
  const nodes = document.querySelectorAll(`#${ADT_FAV_THEMES_BUTTON_ID}`);
  for (let i = 1; i < nodes.length; i++) nodes[i].remove();
}

export function removeFavoriteThemesGameButton() {
  stopFavoriteThemesButtonWatcher();
  dedupeFavoriteThemesButtons();
  document.getElementById(ADT_FAV_THEMES_BUTTON_ID)?.remove();
  getState().mountPromise = null;
}

function applyToolbarButtonStyles(btn: HTMLElement) {
  btn.style.display = "inline-flex";
  btn.style.alignItems = "center";
  btn.style.justifyContent = "center";
  btn.style.lineHeight = "0";
  btn.style.flexShrink = "0";
  btn.innerHTML = DEDOMED_THEMES_BRUSH_ICON_TOOLBAR;
}

function wrapHandle(btn: HTMLElement): FavoriteThemesButtonHandle {
  applyToolbarButtonStyles(btn);
  return {
    button: btn,
    setActive: (active) => btn.toggleAttribute("data-active", active)
  };
}

function isReservedToolbarButton(el: HTMLElement) {
  return el.id === ADT_FAV_THEMES_BUTTON_ID || el.id === STREAM_BTN_ID;
}

function pickTemplateButton(modeGroup: HTMLElement): HTMLElement | null {
  for (let i = modeGroup.children.length - 1; i >= 0; i--) {
    const el = modeGroup.children[i];
    if (!(el instanceof HTMLElement)) continue;
    if (isReservedToolbarButton(el)) continue;
    return el;
  }
  const link = modeGroup.querySelector("a");
  if (link instanceof HTMLElement && !isReservedToolbarButton(link)) return link;
  const btn = modeGroup.querySelector("button");
  if (btn instanceof HTMLElement && !isReservedToolbarButton(btn)) return btn;
  return null;
}

function appendFavoriteButton(modeGroup: HTMLElement, template: HTMLElement): FavoriteThemesButtonHandle {
  const btn = template.cloneNode(true) as HTMLElement;
  btn.id = ADT_FAV_THEMES_BUTTON_ID;
  btn.removeAttribute("href");
  btn.setAttribute("aria-label", "Theme-Favoriten");
  btn.setAttribute("title", "Theme-Favoriten");
  btn.style.cursor = "pointer";
  btn.style.paddingLeft = "1rem";
  btn.style.paddingRight = "1rem";
  applyToolbarButtonStyles(btn);
  btn.toggleAttribute("data-active", false);

  btn.addEventListener("click", (ev) => {
    ev.preventDefault();
    ev.stopPropagation();
    emitToggle();
  });

  modeGroup.appendChild(btn);
  dedupeFavoriteThemesButtons();
  return wrapHandle(btn);
}

async function mountOnce(): Promise<FavoriteThemesButtonHandle | null> {
  dedupeFavoriteThemesButtons();
  const existing = document.getElementById(ADT_FAV_THEMES_BUTTON_ID);
  if (existing) return wrapHandle(existing);

  let variantEl: HTMLElement | null = null;
  try {
    variantEl = await waitForElement("#ad-ext-game-variant", WAIT_MS);
  } catch {
    return null;
  }

  const modeGroup = variantEl?.parentElement;
  if (!modeGroup) return null;

  const template = pickTemplateButton(modeGroup);
  if (!template) return null;

  return appendFavoriteButton(modeGroup, template);
}

/** Einmaliger Chakra-Button neben Spielmodus — wie Streaming Mode. */
export async function ensureFavoriteThemesGameButton(): Promise<FavoriteThemesButtonHandle | null> {
  const state = getState();
  if (state.mountPromise) return state.mountPromise;

  state.mountPromise = mountOnce().finally(() => {
    state.mountPromise = null;
  });
  return state.mountPromise;
}

/** DOM beobachten — Spiel-Header kommt oft erst nach Lobby/Navigation. */
export function startFavoriteThemesButtonWatcher() {
  const state = getState();
  if (state.watcherStop) return;

  const tick = () => {
    if (document.getElementById(ADT_FAV_THEMES_BUTTON_ID)) return;
    void ensureFavoriteThemesGameButton();
  };

  tick();

  const observer = new MutationObserver(() => tick());
  const root = document.querySelector("#root");
  if (root) observer.observe(root, { childList: true, subtree: true });

  const interval = window.setInterval(tick, 1200);

  state.watcherStop = () => {
    observer.disconnect();
    window.clearInterval(interval);
    state.watcherStop = null;
  };
}

export function stopFavoriteThemesButtonWatcher() {
  getState().watcherStop?.();
}

/** @deprecated Nutze ensureFavoriteThemesGameButton */
export async function mountFavoriteThemesGameButton(onClick: () => void) {
  const unregister = registerFavoriteThemesToggle(onClick);
  startFavoriteThemesButtonWatcher();
  const handle = await ensureFavoriteThemesGameButton();
  if (!handle) {
    unregister();
    return null;
  }
  return {
    ...handle,
    remove: () => {
      unregister();
      removeFavoriteThemesGameButton();
    }
  };
}
