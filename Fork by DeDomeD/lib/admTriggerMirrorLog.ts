/**
 * Match throw / turn lines for the worker mirror (ported from ADM adm-trigger-worker.js).
 * Runs only in the service worker (single watcher — no duplicate lines from content scripts).
 */

import { segmentsFromStyledConsole } from "./mirrorFormat";
import type { MirrorSegment } from "./workerMirrorLog";
import { workerMirrorLog } from "./workerMirrorLog";
import type { IGameData } from "@/utils/game-data-storage";
import type { IMatch, IThrow } from "@/utils/websocket-helpers";

const STYLE_ADM_BUBBLE =
  "background:#64748b;color:#f8fafc;padding:2px 7px;border-radius:8px;font-weight:700;font-size:11px";
const STYLE_THROW_MAIN = "color:#94a3b8;font-weight:500;font-size:12px";
const STYLE_SCORE_PINK = "color:#ec4899;font-weight:700";
const STYLE_TAIL_DIM = "color:#94a3b8;font-weight:500;font-size:11px";
const STYLE_THROWER = "color:#0f766e;font-weight:600;font-size:11px";
const STYLE_SERIAL = "color:#cbd5e1;font-weight:400;font-size:10px";
const STYLE_PLAYER_TURN_LABEL = "color:#86efac;font-weight:600;font-size:12px";
const STYLE_PLAYER_TURN_NAME = "color:#0f766e;font-weight:700;font-size:12px";
const STYLE_END_TURN = "color:#94a3b8;font-weight:500;font-size:12px";
const STYLE_GAME_ON = "color:#60a5fa;font-weight:600;font-size:12px";

let lineSerial = 0;
const seenThrowIds = new Set<string>();
let lastLoggedPlayer = -1;
let lastMatchId = "";
let loggedGameOnForMatch = "";
let loggedLegKey = "";
let lastPlayerTurnKey = "";

function sanitize(s: string) {
  return String(s ?? "")
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .trim();
}

function pushMirror(category: string, segments: MirrorSegment[]) {
  if (!segments.length) return;
  workerMirrorLog.pushEntry({ category, segments });
}

function pushStyled(format: string, args: unknown[], category = "AD") {
  const segments = segmentsFromStyledConsole(format, args);
  if (!segments.length) return;
  pushMirror(category, segments);
}

function playerName(match: IMatch, playerIndex: number) {
  const p = match.players?.[playerIndex];
  return sanitize(p?.name || p?.user?.name || "") || `Spieler ${playerIndex + 1}`;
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

function printPlayerTurn(match: IMatch) {
  const pi = match.player;
  const who = sanitize(playerName(match, pi));
  const rem = match.gameScores?.[pi];
  const requireSuffix =
    Number.isFinite(rem) && rem > 0 ? ` | req. ${Math.trunc(rem)}` : "";
  const avg = match.stats?.[pi]?.legStats?.average;
  const avgSuffix = Number.isFinite(avg) ? ` | avg ${avg.toFixed(1)}` : "";

  if (requireSuffix || avgSuffix) {
    pushStyled(
      `%c[ADM]%c Player Turn : %c%s%c%s`,
      [
        STYLE_ADM_BUBBLE,
        STYLE_PLAYER_TURN_LABEL,
        STYLE_PLAYER_TURN_NAME,
        who,
        STYLE_PLAYER_TURN_LABEL,
        sanitize(`${requireSuffix}${avgSuffix}`)
      ]
    );
  } else {
    pushStyled(`%c[ADM]%c Player Turn : %c%s`, [
      STYLE_ADM_BUBBLE,
      STYLE_PLAYER_TURN_LABEL,
      STYLE_PLAYER_TURN_NAME,
      who
    ]);
  }
}

function printThrow(match: IMatch, t: IThrow, dartIndex: number) {
  lineSerial += 1;
  const pi = match.player;
  const who = sanitize(playerName(match, pi));
  const seg = sanitize(t.segment?.name || "?");
  const scoreStr = String(dartPoints(t));
  const throwerSuffix = who ? ` · ${who}` : "";
  const serialStr = ` #${lineSerial}`;

  pushStyled(
    `%c[ADM]%c Throw %s -> %s  %c%s%c%s%c%s`,
    [
      STYLE_ADM_BUBBLE,
      STYLE_THROW_MAIN,
      String(dartIndex),
      seg,
      STYLE_SCORE_PINK,
      scoreStr,
      STYLE_TAIL_DIM,
      "",
      STYLE_THROWER,
      throwerSuffix,
      STYLE_SERIAL,
      serialStr
    ]
  );
}

function printEndTurn(match: IMatch, turn: IMatch["turns"][0]) {
  const pi = match.player;
  const who = sanitize(playerName(match, pi));
  const darts = turn.throws || [];
  const sum = darts.reduce((acc, x) => acc + dartPoints(x), 0);
  const scoreBits = darts.map((x) => String(dartPoints(x)));
  const breakdownTail = scoreBits.length ? ` = ${scoreBits.join(" + ")}` : "";

  pushStyled(`%c[ADM]%c End Turn : %c%s%c Score: %c%s%c%s`, [
    STYLE_ADM_BUBBLE,
    STYLE_END_TURN,
    STYLE_PLAYER_TURN_NAME,
    who,
    STYLE_END_TURN,
    STYLE_SCORE_PINK,
    String(Math.trunc(sum)),
    STYLE_END_TURN,
    sanitize(breakdownTail)
  ]);
}

function printGameOn(match: IMatch) {
  const scores = match.gameScores;
  const bits =
    Array.isArray(scores) && scores.length >= 2
      ? scores.map((x) => (Number.isFinite(x) ? String(Math.trunc(x)) : "?")).join(" · ")
      : "";
  const body = bits ? `Game ON · ${bits}` : "Game ON";
  pushStyled(`%c[ADM]%c %c%s`, [STYLE_ADM_BUBBLE, STYLE_THROW_MAIN, STYLE_GAME_ON, sanitize(body)]);
}

function printNextLeg(match: IMatch) {
  const setNo = Number.isFinite(match.set) ? match.set + 1 : 1;
  const legNo = Number.isFinite(match.leg) ? match.leg + 1 : 1;
  const body = `Next Leg · Set ${setNo} Leg ${legNo}`;
  pushStyled(`%c[ADM]%c %c%s`, [STYLE_ADM_BUBBLE, STYLE_THROW_MAIN, STYLE_GAME_ON, sanitize(body)]);
}

function resetVisitState(matchId: string) {
  if (matchId !== lastMatchId) {
    lastMatchId = matchId;
    lineSerial = 0;
    seenThrowIds.clear();
    lastLoggedPlayer = -1;
    loggedGameOnForMatch = "";
    loggedLegKey = "";
    lastPlayerTurnKey = "";
  }
}

function maybeLogMatchPhase(match: IMatch, oldMatch?: IMatch | null) {
  const matchId = String(match.id || "");
  if (!matchId) return;

  const throws = match.turns?.[0]?.throws || [];
  const isNewMatch = !oldMatch?.id || oldMatch.id !== matchId;

  if (isNewMatch && loggedGameOnForMatch !== matchId) {
    if (throws.length === 0 || (match.round === 1 && match.leg === 0 && match.set === 0)) {
      loggedGameOnForMatch = matchId;
      printGameOn(match);
    }
  }

  if (oldMatch?.id === matchId) {
    const legKey = `${match.set}|${match.leg}`;
    if ((oldMatch.set !== match.set || oldMatch.leg !== match.leg) && loggedLegKey !== legKey) {
      loggedLegKey = legKey;
      printNextLeg(match);
    }
  }
}

function maybeLogPlayerTurn(match: IMatch, throws: IThrow[]) {
  const turnKey = `${match.id}|p${match.player}|t${throws.length}`;
  if (turnKey === lastPlayerTurnKey) return;
  if (match.player === lastLoggedPlayer && throws.length > 0) return;
  lastPlayerTurnKey = turnKey;
  lastLoggedPlayer = match.player;
  printPlayerTurn(match);
}

export function handleGameDataMirrorLog(value: IGameData, oldValue: IGameData | null | undefined) {
  const match = value?.match;
  if (!match?.turns?.[0]) return;

  const matchId = String(match.id || "");
  resetVisitState(matchId);

  const turn = match.turns[0];
  const throws = turn.throws || [];
  const oldMatch = oldValue?.match;
  const oldTurn = oldMatch?.turns?.[0];
  const oldThrows = oldTurn?.throws || [];

  maybeLogMatchPhase(match, oldMatch);

  if (oldMatch?.id !== match.id || (oldMatch && match.player !== oldMatch.player)) {
    if (throws.length === 0) {
      maybeLogPlayerTurn(match, throws);
    }
  }

  if (throws.length <= oldThrows.length) return;

  for (let i = oldThrows.length; i < throws.length; i += 1) {
    const t = throws[i];
    if (!t) continue;
    const tid = String(t.id || `${matchId}|${i}|${t.segment?.name}|${t.createdAt}`);
    if (seenThrowIds.has(tid)) continue;
    seenThrowIds.add(tid);
    if (seenThrowIds.size > 400) seenThrowIds.clear();

    const dartIndex = i + 1;
    if (dartIndex === 1) {
      maybeLogPlayerTurn(match, throws);
    }
    printThrow(match, t, dartIndex);

    if (dartIndex === 3 && !turn.busted && throws.length >= 3) {
      printEndTurn(match, turn);
    }
  }

  if (loggedGameOnForMatch !== matchId && throws.length === 0 && match.round === 1) {
    loggedGameOnForMatch = matchId;
    printGameOn(match);
  }
}
