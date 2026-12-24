/**
 * Browser TikTok Pixel loader + track helper.
 * Marketing only — never the source of truth for paid entitlements.
 * Failures must never throw into checkout / payment return / auth.
 *
 * Stub matches TikTok’s official base code: `ttq` is an Array whose entries the remote
 * SDK drains on load. A function/`q`-property stub leaves Subscribe stuck and never
 * sends `pixel/act` after JazzCash return.
 */

export const JALWA_TIKTOK_PIXEL_META = "jalwa-tiktok-pixel-id";
export const JALWA_TIKTOK_DEBUG_META = "jalwa-tiktok-pixel-debug";
export const JALWA_TIKTOK_TEST_EVENT_META = "jalwa-tiktok-test-event-code";
/** Client-supplied Jalwa Pixel (landing1 / utm=T). Overridable via env. */
export const JALWA_TIKTOK_PIXEL_DEFAULT = "DBU5R83C77UCDH70PUCG";

const DEDUPE_PREFIX = "jalwa.tt.event.";

function metaContent(name) {
  if (typeof document === "undefined") return "";
  const el = document.querySelector(`meta[name="${name}"]`);
  return String(el?.getAttribute("content") ?? "").trim();
}

function queryParam(name) {
  if (typeof window === "undefined") return "";
  try {
    return new URL(window.location.href).searchParams.get(name)?.trim() ?? "";
  } catch {
    return "";
  }
}

function readMetaPixelId() {
  return metaContent(JALWA_TIKTOK_PIXEL_META);
}

/** Events Manager Test Events code (TEST…) — browser Pixel + Test Events panel. */
export function tiktokTestEventCode() {
  const fromQuery = queryParam("tt_test_event_code") || queryParam("test_event_code");
  const fromMeta = metaContent(JALWA_TIKTOK_TEST_EVENT_META);
  const fromEnv =
    typeof process !== "undefined"
      ? String(process.env.NEXT_PUBLIC_TIKTOK_TEST_EVENT_CODE ?? "").trim()
      : "";
  const value = fromQuery || fromMeta || fromEnv;
  return /^TEST[A-Z0-9]{2,64}$/i.test(value) ? value.toUpperCase() : null;
}

/** Pixel Helper / Events Manager debug — URL `tt_debug=1` or runtime meta/env. */
export function isTikTokPixelDebugEnabled() {
  const fromQuery = queryParam("tt_debug").toLowerCase();
  if (fromQuery === "1" || fromQuery === "true" || fromQuery === "yes") return true;
  const fromMeta = metaContent(JALWA_TIKTOK_DEBUG_META).toLowerCase();
  if (fromMeta === "1" || fromMeta === "true") return true;
  const fromEnv =
    typeof process !== "undefined"
      ? String(process.env.NEXT_PUBLIC_TIKTOK_PIXEL_DEBUG ?? "").trim().toLowerCase()
      : "";
  return fromEnv === "1" || fromEnv === "true";
}

export function resolveTikTokPixelId(override) {
  const fromOverride = String(override ?? "").trim();
  if (fromOverride) return fromOverride;
  if (typeof process !== "undefined") {
    const fromEnv = String(
      process.env.NEXT_PUBLIC_TIKTOK_PIXEL_ID ?? process.env.TIKTOK_PIXEL_ID ?? "",
    ).trim();
    if (fromEnv) return fromEnv;
  }
  const fromMeta = readMetaPixelId();
  if (fromMeta) return fromMeta;
  return JALWA_TIKTOK_PIXEL_DEFAULT;
}

/**
 * Official-style stub: Array + setAndDefer. Remote events.js drains array entries.
 * @see https://ads.tiktok.com/help/ (Events / Pixel base code)
 */
function ensureTtqStub() {
  if (typeof window === "undefined") return null;
  try {
    const w = window;
    const n = "ttq";
    w.TiktokAnalyticsObject = n;
    if (w.ttq && w.ttq._jalwaReady) return w.ttq;
    const ttq = (w.ttq = w.ttq || []);
    ttq.methods = [
      "page",
      "track",
      "identify",
      "instances",
      "debug",
      "on",
      "off",
      "once",
      "ready",
      "alias",
      "group",
      "enableCookie",
      "disableCookie",
      "holdConsent",
      "revokeConsent",
      "grantConsent",
    ];
    ttq.setAndDefer = function setAndDefer(t, method) {
      t[method] = function () {
        t.push([method].concat(Array.prototype.slice.call(arguments)));
      };
    };
    for (const method of ttq.methods) {
      ttq.setAndDefer(ttq, method);
    }
    ttq.instance = function instance(id) {
      const inst = (ttq._i = ttq._i || {});
      inst[id] = inst[id] || [];
      for (const method of ttq.methods) {
        ttq.setAndDefer(inst[id], method);
      }
      return inst[id];
    };
    ttq.load = function load(pixelId, options) {
      const i = "https://analytics.tiktok.com/i18n/pixel/events.js";
      ttq._i = ttq._i || {};
      ttq._i[pixelId] = [];
      ttq._i[pixelId]._u = i;
      ttq._t = ttq._t || {};
      ttq._t[pixelId] = Date.now();
      ttq._o = ttq._o || {};
      ttq._o[pixelId] = options || {};
      const existing = document.querySelector(`script[data-jalwa-tiktok-pixel="${pixelId}"]`);
      if (existing) return;
      const script = document.createElement("script");
      script.type = "text/javascript";
      script.async = true;
      script.src = `${i}?sdkid=${encodeURIComponent(pixelId)}&lib=${n}`;
      script.dataset.jalwaTiktokPixel = pixelId;
      const first = document.getElementsByTagName("script")[0];
      if (first?.parentNode) {
        first.parentNode.insertBefore(script, first);
      } else {
        document.head.appendChild(script);
      }
    };
    ttq._jalwaReady = true;
    return ttq;
  } catch {
    return null;
  }
}

let loadedPixelId = null;
let pageFired = false;

/** Load Pixel SDK and fire base PageView once per page load. Never throws. */
export function ensureTikTokPixel(pixelIdOverride) {
  try {
    const pixelId = resolveTikTokPixelId(pixelIdOverride);
    if (!pixelId || typeof window === "undefined") return null;
    const ttq = ensureTtqStub();
    if (!ttq) return null;
    if (loadedPixelId !== pixelId) {
      const testEventCode = tiktokTestEventCode();
      ttq.load(pixelId, testEventCode ? { test_event_code: testEventCode } : {});
      loadedPixelId = pixelId;
      pageFired = false;
      if (isTikTokPixelDebugEnabled() && typeof ttq.debug === "function") {
        try {
          ttq.debug(true);
        } catch {
          /* ignore */
        }
      }
    }
    if (!pageFired) {
      ttq.page();
      pageFired = true;
    }
    return pixelId;
  } catch {
    return null;
  }
}

function conversionKey(eventName, eventId) {
  return `${DEDUPE_PREFIX}${eventName}:${eventId}`;
}

export function wasTikTokConversionFired(eventName, eventId) {
  try {
    if (!eventId) return false;
    const key = conversionKey(eventName, eventId);
    return (
      (typeof localStorage !== "undefined" && localStorage.getItem(key) === "1") ||
      (typeof sessionStorage !== "undefined" && sessionStorage.getItem(key) === "1")
    );
  } catch {
    return false;
  }
}

export function markTikTokConversionFired(eventName, eventId) {
  try {
    if (!eventId) return;
    const key = conversionKey(eventName, eventId);
    if (typeof localStorage !== "undefined") localStorage.setItem(key, "1");
    if (typeof sessionStorage !== "undefined") sessionStorage.setItem(key, "1");
  } catch {
    /* ignore */
  }
}

/**
 * Track a TikTok event. Never throws.
 * Jalwa client-approved events: PageView, ViewContent, InitiateCheckout, AddPaymentInfo, Subscribe.
 * Do not fire AddToCart or CompletePayment unless newly requested.
 * For Subscribe (and CompletePayment if ever requested), pass options.event_id — dedupe is applied.
 */
export function logTikTokEvent(eventName, payload = {}, options = {}) {
  try {
    const pixelId = ensureTikTokPixel(options.pixelId);
    if (!pixelId || typeof window === "undefined" || typeof window.ttq?.track !== "function") {
      return false;
    }
    const eventId = String(options.event_id ?? "").trim();
    const isConversion = eventName === "Subscribe" || eventName === "CompletePayment";
    if (isConversion && (!eventId || wasTikTokConversionFired(eventName, eventId))) {
      return false;
    }
    if (eventId) {
      window.ttq.track(eventName, payload, { event_id: eventId });
    } else {
      window.ttq.track(eventName, payload);
    }
    if (isConversion && eventId) {
      markTikTokConversionFired(eventName, eventId);
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * Opt-in Events Manager activation for `Subscribe` (debug / Test Events only).
 * Requires `tt_activate_subscribe=1` plus `tt_debug=1` and/or a `TEST…` test event code.
 * Does not replace a real JazzCash success Subscribe for production reporting.
 */
export function activateTikTokSubscribeForEventsManager(params = {}) {
  try {
    const activate = queryParam("tt_activate_subscribe").toLowerCase();
    if (activate !== "1" && activate !== "true" && activate !== "yes") return false;
    if (!isTikTokPixelDebugEnabled() && !tiktokTestEventCode()) return false;
    const eventId = `activate-subscribe-${Date.now()}`;
    return logTikTokEvent(
      "Subscribe",
      {
        contents: params.contents,
        content_type: "product",
        value: typeof params.value === "number" ? params.value : 990,
        currency: params.currency ?? "PKR",
        traffic_source: params.traffic_source,
        landing: params.landing ?? "landing1",
        activation: true,
      },
      { event_id: eventId },
    );
  } catch {
    return false;
  }
}

/** Reset module state (tests only). */
export function __resetTikTokPixelForTests() {
  loadedPixelId = null;
  pageFired = false;
  if (typeof window !== "undefined" && window.ttq) {
    try {
      delete window.ttq._jalwaReady;
      window.ttq = undefined;
    } catch {
      /* ignore */
    }
  }
}
