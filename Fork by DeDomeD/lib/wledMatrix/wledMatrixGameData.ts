import { safeRuntimeSendMessage } from "@dedomed/lib/extensionRuntime";
import {
  configureWledMatrixEngine,
  scheduleWledMatrixFollowTrigger
} from "@dedomed/lib/wledMatrix/engineCore.js";
import { pickWledMatrixSettings, wledMatrixToEngineSettings } from "@dedomed/lib/wledMatrix/wledMatrixConfig";
import type { IGameData } from "@/utils/game-data-storage";
import type { IConfig } from "@/utils/storage";
import type { IMatch } from "@/utils/websocket-helpers";

let lastMatchId = "";
let lastPlayer = -1;
let lastThrowCount = -1;
let lastScoresKey = "";

function scoresKey(match: IMatch | undefined) {
  if (!match?.gameScores) return "";
  return match.gameScores.map((x) => (Number.isFinite(x) ? String(x) : "?")).join(",");
}

function engineSettings(config: IConfig) {
  return wledMatrixToEngineSettings(config);
}

function mirrorLogFromEngine(opts: { segmentLabel?: string; score?: string }) {
  const label = String(opts?.segmentLabel || "Matrix").trim();
  const score = String(opts?.score ?? "").trim() || "—";
  void safeRuntimeSendMessage({
    type: "ADM_MIRROR_PUSH",
    category: "WLED",
    segments: [
      { css: "color:#facc15;font-weight:700", text: "[ADM] " },
      { css: "color:#fef9c3;font-weight:600", text: `${label} = ${score}` }
    ]
  });
}

export function handleWledMatrixGameData(
  value: IGameData,
  oldValue: IGameData | null | undefined,
  config: IConfig
) {
  const m = pickWledMatrixSettings(config);
  if (!m.enabled) return;

  const match = value?.match;
  if (!match?.turns?.[0]) return;

  configureWledMatrixEngine({
    getSettings: () => engineSettings(config),
    onMatrixScoreLog: mirrorLogFromEngine
  });

  const settings = engineSettings(config);
  const turn = match.turns[0];
  const throws = turn.throws || [];
  const oldMatch = oldValue?.match;
  const oldTurn = oldMatch?.turns?.[0];
  const oldThrows = oldTurn?.throws || [];

  const matchId = String(match.id || "");
  if (matchId !== lastMatchId) {
    lastMatchId = matchId;
    lastPlayer = -1;
    lastThrowCount = -1;
    lastScoresKey = "";
    if (match.variant !== "Bull-off" && match.gameScores?.length) {
      scheduleWledMatrixFollowTrigger(
        "gameon",
        {
          matchId,
          playerScores: match.gameScores,
          player: match.player,
          playerIndex: match.player
        },
        settings
      );
    }
  }

  const sk = scoresKey(match);
  if (sk && sk !== lastScoresKey && throws.length === oldThrows.length) {
    lastScoresKey = sk;
    scheduleWledMatrixFollowTrigger(
      "throw",
      {
        matchId,
        player: match.player,
        playerIndex: match.player,
        playerScores: match.gameScores,
        __admVisitMeta: {
          throwLogPlayerIndex: match.player,
          throwerRemainingScore: match.gameScores?.[match.player]
        }
      },
      settings
    );
  }

  if (match.player !== lastPlayer && throws.length === 0) {
    lastPlayer = match.player;
    const rem = match.gameScores?.[match.player];
    scheduleWledMatrixFollowTrigger(
      "player_turn",
      {
        matchId,
        player: match.player,
        playerIndex: match.player,
        playerScores: match.gameScores,
        remainingScore: Number.isFinite(rem) ? rem : undefined
      },
      settings
    );
  }

  if (throws.length > lastThrowCount || (throws.length > oldThrows.length && throws.length > 0)) {
    lastThrowCount = throws.length;
    lastScoresKey = sk;
    const pi = match.player;
    const rem = match.gameScores?.[pi];
    scheduleWledMatrixFollowTrigger(
      "throw",
      {
        matchId,
        player: pi,
        playerIndex: pi,
        playerScores: match.gameScores,
        __admVisitMeta: {
          throwLogPlayerIndex: pi,
          throwerRemainingScore: rem
        }
      },
      settings
    );
  }

  if (turn.busted && !oldTurn?.busted) {
    scheduleWledMatrixFollowTrigger(
      "busted",
      {
        matchId,
        player: match.player,
        playerIndex: match.player,
        playerScores: match.gameScores,
        __admVisitMeta: {
          throwLogPlayerIndex: match.player,
          throwerRemainingScore: match.gameScores?.[match.player]
        }
      },
      settings
    );
  }
}
