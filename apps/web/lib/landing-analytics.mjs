/**
 * Landing / pay-first funnel analytics helpers.
 * Fires GA4 + GTM beside TikTok. Marketing only.
 */

import { logGa4Event } from "./ga4.mjs";
import { bootGtm, pushGtmDataLayer } from "./gtm.mjs";
import {
  activateTikTokSubscribeForEventsManager,
  ensureTikTokPixel,
  logTikTokEvent,
} from "./tiktok-pixel.mjs";
import { captureTtclidFromLocation, queueTikTokServerEvent } from "./tiktok-events-client.mjs";

const GA_SENT_TOKENS_KEY = "jalwa.ga.sent_tokens";
const GA_VIEW_SENT_KEY = "jalwa.ga.view_sent";

/** Display PKR major units for known plan codes (marketing payloads only). */
export function landingOfferValuePkr(planCode) {
  const code = String(planCode ?? "").toLowerCase();
  if (code.includes("annual") || code.includes("yearly")) return 2999;
  return 990;
}

export function landingContentName(planCode, parameter) {
  const code = String(planCode ?? "");
  if (code.includes("annual") || code.includes("yearly")) return "Jalwa Premium Annual";
  if (parameter === "monthly10k") return "Jalwa Premium Monthly (10k credits)";
  return "Jalwa Premium Monthly";
}

function trafficSourceFromUtm(utm) {
  const normalized = String(utm ?? "").trim().toUpperCase();
  if (normalized === "M" || normalized === "META" || normalized === "FACEBOOK") return "meta";
  if (normalized === "T" || normalized === "TIKTOK") return "tiktok";
  return "direct";
}

function ga4Params(ctx, extra = {}) {
  const planCode = String(ctx.planCode ?? "premium-monthly-pkr");
  const source = trafficSourceFromUtm(ctx.utm);
  return {
    traffic_source: source,
    utm_code: String(ctx.utm ?? "").trim() || "D",
    utm_source: source,
    utm_medium: source === "direct" ? "none" : "paid_social",
    landing: ctx.landing,
    campaign_landing: ctx.landing,
    landing_path: ctx.landingPath,
    package_id: ctx.packageCode,
    campaign_package: ctx.packageCode,
    banner_parameter: ctx.parameter,
    campaign_parameter: ctx.parameter,
    utm_campaign: ctx.parameter,
    payment: ctx.payment,
    plan_code: planCode,
    item_id: planCode,
    item_name: landingContentName(planCode, ctx.parameter),
    value: landingOfferValuePkr(planCode),
    currency: "PKR",
    ...extra,
  };
}

function sendMarketingEvent(eventName, params) {
  bootGtm();
  logGa4Event(eventName, params);
  pushGtmDataLayer(eventName, params);
}

function dualSendTikTok(eventName, payload, options = {}) {
  captureTtclidFromLocation();
  const content = Array.isArray(payload.contents) ? payload.contents[0] ?? {} : {};
  const eventId = queueTikTokServerEvent({
    event: eventName === "PageView" ? "Pageview" : eventName,
    ...(options.event_id ? { eventId: options.event_id } : {}),
    ...(typeof payload.value === "number" ? { value: payload.value } : {}),
    ...(typeof payload.currency === "string" ? { currency: payload.currency } : {}),
    ...(content.content_id ? { contentId: String(content.content_id) } : {}),
    ...(content.content_name ? { contentName: String(content.content_name) } : {}),
    ...(options.orderId ? { orderId: options.orderId } : {}),
  });
  return logTikTokEvent(eventName, payload, { event_id: eventId });
}

function landingViewSentKey(ctx) {
  const path =
    typeof window !== "undefined" && window.location
      ? `${window.location.pathname ?? ""}${window.location.search ?? ""}`
      : `/${ctx.landing ?? ""}`;
  return `${ctx.landing ?? ""}|${path}`;
}

function hasSentLandingView(key) {
  try {
    const raw = globalThis.sessionStorage?.getItem(GA_VIEW_SENT_KEY);
    const sent = raw ? JSON.parse(raw) : [];
    return Array.isArray(sent) && sent.includes(key);
  } catch {
    return false;
  }
}

function markSentLandingView(key) {
  try {
    const raw = globalThis.sessionStorage?.getItem(GA_VIEW_SENT_KEY);
    const sent = raw ? JSON.parse(raw) : [];
    const next = Array.isArray(sent) ? sent : [];
    if (next.includes(key)) return;
    next.push(key);
    globalThis.sessionStorage?.setItem(GA_VIEW_SENT_KEY, JSON.stringify(next.slice(-40)));
  } catch {
    /* ignore */
  }
}

function readSentTokens() {
  const tokens = new Set();
  for (const storage of [globalThis.sessionStorage, globalThis.localStorage]) {
    try {
      const raw = storage?.getItem(GA_SENT_TOKENS_KEY);
      if (!raw) continue;
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        for (const token of parsed) tokens.add(String(token));
      }
    } catch {
      /* ignore */
    }
  }
  return tokens;
}

function markSentToken(token) {
  const next = [...readSentTokens(), token].slice(-50);
  const raw = JSON.stringify(next);
  for (const storage of [globalThis.sessionStorage, globalThis.localStorage]) {
    try {
      storage?.setItem(GA_SENT_TOKENS_KEY, raw);
    } catch {
      /* ignore */
    }
  }
}

export function trackLandingView(ctx) {
  try {
    const viewKey = landingViewSentKey(ctx);
    if (hasSentLandingView(viewKey)) {
      ensureTikTokPixel();
      return;
    }
    markSentLandingView(viewKey);
    ensureTikTokPixel();
    const value = landingOfferValuePkr(ctx.planCode);
    const contentName = landingContentName(ctx.planCode, ctx.parameter);
    const payload = {
      contents: [
        {
          content_id: ctx.planCode,
          content_type: "product",
          content_name: contentName,
        },
      ],
      content_type: "product",
      value,
      currency: "PKR",
      traffic_source: ctx.utm,
      utm_code: ctx.utm,
      banner_parameter: ctx.parameter,
      landing: ctx.landing,
      landing_path: ctx.landingPath,
      package: ctx.packageCode,
      payment: ctx.payment,
    };
    const params = ga4Params(ctx);
    sendMarketingEvent("landing_view", params);
    sendMarketingEvent("landing_page_view", params);
    sendMarketingEvent("view_item", params);
    dualSendTikTok("ViewContent", payload);
    // Opt-in: `tt_debug=1` + `tt_activate_subscribe=1` (+ optional TEST code) primes
    // Events Manager so Subscribe becomes Active before a JazzCash journey.
    activateTikTokSubscribeForEventsManager(payload);
  } catch {
    /* never break landing */
  }
}

export function trackLandingCheckoutIntent(ctx) {
  try {
    ensureTikTokPixel();
    const value = landingOfferValuePkr(ctx.planCode);
    const contentName = landingContentName(ctx.planCode, ctx.parameter);
    const base = {
      contents: [
        {
          content_id: ctx.planCode,
          content_type: "product",
          content_name: contentName,
        },
      ],
      content_type: "product",
      value,
      currency: "PKR",
      traffic_source: ctx.utm,
      utm_code: ctx.utm,
      banner_parameter: ctx.parameter,
      landing: ctx.landing,
      package: ctx.packageCode,
      payment: ctx.payment,
    };
    const params = ga4Params(ctx, { user_state: "new" });
    sendMarketingEvent("add_to_cart", params);
    sendMarketingEvent("begin_checkout", ga4Params(ctx));
    dualSendTikTok("InitiateCheckout", base);
    dualSendTikTok("AddPaymentInfo", base);
  } catch {
    /* never break checkout */
  }
}

/**
 * Fire Subscribe once per order/request id after confirmed Premium activation.
 * Do not call on failed / pending returns.
 */
export function trackLandingPaymentSuccess(args) {
  try {
    const orderId = String(args.orderId ?? "").trim();
    if (!orderId) return;
    const planCode = args.planCode || "premium-monthly-pkr";
    const value = landingOfferValuePkr(planCode);
    const conversionEvent =
      String(planCode).toLowerCase().includes("annual") || String(planCode).toLowerCase().includes("yearly")
        ? "purchase"
        : "subscribe";
    const gaToken = `${conversionEvent}:${orderId}`;
    if (!readSentTokens().has(gaToken)) {
      const params = ga4Params(
        {
          planCode,
          landing: args.landing,
          utm: args.utm,
          parameter: args.parameter,
        },
        {
          transaction_id: orderId,
          user_state: "new",
          ...(args.checkoutMode ? { checkout_mode: args.checkoutMode } : {}),
        },
      );
      sendMarketingEvent("payment_result", { ...params, payment_status: "succeeded" });
      sendMarketingEvent(conversionEvent, params);
      markSentToken(gaToken);
    }
    dualSendTikTok(
      "Subscribe",
      {
        contents: [
          {
            content_id: planCode,
            content_type: "product",
            content_name: landingContentName(planCode, args.parameter),
          },
        ],
        content_type: "product",
        value,
        currency: "PKR",
        traffic_source: args.utm,
        landing: args.landing,
        ...(args.checkoutMode ? { checkout_mode: args.checkoutMode } : {}),
      },
      { event_id: orderId, orderId },
    );
  } catch {
    /* never break return UX */
  }
}
