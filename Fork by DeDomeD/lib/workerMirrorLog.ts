/**
 * Ring buffer for service-worker console mirror (ported from Autodarts Modules).
 */

export type MirrorSegment = { css: string; text: string };

export type MirrorLine = {
  id: number;
  segments: MirrorSegment[];
  category: string;
};

const cap = 2500;
const entries: MirrorLine[] = [];
let nextLineId = 0;
let lastPushSig = "";
let lastPushAt = 0;
const DEDUPE_MS = 450;

function entrySignature(segs: MirrorSegment[]) {
  return segs.map((s) => String(s?.text ?? "")).join("");
}

function normalizeCategory(raw: string) {
  const c = String(raw || "").toUpperCase();
  if (c === "SB" || c === "OBS" || c === "WLED" || c === "MISC") return c;
  return "AD";
}

export const workerMirrorLog = {
  pushEntry(entry: { segments: MirrorSegment[]; category?: string }) {
    const segs = entry?.segments;
    if (!Array.isArray(segs) || !segs.length) return;
    const hasText = segs.some((s) => String(s?.text || "").length > 0);
    if (!hasText) return;
    const sig = entrySignature(segs);
    const now = Date.now();
    if (sig && sig === lastPushSig && now - lastPushAt < DEDUPE_MS) return;
    lastPushSig = sig;
    lastPushAt = now;
    const id = nextLineId++;
    entries.push({
      id,
      segments: segs,
      category: normalizeCategory(entry?.category || "")
    });
    while (entries.length > cap) entries.shift();
  },

  getSince(afterId: number) {
    const aid = Number.isFinite(afterId) ? afterId : -1;
    if (!entries.length) {
      return { lines: [] as MirrorLine[], lastId: -1, truncated: false };
    }
    const oldestId = entries[0].id;
    if (aid >= 0 && aid < oldestId - 1) {
      const lastId = entries[entries.length - 1].id;
      return {
        lines: entries.map((e) => ({ ...e })),
        lastId,
        truncated: true
      };
    }
    const lines = entries.filter((e) => e.id > aid).map((e) => ({ ...e }));
    return {
      lines,
      lastId: entries[entries.length - 1].id,
      truncated: false
    };
  },

  clear() {
    function flattenEntry(e: MirrorLine) {
      if (!e?.segments?.length) return "";
      return e.segments.map((s) => s?.text ?? "").join("");
    }
    let keeper: MirrorLine | null = null;
    for (let i = entries.length - 1; i >= 0; i -= 1) {
      if (/extension ready/i.test(flattenEntry(entries[i]))) {
        keeper = entries[i];
        break;
      }
    }
    entries.length = 0;
    nextLineId = 0;
    if (keeper) {
      entries.push(keeper);
      nextLineId = keeper.id + 1;
    }
  }
};
