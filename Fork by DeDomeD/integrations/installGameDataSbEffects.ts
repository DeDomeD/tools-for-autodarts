import { handleSbEffectsGameData } from "@dedomed/lib/sbEffects/sbEffectsTrigger";
import { AutodartsToolsConfig } from "@/utils/storage";
import { AutodartsToolsGameData } from "@/utils/game-data-storage";

let wired = false;

export function setupDedomedGameDataSbEffects() {
  if (wired) return;
  wired = true;

  AutodartsToolsGameData.watch(async (value, oldValue) => {
    try {
      const config = await AutodartsToolsConfig.getValue();
      handleSbEffectsGameData(value, oldValue, config);
    } catch {
      // ignore
    }
  });
}
