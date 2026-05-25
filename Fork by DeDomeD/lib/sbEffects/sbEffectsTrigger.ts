import { fireSbDoAction } from "@dedomed/lib/sbConnection";
import {
  parseSbCustomEffects,
  pickSbEffectsSettings,
  type ISbEffectsSettings
} from "@dedomed/lib/sbEffects/sbEffectsConfig";
import type { IGameData } from "@/utils/game-data-storage";
import type { IConfig } from "@/utils/storage";
import type { IMatch, IThrow } from "@/utils/websocket-helpers";

function normTrigger(v: string) {
  return String(v || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "_");
}

function triggerMatches(rule: string, key: string) {
  const t = normTrigger(rule);
  const k = normTrigger(key);
  if (!t || !k) return false;
  if (t === k) return true;
  const range = t.match(/^range_(\d+)_(\d+)$/);
  if (range) {
    const sum = Number(key.split(":")[1]);
    if (!Number.isFinite(sum)) return false;
    return sum >= Number(range[1]) && sum <= Number(range[2]);
  }
  return false;
}

function dartPoints(t: IThrow): number {
  const seg = t?.segment;
  if (!seg) return 0;
  const name = String(seg.name || "").toUpperCase();
  if (name === "MISS" || name.startsWith("M")) return 0;
  const n = Number(seg.number);
  const m = Number(seg.multiplier);
  if (Number.isFinite(n) && Number.isFinite(m)) return Math.trunc(n * m);
  return 0;
}

function segmentTrigger(t: IThrow): string | null {
  const seg = t?.segment;
  if (!seg) return null;
  const name = String(seg.name || "").toUpperCase();
  const n = Number(seg.number);
  const m = Number(seg.multiplier);
  if (name === "MISS" || name.startsWith("M")) return "miss";
  if (n === 25 && m === 1) return "bull";
  if (n === 25 && m === 2) return "dbull";
  if (m === 2) return "dbl";
  if (m === 3) {
    if (n === 20) return "t20";
    if (n === 19) return "t19";
    if (n === 18) return "t18";
    if (n === 17) return "t17";
    return "tpl";
  }
  return null;
}

function fireAction(settings: ISbEffectsSettings, actionKey: string, payload: Record<string, unknown> = {}) {
  const name = String(settings.actions[actionKey] || "").trim();
  if (!name) return;
  fireSbDoAction(name, payload);
}

function fireCustom(settings: ISbEffectsSettings, key: string, payload: Record<string, unknown> = {}) {
  const sent = new Set<string>();
  for (const item of parseSbCustomEffects(settings.customEffectsJson)) {
    if (!item.enabled) continue;
    if (!triggerMatches(item.trigger, key)) continue;
    const ak = normTrigger(item.key);
    if (ak && sent.has(ak)) continue;
    if (ak) sent.add(ak);
    fireSbDoAction(item.name, {
      ...payload,
      customEffectId: item.id,
      customTrigger: key
    });
  }
}

function dispatchTrigger(settings: ISbEffectsSettings, key: string, payload: Record<string, unknown> = {}) {
  fireCustom(settings, key, payload);
  const k = normTrigger(key);
  if (!k) return;

  const builtin: Record<string, { flag: keyof ISbEffectsSettings; actionKey: string }> = {
    miss: { flag: "enableMiss", actionKey: "miss" },
    dbl: { flag: "enableDouble", actionKey: "dbl" },
    tpl: { flag: "enableTriple", actionKey: "tpl" },
    bull: { flag: "enableBull", actionKey: "bull" },
    dbull: { flag: "enableDBull", actionKey: "dbull" },
    t20: { flag: "enableT20", actionKey: "t20" },
    t19: { flag: "enableT19", actionKey: "t19" },
    t18: { flag: "enableT18", actionKey: "t18" },
    t17: { flag: "enableT17", actionKey: "t17" },
    high100: { flag: "enableHigh100", actionKey: "high100" },
    high140: { flag: "enableHigh140", actionKey: "high140" },
    "180": { flag: "enable180", actionKey: "oneeighty" },
    oneeighty: { flag: "enable180", actionKey: "oneeighty" },
    noscore: { flag: "enableNoScore", actionKey: "noScore" },
    waschmaschine: { flag: "enableWaschmaschine", actionKey: "waschmaschine" },
    bust: { flag: "enableBust", actionKey: "bust" },
    winner: { flag: "enableWinner", actionKey: "winner" },
    correction: { flag: "enableCorrection", actionKey: "correction" },
    my_turn_start: { flag: "enableMyTurnStart", actionKey: "myTurnStart" },
    opponent_turn_start: { flag: "enableOpponentTurnStart", actionKey: "opponentTurnStart" },
    specialmiss: { flag: "enableSpecialMiss", actionKey: "specialMiss" },
    range_100_139: { flag: "enableHigh100", actionKey: "high100" },
    "140": { flag: "enableHigh140", actionKey: "high140" }
  };

  const entry = builtin[k];
  if (entry && settings[entry.flag] === true) {
    fireAction(settings, entry.actionKey, payload);
  }
}

let lastPlayer = -1;
let lastMatchId = "";
let lastThrowSig = "";

export function handleSbEffectsGameData(
  value: IGameData,
  oldValue: IGameData | null | undefined,
  config: IConfig
) {
  const settings = pickSbEffectsSettings(config);
  if (!settings.enabled || config.sbEnabled === false) return;

  const match = value?.match;
  if (!match?.turns?.[0]) return;

  const matchId = String(match.id || "");
  if (matchId !== lastMatchId) {
    lastMatchId = matchId;
    lastPlayer = -1;
    lastThrowSig = "";
    if (match.variant !== "Bull-off" && match.gameScores?.length) {
      dispatchTrigger(settings, "gameon", { matchId });
    }
  }

  const pi = match.player;
  if (pi !== lastPlayer) {
    lastPlayer = pi;
    const myName = String(settings.myAutodartsUsername || "")
      .trim()
      .toLowerCase()
      .replace(/\s+/g, "");
    const active = match.players?.[pi];
    const activeName = String(active?.name || active?.user?.name || "")
      .trim()
      .toLowerCase()
      .replace(/\s+/g, "");
    if (settings.turnStartSbMode === "player_name" && activeName) {
      const suffix = String(settings.turnStartSuffixTemplate || "{name} Turn").replace(
        "{name}",
        String(active?.name || active?.user?.name || `Player ${pi + 1}`).trim()
      );
      fireSbDoAction(suffix, { playerIndex: pi });
    } else if (myName && activeName) {
      dispatchTrigger(settings, activeName === myName ? "my_turn_start" : "opponent_turn_start", {
        playerIndex: pi
      });
    } else {
      dispatchTrigger(settings, pi === 0 ? "my_turn_start" : "opponent_turn_start", { playerIndex: pi });
    }
  }

  const turn = match.turns[0];
  const throws = turn.throws || [];
  const oldThrows = oldValue?.match?.turns?.[0]?.throws || [];
  if (throws.length <= oldThrows.length) return;

  const t = throws[throws.length - 1];
  const sig = `${matchId}:${pi}:${throws.length}:${t?.id || ""}`;
  if (sig === lastThrowSig) return;
  lastThrowSig = sig;

  const trig = segmentTrigger(t);
  if (trig) dispatchTrigger(settings, trig, { playerIndex: pi, points: dartPoints(t) });

  if (throws.length >= 3) {
    const sum = throws.slice(-3).reduce((a, x) => a + dartPoints(x), 0);
    if (sum === 0) dispatchTrigger(settings, "noScore", { playerIndex: pi });
    if (sum >= 100) dispatchTrigger(settings, "high100", { playerIndex: pi, sum: String(sum) });
    if (sum >= 140) dispatchTrigger(settings, "high140", { playerIndex: pi, sum: String(sum) });
    if (sum === 180) dispatchTrigger(settings, "180", { playerIndex: pi });
  }
}
