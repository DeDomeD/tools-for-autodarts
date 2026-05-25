/**
 * Auth helpers safe for the service worker (no DOM / Audio).
 */

export async function getAuthToken(): Promise<string> {
  const { AutodartsToolsGlobalStatus } = await import("./storage");
  const globalStatus = await AutodartsToolsGlobalStatus.getValue();
  return globalStatus.auth?.token || "";
}

/** Decodes JWT `sub` claim (user id). */
export async function getUserIdFromToken(): Promise<string | null> {
  try {
    const token = await getAuthToken();
    if (!token) return null;

    const parts = token.split(".");
    if (parts.length !== 3) return null;

    const payload = JSON.parse(atob(parts[1]));
    return payload.sub || null;
  } catch (error) {
    console.error("Error decoding JWT token:", error);
    return null;
  }
}
