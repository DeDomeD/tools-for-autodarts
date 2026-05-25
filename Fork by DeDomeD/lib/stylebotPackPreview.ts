/**
 * Stylebot-Pack-Vorschau: JSON laden, Hintergrund-URL aus CSS extrahieren (wie ADM module.js).
 */

const previewCache = new Map<string, string>();
const inflight = new Map<string, Promise<string>>();

export function extractHttpBackgroundUrlFromCss(cssText: string) {
  const re = /\burl\s*\(\s*["']?(https?:\/\/[^"')]+)["']?\s*\)/gi;
  const all: string[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(String(cssText || ""))) !== null) {
    let u = String(m[1] || "").trim();
    if (u.startsWith("//")) u = `https:${u}`;
    if (/^https?:\/\//i.test(u)) all.push(u);
  }
  if (!all.length) return "";
  return all.find((u) => /\/images\//i.test(u)) || all[0];
}

/** Stylebot-Exporte: Top-Level-css oder Host-Key `play.autodarts.io` (wie ADM). */
export function extractStylebotPackFromRootJson(json: unknown) {
  const empty = { css: "", layoutFromJson: "" as "" | "horizontal" | "vertical", playIo: null as unknown };
  if (!json || typeof json !== "object") return empty;
  const o = json as Record<string, unknown>;

  const layoutNorm = (raw: unknown) => {
    const s = String(raw || "")
      .trim()
      .toLowerCase()
      .normalize("NFKD")
      .replace(/\p{M}/gu, "");
    if (!s) return "";
    if (/\bvertical\b/.test(s) || /\bvertikal\b/.test(s) || /\bportrait\b/.test(s)) return "vertical" as const;
    if (/\bhorizontal\b/.test(s) || /\blandscape\b/.test(s)) return "horizontal" as const;
    return "";
  };

  const tryHostObject = (pack: unknown) => {
    if (!pack || typeof pack !== "object") return null;
    const css = String((pack as { css?: string }).css || "").trim();
    if (!css) return null;
    return {
      css,
      playIo: pack,
      layoutFromJson: layoutNorm((pack as { layout?: string; orientation?: string }).layout
        ?? (pack as { orientation?: string }).orientation)
    };
  };

  if (typeof o.css === "string" && o.css.trim()) {
    return {
      css: o.css.trim(),
      playIo: { css: o.css.trim() },
      layoutFromJson: layoutNorm(o.layout ?? o.orientation)
    };
  }

  let h = tryHostObject(o["play.autodarts.io"]);
  if (h) {
    if (!h.layoutFromJson) h.layoutFromJson = layoutNorm(o.layout ?? o.orientation);
    return h;
  }
  h = tryHostObject(o.playAutodartsIo);
  if (h) {
    if (!h.layoutFromJson) h.layoutFromJson = layoutNorm(o.layout ?? o.orientation);
    return h;
  }

  const keys = Object.keys(o);
  const candidates: { css: string; score: number; playIo: unknown; layoutFromJson: string }[] = [];
  for (const k of keys) {
    const hit = tryHostObject(o[k]);
    if (!hit) continue;
    const kl = k.toLowerCase();
    let score = 0;
    if (kl.includes("autodarts")) score += 4;
    if (kl.includes("play")) score += 2;
    if (kl.includes("io") || kl.includes("host")) score += 1;
    candidates.push({ ...hit, score });
  }
  candidates.sort((a, b) => b.score - a.score);
  if (candidates.length) {
    const best = candidates[0];
    if (!best.layoutFromJson) best.layoutFromJson = layoutNorm(o.layout ?? o.orientation);
    return { css: best.css, playIo: best.playIo, layoutFromJson: best.layoutFromJson };
  }

  const pack = o.pack ?? o.theme ?? o.stylebot;
  h = tryHostObject(pack);
  if (h) return h;

  return empty;
}

export async function fetchStylebotPackPreviewUrl(packUrl: string) {
  const key = String(packUrl || "").trim();
  if (!key) return "";
  if (previewCache.has(key)) return previewCache.get(key) || "";

  let job = inflight.get(key);
  if (!job) {
    job = (async () => {
      try {
        const res = await fetch(key, { credentials: "omit", cache: "force-cache" });
        if (!res.ok) throw new Error(String(res.status));
        const contentType = String(res.headers.get("content-type") || "").toLowerCase();
        if (!contentType.includes("json") && !key.endsWith(".json")) {
          throw new Error("not-json");
        }
        const json = await res.json();
        const ex = extractStylebotPackFromRootJson(json);
        let css = String(ex.css || "").trim();
        css = css.replace(/(^|[\r\n])\s*\/\/[^\r\n]*/g, "$1");
        const url = extractHttpBackgroundUrlFromCss(css) || "";
        previewCache.set(key, url);
        return url;
      } catch {
        previewCache.set(key, "");
        return "";
      } finally {
        inflight.delete(key);
      }
    })();
    inflight.set(key, job);
  }
  return job;
}
