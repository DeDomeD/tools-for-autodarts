import {
  ensureObsZoomRuntime,
  getAdmObsZoom,
  syncObsZoomRuntime
} from "@dedomed/lib/obsZoom/admObsZoomRuntime";
import { pickObsZoomSettings } from "@dedomed/lib/obsZoom/obsZoomConfig";
import { AutodartsToolsConfig } from "@/utils/storage";
import { AutodartsToolsGameData } from "@/utils/game-data-storage";
import type { IConfig } from "@/utils/storage";
import type { IGameData } from "@/utils/game-data-storage";
import type { IThrow } from "@/utils/websocket-helpers";

let wired = false;
let lastMatchId = "";
let lastThrowSig = "";

function dartPoints(t: IThrow): number {
  const seg = t?.segment;
  if (!seg) return 0;
  const n = Number(seg.number);
  const m = Number(seg.multiplier);
  if (Number.isFinite(n) && Number.isFinite(m)) return Math.trunc(n * m);
  return 0;
}

export function handleObsZoomGameData(
  value: IGameData,
  oldValue: IGameData | null | undefined,
  config: IConfig
) {
  const z = pickObsZoomSettings(config);
  if (!z.enabled || config.obsEnabled === false) return;

  const match = value?.match;
  if (!match?.turns?.[0]) return;

  const obs = getAdmObsZoom();
  if (!obs?.handleActionTrigger) return;

  const matchId = String(match.id || "");
  if (matchId !== lastMatchId) {
    lastMatchId = matchId;
    lastThrowSig = "";
    if (match.variant !== "Bull-off" && match.gameScores?.length) {
      obs.handleActionTrigger("x01_game_start", {
        matchId,
        playerScores: match.gameScores,
        player: match.player,
        playerIndex: match.player,
        state: { player: match.player }
      });
    }
  }

  const turn = match.turns[0];
  const throws = turn.throws || [];
  const oldThrows = oldValue?.match?.turns?.[0]?.throws || [];
  if (throws.length <= oldThrows.length) return;

  const t = throws[throws.length - 1];
  const sig = `${matchId}:${match.player}:${throws.length}:${t?.id || ""}`;
  if (sig === lastThrowSig) return;
  lastThrowSig = sig;

  const points = dartPoints(t);
  const seg = String(t?.segment?.name || "").toUpperCase();
  const pi = match.player;
  const rem = match.gameScores?.[pi];
  obs.handleActionTrigger("throw", {
    matchId,
    player: pi,
    playerIndex: pi,
    points,
    sum: points,
    segment: seg,
    state: { player: pi },
    __admVisitMeta: { throwLogPlayerIndex: pi, throwerRemainingScore: rem }
  });

  if (throws.length >= 3) {
    const visitSum = throws.slice(-3).reduce((a, x) => a + dartPoints(x), 0);
    if (visitSum === 180) obs.handleActionTrigger("180", { playerIndex: pi, sum: 180 });
    else if (visitSum >= 140) obs.handleActionTrigger("140", { playerIndex: pi, sum: visitSum });
    else if (visitSum >= 100) obs.handleActionTrigger("range_100_139", { playerIndex: pi, sum: visitSum });
  }

  if (turn.busted && !oldValue?.match?.turns?.[0]?.busted) {
    obs.handleActionTrigger("busted", {
      playerIndex: pi,
      __admVisitMeta: { throwLogPlayerIndex: pi, throwerRemainingScore: rem }
    });
  }
}

export function setupDedomedGameDataObsZoom() {
  if (wired) return;
  wired = true;

  AutodartsToolsGameData.watch(async (value, oldValue) => {
    try {
      const config = await AutodartsToolsConfig.getValue();
      if (pickObsZoomSettings(config).enabled) {
        await syncObsZoomRuntime(config);
      }
      handleObsZoomGameData(value, oldValue, config);
    } catch {
      // ignore
    }
  });
}
