/**
 * Upstream-Feature-IDs (PageConfig / Settings-Kacheln), die um ADM/DDD-Funktionen ergänzt wurden.
 * Für Tags auf der Kachel und in hinzugefügten Einstellungs-Abschnitten.
 */
export const ADM_PARTIAL_FEATURE_IDS = [
  "discord-webhooks",
] as const;

export type AdmPartialFeatureId = (typeof ADM_PARTIAL_FEATURE_IDS)[number];

export function isAdmPartialFeature(id: string): id is AdmPartialFeatureId {
  return (ADM_PARTIAL_FEATURE_IDS as readonly string[]).includes(id);
}
