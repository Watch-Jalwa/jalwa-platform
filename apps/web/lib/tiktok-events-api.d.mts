export const TIKTOK_EVENTS_API_ALLOWED: readonly string[];
export function normalizeTikTokEventsApiEventName(event: string): string | null;
export function normalizePhoneE164(phone: string): string | null;
export function buildTikTokEventsApiPayload(
  input: Record<string, unknown>,
  options?: Record<string, unknown>,
): Record<string, unknown>;
export function sendTikTokEventsApiEvent(
  input: Record<string, unknown>,
): Promise<Record<string, unknown>>;
export function isTikTokEventsApiConfigured(): boolean;
