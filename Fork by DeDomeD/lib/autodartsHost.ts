/** Nur play.autodarts.io (inkl. Subdomains). */

export function isAutodartsPlayUrl(url: string | undefined | null): boolean {
  try {
    const host = new URL(String(url || "")).hostname.toLowerCase();
    return host === "play.autodarts.io" || host.endsWith(".play.autodarts.io");
  } catch {
    return false;
  }
}

export function isAutodartsPlayLocation(loc: Location = globalThis.location): boolean {
  try {
    return isAutodartsPlayUrl(loc.href);
  } catch {
    return false;
  }
}
