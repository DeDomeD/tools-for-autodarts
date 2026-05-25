import { handleGameDataMirrorLog } from "@dedomed/lib/admTriggerMirrorLog";
import { AutodartsToolsGameData } from "@/utils/game-data-storage";

let wired = false;

/** Watch match state and emit ADM-style throw lines into the logger mirror. */
export function setupDedomedGameDataTriggerMirror() {
  if (wired) return;
  wired = true;

  AutodartsToolsGameData.watch((value, oldValue) => {
    try {
      handleGameDataMirrorLog(value, oldValue);
    } catch {
      // ignore
    }
  });
}
