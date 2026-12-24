const ATTRIBUTION_KEYS = [
  "utm",
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_content",
  "package",
  "parameter",
  "payment",
  "ref",
  "landing",
  "landingPath",
  "he",
  "ttclid",
];

function clip(value, max) {
  return String(value ?? "").trim().slice(0, max);
}

export function isTikTokPreviewClickId(ttclid) {
  const value = String(ttclid ?? "").trim();
  if (!value) return false;
  return /preview/i.test(value) || /^E\.C\.P\.Preview/i.test(value) || /^E_C_P_Preview/i.test(value);
}

export function extractTtclidFromLandingPath(landingPath) {
  if (!landingPath || typeof landingPath !== "string") return undefined;
  const match = /(?:^|[?&#])ttclid=([^&#]*)/i.exec(landingPath);
  if (!match?.[1]) return undefined;
  let raw = match[1].trim();
  try {
    raw = decodeURIComponent(raw.replaceAll("+", " "));
  } catch {
    /* keep raw */
  }
  if (!raw || isTikTokPreviewClickId(raw)) return undefined;
  return clip(raw, 256);
}

export function sanitizePremiumAttribution(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) return {};
  const rawLandingPath = typeof input.landingPath === "string" ? input.landingPath.trim() : "";
  const recoveredTtclid = extractTtclidFromLandingPath(rawLandingPath);
  const out = {};
  for (const key of ATTRIBUTION_KEYS) {
    const raw = input[key];
    if (typeof raw !== "string") continue;
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const max = key === "landingPath" ? 512 : key === "ttclid" ? 256 : 80;
    out[key] = clip(trimmed, max);
  }
  if (out.utm && !out.utm_source) out.utm_source = out.utm;
  if (!out.ttclid && recoveredTtclid) out.ttclid = recoveredTtclid;
  else if (out.ttclid && isTikTokPreviewClickId(out.ttclid)) delete out.ttclid;
  return out;
}

const FORBIDDEN_METADATA_KEYS = new Set([
  "otp", "mpin", "pin", "password", "token", "paymenttoken", "payment_token",
  "authorization", "msisdn", "phone", "cnic", "rawresponse", "securehash", "pp_securehash",
]);

export function sanitizeFunnelMetadata(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) return {};
  const out = {};
  for (const [rawKey, rawValue] of Object.entries(input)) {
    const key = String(rawKey ?? "").trim();
    if (!key || key.length > 40 || FORBIDDEN_METADATA_KEYS.has(key.toLowerCase())) continue;
    if (typeof rawValue === "string") out[key] = clip(rawValue, 120);
    else if (typeof rawValue === "number" && Number.isFinite(rawValue)) out[key] = rawValue;
    else if (typeof rawValue === "boolean") out[key] = rawValue;
  }
  return out;
}

export const CLIENT_FUNNEL_EVENTS = new Set(["landing_view", "paywall_viewed", "plan_selected", "add_to_cart"]);
