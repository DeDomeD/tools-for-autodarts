import type { IConfig } from "@/utils/storage";

export interface ISbCustomEffect {
  id: string;
  key: string;
  name: string;
  trigger: string;
  enabled: boolean;
}

export interface ISbEffectsSettings {
  enabled: boolean;
  enableMiss: boolean;
  enableDouble: boolean;
  enableTriple: boolean;
  enableBull: boolean;
  enableDBull: boolean;
  enableBullCheckout: boolean;
  emitThrowTriggersDuringBullOffPhase: boolean;
  enableT20: boolean;
  enableT19: boolean;
  enableT18: boolean;
  enableT17: boolean;
  enableHigh100: boolean;
  enableHigh140: boolean;
  enable180: boolean;
  enableNoScore: boolean;
  enableWaschmaschine: boolean;
  enableBust: boolean;
  enableWinner: boolean;
  enableCorrection: boolean;
  enableMyTurnStart: boolean;
  enableOpponentTurnStart: boolean;
  enableSpecialMiss: boolean;
  missGuardOnDoubleOut: boolean;
  missGuardThreshold: number;
  myAutodartsUsername: string;
  turnStartSbMode: "player_name" | "my_opponent";
  turnStartSuffixTemplate: string;
  customEffectsJson: string;
  actions: Record<string, string>;
}

export const defaultSbEffectsSettings: ISbEffectsSettings = {
  enabled: false,
  enableMiss: true,
  enableDouble: true,
  enableTriple: true,
  enableBull: true,
  enableDBull: true,
  enableBullCheckout: true,
  emitThrowTriggersDuringBullOffPhase: false,
  enableT20: true,
  enableT19: true,
  enableT18: true,
  enableT17: true,
  enableHigh100: true,
  enableHigh140: true,
  enable180: true,
  enableNoScore: true,
  enableWaschmaschine: true,
  enableBust: true,
  enableWinner: true,
  enableCorrection: true,
  enableMyTurnStart: true,
  enableOpponentTurnStart: true,
  enableSpecialMiss: true,
  missGuardOnDoubleOut: true,
  missGuardThreshold: 40,
  myAutodartsUsername: "",
  turnStartSbMode: "player_name",
  turnStartSuffixTemplate: "{name} Turn",
  customEffectsJson: "[]",
  actions: {
    miss: "Miss",
    dbl: "Double",
    tpl: "Triple",
    bull: "Bull",
    dbull: "DBull",
    t20: "T20",
    t19: "T19",
    t18: "T18",
    t17: "T17",
    high100: "High 100",
    high140: "High 140",
    oneeighty: "180",
    noScore: "No Score",
    waschmaschine: "Waschmaschine",
    bust: "Bust",
    winner: "Winner",
    specialMiss: "Special Miss",
    correction: "Korrektur",
    myTurnStart: "My Turn Start",
    opponentTurnStart: "Opponent Turn Start"
  }
};

export function parseSbCustomEffects(raw: string): ISbCustomEffect[] {
  try {
    const arr = JSON.parse(String(raw || "[]"));
    if (!Array.isArray(arr)) return [];
    return arr
      .filter((item) => item && typeof item === "object")
      .map((item) => ({
        id: String(item.id || "").trim(),
        key: String(item.key || "").trim(),
        name: String(item.name || "").trim(),
        trigger: String(item.trigger || "").trim().toLowerCase(),
        enabled: item.enabled !== false
      }))
      .filter((item) => item.id && item.key && item.name && item.trigger);
  } catch {
    return [];
  }
}

export function pickSbEffectsSettings(config: IConfig | null | undefined): ISbEffectsSettings {
  const raw = (config?.sbEffects || {}) as Partial<ISbEffectsSettings>;
  const actions = {
    ...defaultSbEffectsSettings.actions,
    ...(raw.actions && typeof raw.actions === "object" ? raw.actions : {})
  };
  return {
    enabled: raw.enabled === true,
    enableMiss: raw.enableMiss !== false,
    enableDouble: raw.enableDouble !== false,
    enableTriple: raw.enableTriple !== false,
    enableBull: raw.enableBull !== false,
    enableDBull: raw.enableDBull !== false,
    enableBullCheckout: raw.enableBullCheckout !== false,
    emitThrowTriggersDuringBullOffPhase: raw.emitThrowTriggersDuringBullOffPhase === true,
    enableT20: raw.enableT20 !== false,
    enableT19: raw.enableT19 !== false,
    enableT18: raw.enableT18 !== false,
    enableT17: raw.enableT17 !== false,
    enableHigh100: raw.enableHigh100 !== false,
    enableHigh140: raw.enableHigh140 !== false,
    enable180: raw.enable180 !== false,
    enableNoScore: raw.enableNoScore !== false,
    enableWaschmaschine: raw.enableWaschmaschine !== false,
    enableBust: raw.enableBust !== false,
    enableWinner: raw.enableWinner !== false,
    enableCorrection: raw.enableCorrection !== false,
    enableMyTurnStart: raw.enableMyTurnStart !== false,
    enableOpponentTurnStart: raw.enableOpponentTurnStart !== false,
    enableSpecialMiss: raw.enableSpecialMiss !== false,
    missGuardOnDoubleOut: raw.missGuardOnDoubleOut !== false,
    missGuardThreshold: Number.isFinite(Number(raw.missGuardThreshold))
      ? Math.trunc(Number(raw.missGuardThreshold))
      : 40,
    myAutodartsUsername: String(raw.myAutodartsUsername || ""),
    turnStartSbMode: raw.turnStartSbMode === "my_opponent" ? "my_opponent" : "player_name",
    turnStartSuffixTemplate: String(raw.turnStartSuffixTemplate || "{name} Turn"),
    customEffectsJson: String(raw.customEffectsJson || "[]"),
    actions
  };
}

export function sbEffectsToEngineSettings(config: IConfig | null | undefined) {
  const s = pickSbEffectsSettings(config);
  return {
    installedModules: [ "effects" ],
    sbEnabled: config?.sbEnabled !== false,
    sbUrl: String(config?.sbUrl || "ws://127.0.0.1:8080/").trim(),
    sbPassword: String(config?.sbPassword || ""),
    customEffectsJson: s.customEffectsJson,
    actions: s.actions,
    ...s
  };
}
