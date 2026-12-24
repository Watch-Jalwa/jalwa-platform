export function captureTtclidFromLocation(): string | undefined;
export function readStoredTtclid(): string | undefined;
export function readTikTokTtpCookie(): string | undefined;
export function queueTikTokServerEvent(input: {
  event: string;
  eventId?: string;
  value?: number;
  currency?: string;
  contentId?: string;
  contentName?: string;
  orderId?: string;
  email?: string;
  phone?: string;
  externalId?: string;
  pageUrl?: string;
  pageReferrer?: string;
}): string;
