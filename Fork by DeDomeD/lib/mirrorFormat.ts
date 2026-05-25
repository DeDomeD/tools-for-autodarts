/**
 * Format console / logger lines for the worker mirror (ported from ADM logger + status log).
 */

import type { MirrorSegment } from "./workerMirrorLog";

export type MirrorCat = "AD" | "SB" | "OBS" | "WLED" | "MISC";

const TAG_STYLE = "color:#64748b;font-weight:700";
const BODY_INFO = "color:#e2e8f0;font-weight:500";
const BODY_WARN = "color:#fcd34d;font-weight:500";
const BODY_ERR = "color:#fda4af;font-weight:500";
const BODY_OK = "color:#16a34a;font-weight:600";

export function bodyStyleForLevel(level: string) {
  if (level === "error") return BODY_ERR;
  if (level === "warn") return BODY_WARN;
  return BODY_INFO;
}

export function flattenArgs(args: unknown[]) {
  return args
    .map((a) => {
      if (a == null) return "";
      if (typeof a === "string") return a;
      try {
        return JSON.stringify(a);
      } catch {
        return String(a);
      }
    })
    .join(" ");
}

/**
 * Parse `console.log` format strings with `%c` / `%s` (ported from ADM adm-trigger-worker.js).
 * Preserves multi-segment styling for the logger UI.
 */
export function segmentsFromStyledConsole(format: string, argv: unknown[]): MirrorSegment[] {
  const segments: MirrorSegment[] = [];
  let fi = 0;
  let ai = 0;
  let style = "";
  let buf = "";
  const fmt = String(format || "");
  const args = Array.isArray(argv) ? argv : [];

  const flushBuf = () => {
    if (!buf) return;
    const last = segments[segments.length - 1];
    if (last && last.css === style) last.text += buf;
    else segments.push({ css: style, text: buf });
    buf = "";
  };

  const pushVal = (val: unknown) => {
    const t = val == null ? "" : String(val);
    if (!t) return;
    const last = segments[segments.length - 1];
    if (last && last.css === style) last.text += t;
    else segments.push({ css: style, text: t });
  };

  while (fi < fmt.length) {
    const p = fmt.indexOf("%", fi);
    if (p === -1) {
      buf += fmt.slice(fi);
      break;
    }
    buf += fmt.slice(fi, p);
    if (p + 1 >= fmt.length) break;
    const spec = fmt[p + 1];
    if (spec === "%") {
      buf += "%";
      fi = p + 2;
      continue;
    }
    if (spec === "c") {
      flushBuf();
      style = ai < args.length ? String(args[ai++]) : "";
      fi = p + 2;
      continue;
    }
    if (spec === "s" || spec === "d" || spec === "i" || spec === "f") {
      flushBuf();
      if (ai < args.length) pushVal(args[ai++]);
      fi = p + 2;
      continue;
    }
    fi = p + 2;
  }
  flushBuf();
  return segments;
}

function popMirrorCategoryArg(args: unknown[]): { argv: unknown[]; category?: MirrorCat } {
  const argv = [...args];
  const last = argv[argv.length - 1];
  if (
    last &&
    typeof last === "object" &&
    !Array.isArray(last) &&
    Object.prototype.hasOwnProperty.call(last, "mirrorCategory")
  ) {
    const mc = String((last as { mirrorCategory?: string }).mirrorCategory || "AD").toUpperCase();
    argv.pop();
    const category =
      mc === "SB" || mc === "OBS" || mc === "WLED" || mc === "MISC" ? (mc as MirrorCat) : "AD";
    return { argv, category };
  }
  return { argv };
}

/** Plain text from segments (for category + minimal filter). */
/** Drop noisy content-script console lines (structured AD lines come from admTriggerMirrorLog). */
export function shouldSkipConsoleMirror(plain: string) {
  const t = String(plain || "").trim();
  if (!t) return true;
  if (/^\[ADM\]/i.test(t)) return true;
  if (/^Autodarts Tools:/i.test(t)) return true;
  if (/websocket capture|websocket-incoming|parsed json/i.test(t)) return true;
  if (/Background script|Background: Received message|Background fetch/i.test(t)) return true;
  if (/^Autodarts Tools: WLED:/i.test(t)) return true;
  if (/^Autodarts Tools: caller game data updated/i.test(t)) return true;
  return false;
}

export function flattenMirrorSegments(segments: { text?: string }[]) {
  if (!Array.isArray(segments)) return "";
  let out = "";
  for (let i = 0; i < segments.length; i += 1) {
    out += segments[i]?.text == null ? "" : String(segments[i].text);
  }
  return out;
}

export function inferCategoryFromPlain(plain: string): MirrorCat {
  const text = String(plain || "");
  const t = text.toLowerCase();
  const trim = text.trim();

  if (/^wled controller\b/i.test(trim)) return "WLED";
  if (/message handler error/i.test(text) && /GET_WLED|TRIGGER_WLED/i.test(text)) return "WLED";
  if (/message handler error/i.test(text) && /"type"\s*:\s*"OBS_/i.test(text)) return "OBS";
  if (/message handler error/i.test(text) && /"type"\s*:\s*"SB_/i.test(text)) return "SB";
  if (/^\[misc\]/i.test(trim)) return "MISC";
  if (/\[adm\][^\n]*\bzoom\b/i.test(t)) return "OBS";
  if (/\[adm\]/i.test(text)) return "AD";
  if (/^\[sb\]|^\[sb\]/i.test(trim) || /\bstreamerbot\b/i.test(t)) return "SB";
  if (/^\[obs\]|^obs\s/i.test(trim)) return "OBS";
  if (/^\[wled\]|^\[wled\]/i.test(trim)) return "WLED";

  if (/autodarts tools:/i.test(t)) {
    if (/\bwled\b/i.test(t)) return "WLED";
    if (/\bwebsocket\b/i.test(t)) return "AD";
    if (/\bsound\s*fx\b|\bcaller\b/i.test(t)) return "AD";
    if (/\bobs\b/i.test(t)) return "OBS";
    if (/\bstreamerbot\b/i.test(t)) return "SB";
    return "MISC";
  }

  if (/^\[obs\]|^obs\s/i.test(trim)) return "OBS";
  if (/^\[wled\]/i.test(trim) || /\bwled\b/i.test(t)) return "WLED";
  if (/websocket capture|websocket-incoming|parsed json/i.test(t)) return "AD";
  if (/\bobs\b/i.test(t)) return "OBS";
  if (/\bwled\b/i.test(t)) return "WLED";
  if (/\bstreamerbot\b/i.test(t)) return "SB";
  if (/\[autodart - modules\]/i.test(text)) return "MISC";
  return "MISC";
}

export function buildMirrorSegments(
  level: string,
  plain: string,
  category?: MirrorCat
): { segments: MirrorSegment[]; category: MirrorCat } {
  const cat = category ?? inferCategoryFromPlain(plain);
  const bodyStyle = bodyStyleForLevel(level);
  return {
    category: cat,
    segments: [
      { css: TAG_STYLE, text: `[${cat}] ` },
      { css: bodyStyle, text: plain }
    ]
  };
}

export function entryFromConsole(level: string, args: unknown[]) {
  if (args.length >= 1 && typeof args[0] === "string") {
    const fmt = String(args[0]);
    if (/%[csdif]/.test(fmt)) {
      const { argv, category: catOverride } = popMirrorCategoryArg(args.slice(1));
      const segments = segmentsFromStyledConsole(fmt, argv);
      const plain = flattenMirrorSegments(segments);
      if (plain.trim() && segments.length && !shouldSkipConsoleMirror(plain)) {
        return {
          category: catOverride ?? inferCategoryFromPlain(plain),
          segments
        };
      }
    }
  }

  const plain = flattenArgs(args);
  if (!plain.trim()) return null;
  if (shouldSkipConsoleMirror(plain)) return null;
  return buildMirrorSegments(level, plain);
}
