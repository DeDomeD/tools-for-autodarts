import { handleWledMatrixGameData } from "@dedomed/lib/wledMatrix/wledMatrixGameData";
import { AutodartsToolsConfig } from "@/utils/storage";
import { AutodartsToolsGameData } from "@/utils/game-data-storage";

let wired = false;

export function setupDedomedGameDataWledMatrix() {
  if (wired) return;
  wired = true;

  AutodartsToolsGameData.watch(async (value, oldValue) => {
    try {
      const config = await AutodartsToolsConfig.getValue();
      handleWledMatrixGameData(value, oldValue, config);
    } catch {
      // ignore
    }
  });
}
