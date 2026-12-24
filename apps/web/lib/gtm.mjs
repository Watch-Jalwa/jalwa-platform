/**
 * Google Tag Manager container bootstrap (official gtm.js snippet).
 * Marketing only — never the source of truth for paid subscriptions.
 */

export const JALWA_GTM_SCRIPT_ID = "jalwa-gtm";
export const JALWA_GTM_CONTAINER_META = "jalwa-gtm-container-id";
/** Jalwa web container. Stream: Jalwa / 16612831111. */
export const JALWA_GTM_CONTAINER_ID = "GTM-MXLDF679";

function metaContent(name) {
  if (typeof document === "undefined" || typeof document.querySelector !== "function") {
    return "";
  }
  return document.querySelector(`meta[name="${name}"]`)?.getAttribute("content")?.trim() ?? "";
}

function runtimeContainerId() {
  return metaContent(JALWA_GTM_CONTAINER_META);
}

export function resolveGtmContainerId() {
  const runtime = runtimeContainerId();
  const buildTime =
    typeof process !== "undefined"
      ? String(process.env.NEXT_PUBLIC_GTM_CONTAINER_ID ?? process.env.GTM_CONTAINER_ID ?? "").trim()
      : "";
  const value = runtime || buildTime || JALWA_GTM_CONTAINER_ID;
  return /^GTM-[A-Z0-9]+$/i.test(value) ? value.toUpperCase() : "";
}

export function isGtmConfigured() {
  return Boolean(resolveGtmContainerId());
}

export function gtmNoscriptSrc() {
  const id = resolveGtmContainerId();
  if (!id) return "";
  return `https://www.googletagmanager.com/ns.html?id=${encodeURIComponent(id)}`;
}

/**
 * Inject official GTM bootstrap once. Never throws.
 * Equivalent to Google's:
 *   (function(w,d,s,l,i){ w[l]=w[l]||[]; w[l].push({'gtm.start':...}); ... gtm.js?id=i })(...)
 */
export function bootGtm() {
  try {
    if (typeof window === "undefined" || typeof document === "undefined") return false;
    const id = resolveGtmContainerId();
    if (!id) return false;
    if (typeof document.getElementById === "function" && document.getElementById(JALWA_GTM_SCRIPT_ID)) {
      return true;
    }

    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });

    const script = document.createElement("script");
    script.id = JALWA_GTM_SCRIPT_ID;
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(id)}`;

    const firstScript =
      typeof document.getElementsByTagName === "function"
        ? document.getElementsByTagName("script")[0]
        : null;
    if (firstScript?.parentNode) {
      firstScript.parentNode.insertBefore(script, firstScript);
    } else if (document.head?.appendChild) {
      document.head.appendChild(script);
    } else {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

/** GTM Preview / custom-event triggers listen for `{event: name}` rows. Never throws. */
export function pushGtmDataLayer(eventName, params = {}) {
  try {
    if (typeof window === "undefined" || !eventName) return;
    window.dataLayer = window.dataLayer || [];
    const row = { event: eventName };
    for (const [key, value] of Object.entries(params ?? {})) {
      if (value === undefined) continue;
      row[key] = value;
    }
    window.dataLayer.push(row);
  } catch {
    /* analytics must never break checkout */
  }
}
