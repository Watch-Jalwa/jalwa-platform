/**
 * Browser helper: dual-send TikTok events to Jalwa → Events API with shared event_id.
 * Never throws. Failures are ignored (marketing must not break checkout).
 */

const TTCLID_STORAGE_KEY = "jalwa_ttclid";
const TTCLID_TTL_MS = 30 * 24 * 60 * 60 * 1000;

function newEventId() {
  try {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
      return crypto.randomUUID();
    }
  } catch {
    /* fall through */
  }
  return `evt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

function readCookie(name) {
  if (typeof document === "undefined") return undefined;
  try {
    const parts = document.cookie.split(";");
    for (const part of parts) {
      const trimmed = part.trim();
      if (!trimmed.startsWith(`${name}=`)) continue;
      return decodeURIComponent(trimmed.slice(name.length + 1));
    }
  } catch {
    return undefined;
  }
  return undefined;
}

function browserLocalStorage() {
  if (typeof window === "undefined") return undefined;
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
}

/** Capture ttclid from the current URL into localStorage (30-day TTL). */
export function captureTtclidFromLocation() {
  if (typeof window === "undefined") return undefined;
  try {
    const fromUrl = new URLSearchParams(window.location.search).get("ttclid")?.trim();
    if (fromUrl) {
      const payload = { value: fromUrl.slice(0, 256), capturedAt: Date.now() };
      browserLocalStorage()?.setItem(TTCLID_STORAGE_KEY, JSON.stringify(payload));
      return payload.value;
    }
  } catch {
    /* ignore */
  }
  return readStoredTtclid();
}

export function readStoredTtclid() {
  try {
    const raw = browserLocalStorage()?.getItem(TTCLID_STORAGE_KEY);
    if (!raw) return undefined;
    const parsed = JSON.parse(raw);
    if (!parsed?.value || typeof parsed.capturedAt !== "number") return undefined;
    if (Date.now() - parsed.capturedAt > TTCLID_TTL_MS) {
      browserLocalStorage()?.removeItem(TTCLID_STORAGE_KEY);
      return undefined;
    }
    return parsed.value;
  } catch {
    return undefined;
  }
}

export function readTikTokTtpCookie() {
  return readCookie("_ttp");
}

/**
 * Fire-and-forget POST to `/api/campaign/tiktok-event`.
 * Returns the event_id used (so callers can pass the same id to Pixel).
 */
export function queueTikTokServerEvent(input) {
  const eventId = String(input.eventId ?? "").trim() || newEventId();
  const clippedId = eventId.slice(0, 128);
  if (typeof window === "undefined" || typeof fetch !== "function") return clippedId;

  try {
    const ttclid = captureTtclidFromLocation() || readStoredTtclid();
    const ttp = readTikTokTtpCookie();
    const pageUrl =
      String(input.pageUrl ?? "").trim() ||
      (typeof window.location?.href === "string" ? window.location.href : "");
    const pageReferrer =
      String(input.pageReferrer ?? "").trim() ||
      (typeof document !== "undefined" ? document.referrer || undefined : undefined);

    void fetch("/api/campaign/tiktok-event", {
      method: "POST",
      credentials: "same-origin",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        event: input.event,
        eventId: clippedId,
        pageUrl: pageUrl.slice(0, 2048),
        ...(pageReferrer ? { pageReferrer: String(pageReferrer).slice(0, 2048) } : {}),
        ...(ttclid ? { ttclid } : {}),
        ...(ttp ? { ttp } : {}),
        ...(typeof input.value === "number" ? { value: input.value } : {}),
        ...(input.currency ? { currency: input.currency } : {}),
        ...(input.contentId ? { contentId: input.contentId } : {}),
        ...(input.contentName ? { contentName: input.contentName } : {}),
        ...(input.orderId ? { orderId: input.orderId } : {}),
        ...(input.email ? { email: input.email } : {}),
        ...(input.phone ? { phone: input.phone } : {}),
        ...(input.externalId ? { externalId: input.externalId } : {}),
        eventTime: Math.floor(Date.now() / 1000),
      }),
      cache: "no-store",
      keepalive: true,
    }).catch(() => undefined);
  } catch {
    /* ignore */
  }
  return clippedId;
}
