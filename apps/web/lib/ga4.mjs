/**
 * GA4 via gtag (Measurement ID G-DD2RBFYCV3 for stream Jalwa / 16612831111).
 * Marketing only — never the source of truth for Premium Subs reports.
 */

export const JALWA_GA4_SCRIPT_ID = "jalwa-ga4-gtag";
export const JALWA_GA_MEASUREMENT_META = "jalwa-ga-measurement-id";
/** GA4 Measurement ID for stream Jalwa. */
export const JALWA_GA_MEASUREMENT_ID = "G-DD2RBFYCV3";

function metaContent(name) {
  if (typeof document === "undefined" || typeof document.querySelector !== "function") {
    return "";
  }
  return document.querySelector(`meta[name="${name}"]`)?.getAttribute("content")?.trim() ?? "";
}

export function resolveGaMeasurementId() {
  const runtime = metaContent(JALWA_GA_MEASUREMENT_META);
  const buildTime =
    typeof process !== "undefined"
      ? String(process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID ?? process.env.GA_MEASUREMENT_ID ?? "").trim()
      : "";
  const value = runtime || buildTime || JALWA_GA_MEASUREMENT_ID;
  return /^G-[A-Z0-9]+$/i.test(value) ? value.toUpperCase() : "";
}

export function isGa4Configured() {
  return Boolean(resolveGaMeasurementId());
}

function gtagScriptAlreadyPresent(id) {
  if (typeof document === "undefined") return false;
  if (typeof document.getElementById === "function" && document.getElementById(JALWA_GA4_SCRIPT_ID)) {
    return true;
  }
  if (typeof document.querySelector !== "function") return false;
  // GTM Google tag also injects gtag/js for the same Measurement ID — reuse it.
  const encoded = encodeURIComponent(id);
  return Boolean(
    document.querySelector(
      `script[src*="googletagmanager.com/gtag/js"][src*="${encoded}"], script[src*="googletagmanager.com/gtag/js"][src*="${id}"]`,
    ),
  );
}

function ensureGtag() {
  if (typeof window === "undefined") return null;
  const id = resolveGaMeasurementId();
  if (!id) return null;

  window.dataLayer = window.dataLayer || [];
  if (typeof window.gtag !== "function") {
    // Must match Google's stub: push the Arguments object, not a rest Array.
    // Array pushes are ignored by gtag.js and never send /g/collect hits.
    window.gtag = function gtag() {
      window.dataLayer.push(arguments);
    };
  }

  if (!gtagScriptAlreadyPresent(id)) {
    const script = document.createElement("script");
    script.id = JALWA_GA4_SCRIPT_ID;
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`;
    if (document.head?.appendChild) document.head.appendChild(script);
    window.gtag("js", new Date());
  }

  // Always disable automatic page_view (including when reusing GTM's gtag/js).
  // Ga4Boot sends explicit page_view with the correct page_path for /landing1.
  window.gtag("config", id, { send_page_view: false });
  return window.gtag;
}

/** Load gtag/js + config as soon as the client boots (all pages). Never throws. */
export function bootGa4() {
  try {
    return ensureGtag() !== null;
  } catch {
    return false;
  }
}

function cleanedParams(params = {}) {
  const cleaned = {};
  for (const [key, value] of Object.entries(params ?? {})) {
    if (value === undefined) continue;
    cleaned[key] = value;
  }
  return cleaned;
}

/** Explicit page_view for Realtime / Tag Assistant. Never throws. */
export function trackGa4PageView(options = {}) {
  try {
    const gtag = ensureGtag();
    if (!gtag) return;
    const pagePath = options.pagePath ?? window.location.pathname;
    const pageLocation = options.pageLocation ?? window.location.href;
    const pageTitle = options.pageTitle ?? (typeof document !== "undefined" ? document.title : "");
    gtag("event", "page_view", {
      page_path: pagePath,
      page_location: pageLocation,
      page_title: pageTitle,
      ...cleanedParams(options.params),
    });
  } catch {
    /* ignore analytics failures */
  }
}

/** Fire a GA4 event. Never throws — analytics must not break checkout. */
export function logGa4Event(eventName, params = {}) {
  try {
    const gtag = ensureGtag();
    if (!gtag || !eventName) return;
    gtag("event", eventName, cleanedParams(params));
  } catch {
    /* ignore analytics failures */
  }
}
