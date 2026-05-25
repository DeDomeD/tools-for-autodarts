import { installMirrorContentConsoleHook } from "@dedomed/lib/mirrorContentHook";
import { setupDedomedGameDataObsZoom } from "@dedomed/integrations/installGameDataObsZoom";
import { setupDedomedGameDataSbEffects } from "@dedomed/integrations/installGameDataSbEffects";
import { setupDedomedGameDataWledMatrix } from "@dedomed/integrations/installGameDataWledMatrix";

/** Call once at the start of each content-script entry bundle. */
export function setupDedomedMirrorContentHook() {
  installMirrorContentConsoleHook();
  setupDedomedGameDataWledMatrix();
  setupDedomedGameDataObsZoom();
  setupDedomedGameDataSbEffects();
}
