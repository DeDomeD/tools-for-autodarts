import "~/assets/tailwind.css";
import { createApp } from "vue";
import FavoriteThemesIngame from "@dedomed/components/FavoriteThemesIngame.vue";
import {
  removeFavoriteThemesGameButton,
  startFavoriteThemesButtonWatcher,
  stopFavoriteThemesButtonWatcher
} from "@dedomed/lib/admFavoriteThemesGameButton";
import { setupRandomFavoriteOnNewGameWatch } from "@dedomed/lib/admRandomFavoriteOnNewGame";
import { loadAdmThemesSettings } from "@dedomed/lib/admThemesSettings";

type ShadowUi = Awaited<ReturnType<typeof createShadowRootUi>>;

export default defineContentScript({
  matches: [ "*://play.autodarts.io/*" ],
  cssInjectionMode: "ui",
  async main(ctx) {
    if (String(window.location.pathname || "").includes("/tools")) return;

    let ui: ShadowUi | null = null;

    async function mountUi() {
      if (ui) return;

      ui = await createShadowRootUi(ctx, {
        name: "adm-favorite-themes-ingame",
        position: "overlay",
        anchor: "body",
        onMount(container) {
          const app = createApp(FavoriteThemesIngame);
          app.mount(container);
          container.classList.add("dark");
          return app;
        },
        onRemove(app) {
          app?.unmount();
        }
      });
      ui.mount();
    }

    async function unmountUi() {
      stopFavoriteThemesButtonWatcher();
      removeFavoriteThemesGameButton();
      if (ui) {
        ui.remove();
        ui = null;
      }
    }

    async function sync() {
      const settings = await loadAdmThemesSettings();
      if (settings.websiteFavoriteBubbleEnabled === true) {
        await mountUi();
        startFavoriteThemesButtonWatcher();
        setupRandomFavoriteOnNewGameWatch();
      } else {
        await unmountUi();
      }
    }

    await sync();

    browser.storage.onChanged.addListener((changes, area) => {
      if (area !== "local" || !changes.settings) return;
      void sync();
    });
  }
});
