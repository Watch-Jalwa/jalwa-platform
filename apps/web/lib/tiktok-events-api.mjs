/**
 * TikTok Events API 2.0 (server-side). Marketing only — never Subs source of truth.
 * Requires TIKTOK_EVENTS_API_ACCESS_TOKEN (server-only). Pixel ID is public.
 *
 * @see https://business-api.tiktok.com/portal/docs/setup-guide-for-web/v1.3
 */

import { createHash } from "node:crypto";

import { JALWA_TIKTOK_PIXEL_DEFAULT } from "./tiktok-pixel.mjs";

const EVENTS_API_URL = "https://business-api.tiktok.com/open_api/v1.3/event/track/";

/** Client-approved web events only (same set as browser Pixel). */
export const TIKTOK_EVENTS_API_ALLOWED = [
  "Pageview",
  "ViewContent",
  "InitiateCheckout",
  "AddPaymentInfo",
  "Subscribe",
];

function pixelId() {
  const runtime =
    process.env.TIKTOK_PIXEL_ID?.trim() || process.env.NEXT_PUBLIC_TIKTOK_PIXEL_ID?.trim() || "";
  const value = runtime || JALWA_TIKTOK_PIXEL_DEFAULT;
  return /^[A-Z0-9]{10,64}$/i.test(value) ? value : JALWA_TIKTOK_PIXEL_DEFAULT;
}

function accessToken() {
  const token = process.env.TIKTOK_EVENTS_API_ACCESS_TOKEN?.trim() ?? "";
  return token.length >= 16 ? token : null;
}

/** Map browser Pixel names → Events API standard names (dedupe requires match). */
export function normalizeTikTokEventsApiEventName(event) {
  const trimmed = String(event ?? "").trim();
  if (trimmed === "PageView" || trimmed === "Pageview" || trimmed === "page") {
    return "Pageview";
  }
  if (TIKTOK_EVENTS_API_ALLOWED.includes(trimmed)) {
    return trimmed;
  }
  return null;
}

function sha256Hex(value) {
  return createHash("sha256").update(value).digest("hex");
}

function normalizeEmail(email) {
  return email.trim().toLowerCase();
}

/** E.164-ish: keep leading +, digits only after. */
export function normalizePhoneE164(phone) {
  const trimmed = String(phone ?? "").trim();
  if (!trimmed) return null;
  const digits = trimmed.replace(/[^\d+]/g, "");
  if (digits.startsWith("+") && digits.length >= 10) return digits;
  // Pakistan local 03xxxxxxxxx → +92…
  if (/^03\d{9}$/.test(digits)) return `+92${digits.slice(1)}`;
  if (/^92\d{10}$/.test(digits)) return `+${digits}`;
  return digits.startsWith("+") ? digits : null;
}

export function buildTikTokEventsApiPayload(input, options = {}) {
  const eventName = normalizeTikTokEventsApiEventName(input.event);
  if (!eventName) {
    throw new Error(`unsupported_tiktok_event:${input.event}`);
  }

  const userIn = input.user ?? {};
  const user = {};
  if (userIn.ttclid?.trim()) user.ttclid = userIn.ttclid.trim();
  if (userIn.ttp?.trim()) user.ttp = userIn.ttp.trim();
  if (userIn.ip?.trim()) user.ip = userIn.ip.trim();
  if (userIn.userAgent?.trim()) user.user_agent = userIn.userAgent.trim();
  if (userIn.locale?.trim()) user.locale = userIn.locale.trim();
  if (userIn.email?.trim()) user.email = sha256Hex(normalizeEmail(userIn.email));
  if (userIn.externalId?.trim()) user.external_id = sha256Hex(userIn.externalId.trim());
  if (userIn.phoneE164?.trim()) {
    const phone = normalizePhoneE164(userIn.phoneE164);
    if (phone) user.phone = sha256Hex(phone);
  }

  const propsIn = input.properties ?? {};
  const properties = {};
  const contentId = propsIn.contentId?.trim() || "premium";
  const contentName = propsIn.contentName?.trim() || "Jalwa Premium";
  const contentType = propsIn.contentType?.trim() || "product";
  properties.content_type = contentType;
  properties.contents = [
    {
      content_id: contentId,
      content_type: contentType,
      content_name: contentName,
      ...(typeof propsIn.value === "number" ? { price: propsIn.value } : {}),
    },
  ];
  if (typeof propsIn.value === "number") properties.value = propsIn.value;
  if (propsIn.currency?.trim()) properties.currency = propsIn.currency.trim().toUpperCase();
  if (propsIn.orderId?.trim()) properties.order_id = propsIn.orderId.trim();
  if (propsIn.description?.trim()) properties.description = propsIn.description.trim();

  const page = {
    url: String(input.pageUrl ?? "").trim() || "https://watch-jalwa.com/",
  };
  if (input.pageReferrer?.trim()) page.referrer = input.pageReferrer.trim();

  const eventTime =
    typeof input.eventTime === "number" && Number.isFinite(input.eventTime)
      ? Math.floor(input.eventTime)
      : Math.floor(Date.now() / 1000);

  const payload = {
    event_source: "web",
    event_source_id: options.pixelId ?? pixelId(),
    data: [
      {
        event: eventName,
        event_time: eventTime,
        event_id: String(input.eventId ?? "").trim(),
        user,
        page,
        properties,
      },
    ],
  };

  const testCode =
    options.testEventCode?.trim() ||
    input.testEventCode?.trim() ||
    process.env.TIKTOK_EVENTS_API_TEST_CODE?.trim() ||
    "";
  if (testCode) payload.test_event_code = testCode;

  return payload;
}

/**
 * Send one web event to TikTok Events API. Never throws — analytics must not break checkout.
 */
export async function sendTikTokEventsApiEvent(input) {
  try {
    const token = accessToken();
    if (!token) {
      return { ok: false, skipped: true, reason: "token_missing" };
    }
    if (!String(input.eventId ?? "").trim()) {
      return { ok: false, skipped: true, reason: "event_id_missing" };
    }
    if (!normalizeTikTokEventsApiEventName(input.event)) {
      return { ok: false, skipped: true, reason: "event_not_allowed" };
    }

    const body = buildTikTokEventsApiPayload(input);
    const response = await fetch(EVENTS_API_URL, {
      method: "POST",
      headers: {
        "Access-Token": token,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
      cache: "no-store",
    });

    const json = await response.json().catch(() => ({}));
    const code = typeof json.code === "number" ? json.code : response.status;
    // TikTok success code is 0.
    if (response.ok && code === 0) {
      return {
        ok: true,
        code,
        ...(typeof json.message === "string" ? { message: json.message } : {}),
      };
    }
    return {
      ok: false,
      code,
      message: typeof json.message === "string" ? json.message : `http_${response.status}`,
      reason: "tiktok_rejected",
    };
  } catch (error) {
    return {
      ok: false,
      reason: "network_error",
      ...(error instanceof Error ? { message: error.message } : { message: "unknown" }),
    };
  }
}

export function isTikTokEventsApiConfigured() {
  return accessToken() !== null;
}
