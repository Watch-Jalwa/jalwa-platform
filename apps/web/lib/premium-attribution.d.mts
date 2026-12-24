export function isTikTokPreviewClickId(ttclid: string): boolean;
export function extractTtclidFromLandingPath(landingPath: string | undefined | null): string | undefined;
export function sanitizePremiumAttribution(input: unknown): Record<string, string>;
export function sanitizeFunnelMetadata(input: unknown): Record<string, string | number | boolean>;
export const CLIENT_FUNNEL_EVENTS: Set<string>;
