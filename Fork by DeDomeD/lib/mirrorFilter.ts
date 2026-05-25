/**
 * Logger filter logic ported from Autodarts Modules worker-mirror-ui.js
 */

import type { MirrorLine } from "./workerMirrorLog";

export type MirrorCat = "AD" | "SB" | "OBS" | "WLED" | "MISC";
export type MirrorCatTier = 0 | 1 | 2;

export type MirrorCatTiers = Record<MirrorCat, MirrorCatTier>;

export const DEFAULT_MIRROR_CAT_TIERS: MirrorCatTiers = {
  AD: 0,
  SB: 0,
  OBS: 0,
  WLED: 0,
  MISC: 0
};

export function flattenMirrorSegments(segments: { text?: string }[]) {
  if (!Array.isArray(segments)) return "";
  let out = "";
  for (let i = 0; i < segments.length; i += 1) {
    out += segments[i]?.text == null ? "" : String(segments[i].text);
  }
  return out;
}

/** Strip `#123` serial and mirror UI tag `[AD]`/`[ADM]`/… before minimal-filter checks. */
export function mirrorPlainForFilter(plain: string) {
  return String(plain || "")
    .trim()
    .replace(/^#\d+\s+/i, "")
    .trim()
    .replace(/^\[(?:ad|adm|sb|obs|wled|misc)\]\s*/i, "")
    .trim();
}

export function mirrorPlainLowerForFilter(plain: string) {
  return mirrorPlainForFilter(plain).toLowerCase();
}

export function inferMirrorLineCategory(ent: { category?: string; segments?: { text?: string }[] }) {
  const fromServer = String(ent?.category || "").toUpperCase();
  if (
    fromServer === "AD" ||
    fromServer === "SB" ||
    fromServer === "OBS" ||
    fromServer === "WLED" ||
    fromServer === "MISC"
  ) {
    return fromServer as MirrorCat;
  }
  const plain = flattenMirrorSegments(ent?.segments || []);
  const trimPlain = String(plain || "").trim();
  if (/^wled controller\b/i.test(trimPlain)) return "WLED" as MirrorCat;
  if (/message handler error/i.test(plain) && /GET_WLED|TRIGGER_WLED/i.test(plain)) return "WLED";
  if (/message handler error/i.test(plain) && /"type"\s*:\s*"OBS_/i.test(plain)) return "OBS";
  if (/message handler error/i.test(plain) && /"type"\s*:\s*"SB_/i.test(plain)) return "SB";
  if (/^\[MISC\]|\[MISC\]/i.test(plain)) return "MISC";
  if (/\[ADM\][^\n]*\bZoom\b/i.test(plain) || /\bZoom\s+[TD]\d/i.test(plain)) return "OBS";
  if (/\[ADM\]/i.test(plain)) return "AD";
  if (/^\[SB\]|\[SB\]/i.test(plain) || /\bstreamerbot\b/i.test(plain)) return "SB";
  if (/^\[OBS\]|\[OBS\]/i.test(plain) || /^OBS\s/i.test(plain.trim())) return "OBS";
  if (/^\[WLED\]|\[WLED\]/i.test(plain) || /\bwled\b/i.test(plain)) return "WLED";
  if (/\[AutoDart - Modules\]/i.test(plain)) return "MISC";
  return "MISC";
}

export function parseMirrorFilterTokens(raw: string) {
  const s = String(raw || "").trim();
  if (!s) return { include: [] as string[], exclude: [] as string[] };
  const parts = s.split(/\s+/).filter(Boolean);
  const include: string[] = [];
  const exclude: string[] = [];
  for (const p of parts) {
    if (p.startsWith("-") && p.length > 1) exclude.push(p.slice(1).toLowerCase());
    else include.push(p.toLowerCase());
  }
  return { include, exclude };
}

export function mirrorLinePassesTextFilter(plainLower: string, rawFilter: string) {
  const { include, exclude } = parseMirrorFilterTokens(rawFilter);
  for (const ex of exclude) {
    if (!ex) continue;
    if (plainLower.includes(ex)) return false;
  }
  for (const inc of include) {
    if (!inc) continue;
    if (!plainLower.includes(inc)) return false;
  }
  return true;
}

function miscIsSbConnectionDetail(plainLower: string) {
  const s = String(plainLower || "").trim();
  if (!/^\[misc\]/i.test(s)) return false;
  return (
    /\bconnecting to streamerbot\b/i.test(s) ||
    /\breconnect scheduled\b/i.test(s) ||
    /\sstreamerbot ws open\b/i.test(s) ||
    /\sstreamerbot ws closed\b/i.test(s)
  );
}

function miscIsObsConnectionDetail(plainLower: string) {
  const s = String(plainLower || "").trim();
  if (!/^\[misc\]/i.test(s)) return false;
  return (
    /\bobs connecting\b/i.test(s) ||
    /\bobs ws open\b/i.test(s) ||
    /\bobs reconnect\b/i.test(s) ||
    /\bobs endpoint unreachable\b/i.test(s) ||
    /\bobs websocket failed\b/i.test(s) ||
    /\bobs reconnect exhausted\b/i.test(s)
  );
}

function miscTierMinimalOk(plain: string, plainLower: string) {
  if (miscIsSbConnectionDetail(plainLower) || miscIsObsConnectionDetail(plainLower)) return false;
  if (/extension ready/i.test(plainLower)) return true;
  if (!/^\[misc\]/i.test(String(plain || "").trim())) return false;
  return /\b(error|warn|fatal)\b/i.test(plainLower);
}

function adMinimalOk(plainLower: string) {
  const p = mirrorPlainLowerForFilter(plainLower);
  if (/checkout guide/i.test(p)) return false;
  return (
    /\bthrow\s+\d+\s*->/i.test(p) ||
    /player turn/.test(p) ||
    /end turn/.test(p) ||
    /leg win/.test(p) ||
    /\bbust\b/.test(p) ||
    /game on/.test(p) ||
    /next leg/.test(p) ||
    /takeout/.test(p)
  );
}

function sbMinimalOk(plainLower: string) {
  const p = mirrorPlainLowerForFilter(plainLower);
  if (/streamerbot\s+(connected|disconnected)/i.test(p)) return true;
  if (/\bsb\s+action\b/i.test(p)) return true;
  return false;
}

function obsZoomEngineDiagInPlain(plainLower: string) {
  return (
    /checkout auto zoom (skipped|applied|failed)/i.test(plainLower) ||
    /managed zoom (skipped|applied)/i.test(plainLower)
  );
}

function obsMinimalOk(plainLower: string) {
  const p = mirrorPlainLowerForFilter(plainLower);
  if (/\bobs\s+(connected|disconnected)\b/i.test(p)) return true;
  if (obsZoomEngineDiagInPlain(p)) return false;
  if (/\bzoom\b/i.test(p) && !obsZoomEngineDiagInPlain(p)) return true;
  return false;
}

function wledMinimalOk(plainLower: string) {
  const raw = String(plainLower || "").trim();
  if (/^wled controller\s+(connected|disconnected)\b/i.test(raw)) return true;

  const p = mirrorPlainLowerForFilter(plainLower);
  if (/^wled controller\s+(connected|disconnected)\b/.test(p)) return true;
  if (/^matrix\s+\d+\s*=/.test(p)) return true;

  const pipeCount = (p.match(/\|/g) || []).length;
  if (pipeCount >= 2) return true;
  if (pipeCount < 2 && /\s=\s/.test(p) && /=\s*[\d?—-]+$/.test(p.replace(/\s+$/g, ""))) {
    return true;
  }
  return false;
}

export function isMirrorLineVisible(
  ent: { category?: string; segments?: { text?: string }[] },
  tiers: MirrorCatTiers
) {
  const cat = inferMirrorLineCategory(ent);
  const plain = flattenMirrorSegments(ent?.segments || []);
  const plainLower = plain.toLowerCase();
  const tier = tiers[cat] ?? 0;

  if (cat === "MISC") {
    const tm = tiers.MISC;
    if (tm === 1) return true;
    if (tm === 2) {
      if (tiers.SB === 1 && miscIsSbConnectionDetail(plainLower)) return true;
      if (tiers.OBS === 1 && miscIsObsConnectionDetail(plainLower)) return true;
      return false;
    }
    return miscTierMinimalOk(plain, plainLower);
  }

  if (tier === 2) return false;
  if (tier === 1) return true;
  if (cat === "AD") return adMinimalOk(plainLower);
  if (cat === "SB") return sbMinimalOk(plainLower);
  if (cat === "OBS") return obsMinimalOk(plainLower);
  if (cat === "WLED") return wledMinimalOk(plainLower);
  return false;
}

export type VisibleMirrorEntry = {
  ent: MirrorLine;
  cat: MirrorCat;
  plain: string;
};

export function getMirrorVisibleEntries(
  lines: MirrorLine[],
  tiers: MirrorCatTiers,
  filterRaw: string
): VisibleMirrorEntry[] {
  const out: VisibleMirrorEntry[] = [];
  for (let i = 0; i < lines.length; i += 1) {
    const ent = lines[i];
    if (!ent || typeof ent !== "object") continue;
    const cat = inferMirrorLineCategory(ent);
    if (!isMirrorLineVisible(ent, tiers)) continue;
    const plain = flattenMirrorSegments(ent.segments);
    const plainLower = plain.toLowerCase();
    if (!mirrorLinePassesTextFilter(plainLower, filterRaw)) continue;
    out.push({ ent, cat, plain });
  }
  return out;
}

export function normalizeMirrorCatTiers(raw: unknown): MirrorCatTiers {
  const keys: MirrorCat[] = ["AD", "SB", "OBS", "WLED", "MISC"];
  const out = { ...DEFAULT_MIRROR_CAT_TIERS };
  if (raw && typeof raw === "object" && !Array.isArray(raw)) {
    for (const k of keys) {
      const n = Number((raw as Record<string, number>)[k]);
      if (n === 0 || n === 1 || n === 2) out[k] = n as MirrorCatTier;
    }
  }
  return out;
}

export function cycleMirrorCatTier(current: number): MirrorCatTier {
  const base = Number.isFinite(current) && current >= 0 && current <= 2 ? current : 0;
  return ((base + 1) % 3) as MirrorCatTier;
}

export const MIRROR_CAT_LABELS: Record<MirrorCat, string> = {
  AD: "AD",
  SB: "SB",
  OBS: "OBS",
  WLED: "WLED",
  MISC: "ALL"
};

export const MIRROR_CAT_TITLES: Record<MirrorCat, string> = {
  AD: "Autodarts / ADM — 0 minimal, 1 alles, 2 aus",
  SB: "Streamer.bot — 0 minimal, 1 alles, 2 aus",
  OBS: "OBS — 0 minimal, 1 alles, 2 aus",
  WLED: "WLED — 0 minimal, 1 alles, 2 aus",
  MISC: "Sonstiges — 0 minimal, 1 alles, 2 aus"
};
