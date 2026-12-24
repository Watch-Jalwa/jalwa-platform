const MONTHLY = "premium-monthly-pkr";
const YEARLY = "premium-annual-pkr";

function firstString(value) {
  if (typeof value === "string") return value.trim();
  if (Array.isArray(value) && typeof value[0] === "string") return value[0].trim();
  return "";
}

function clip(value, max = 80) {
  return String(value ?? "").trim().slice(0, max);
}

const TTCLID_KEY = "jalwa_ttclid";
const TTCLID_TTL_MS = 30 * 24 * 60 * 60 * 1000;

function isPreviewClickId(ttclid) {
  const value = String(ttclid ?? "").trim();
  return Boolean(value) && (/preview/i.test(value) || /^E\.C\.P\.Preview/i.test(value) || /^E_C_P_Preview/i.test(value));
}

export function captureTtclid(searchParams) {
  const params = searchParams instanceof URLSearchParams
    ? searchParams
    : new URLSearchParams(
      typeof searchParams === "string"
        ? searchParams
        : Object.fromEntries(
          Object.entries(searchParams ?? {}).flatMap(([key, value]) => {
            const text = firstString(value);
            return text ? [[key, text]] : [];
          }),
        ),
    );
  const fromUrl = clip(params.get("ttclid") || firstString(searchParams?.ttclid), 256);
  if (fromUrl && !isPreviewClickId(fromUrl) && typeof window !== "undefined") {
    try {
      window.localStorage.setItem(TTCLID_KEY, JSON.stringify({ value: fromUrl, expiresAt: Date.now() + TTCLID_TTL_MS }));
    } catch {
      /* ignore */
    }
    return fromUrl;
  }
  if (fromUrl && !isPreviewClickId(fromUrl)) return fromUrl;
  try {
    if (typeof window === "undefined") return "";
    const stored = JSON.parse(window.localStorage.getItem(TTCLID_KEY) || "null");
    if (stored?.value && stored.expiresAt > Date.now() && !isPreviewClickId(stored.value)) {
      return clip(stored.value, 256);
    }
  } catch {
    /* ignore */
  }
  return "";
}

export function packageToPlanCode(packageValue, parameter = "") {
  const pkg = String(packageValue ?? "").trim().toLowerCase();
  const param = String(parameter ?? "").trim().toLowerCase();
  if (pkg === "2" || pkg === "yearly" || pkg === "annual") {
    return YEARLY;
  }
  if (pkg === "default" || pkg === "1" || pkg === "monthly" || pkg === "" || param === "monthly10k") {
    return MONTHLY;
  }
  return MONTHLY;
}

export function normalizeLandingCampaign(searchParams, defaults) {
  const params = searchParams instanceof URLSearchParams
    ? Object.fromEntries(searchParams.entries())
    : (searchParams ?? {});

  const utm = clip(firstString(params.utm) || defaults.utm);
  const packageValue = clip(firstString(params.package) || defaults.package);
  const parameter = clip(firstString(params.parameter) || defaults.parameter);
  const payment = clip(firstString(params.payment) || defaults.payment || "jazzcash").toLowerCase();
  const he = clip(firstString(params.he));
  const ref = clip(firstString(params.ref));
  const utmSource = clip(firstString(params.utm_source) || utm);
  const utmMedium = clip(firstString(params.utm_medium));
  const utmCampaign = clip(firstString(params.utm_campaign));
  const utmContent = clip(firstString(params.utm_content));
  const planCode = packageToPlanCode(packageValue, parameter);
  const ttclid = captureTtclid(searchParams);
  const query = new URLSearchParams({
    utm,
    package: packageValue,
    parameter,
    payment,
    ...(he ? { he } : {}),
    ...(ttclid ? { ttclid } : {}),
  });

  return {
    utm,
    package: packageValue,
    parameter,
    payment,
    he: he || undefined,
    ref: ref || undefined,
    utm_source: utmSource || undefined,
    utm_medium: utmMedium || undefined,
    utm_campaign: utmCampaign || undefined,
    utm_content: utmContent || undefined,
    ttclid: ttclid || undefined,
    planCode,
    landing: defaults.landing,
    landingPath: `${defaults.landingPath}?${query.toString()}`,
    queryString: query.toString(),
  };
}

export function normalizeDefaultLandingCampaign(searchParams) {
  return normalizeLandingCampaign(searchParams, {
    utm: "D",
    package: "default",
    parameter: "default",
    payment: "jazzcash",
    landing: "mainLanding",
    landingPath: "/mainLanding",
  });
}

export function normalizeLanding1Campaign(searchParams) {
  return normalizeLandingCampaign(searchParams, {
    utm: "T",
    package: "1",
    parameter: "monthly10k",
    payment: "jazzcash",
    landing: "landing1",
    landingPath: "/landing1",
  });
}

export function attributionForBilling(campaign) {
  const livePath = typeof window !== "undefined"
    ? `${window.location.pathname}${window.location.search}`
    : campaign.landingPath;
  const ttclid = campaign.ttclid || captureTtclid(typeof window !== "undefined" ? window.location.search : "");
  return {
    utm: campaign.utm,
    utm_source: campaign.utm_source ?? campaign.utm,
    utm_medium: campaign.utm_medium,
    utm_campaign: campaign.utm_campaign,
    utm_content: campaign.utm_content,
    package: campaign.package,
    parameter: campaign.parameter,
    payment: campaign.payment,
    ref: campaign.ref,
    landing: campaign.landing,
    landingPath: livePath || campaign.landingPath,
    he: campaign.he,
    ttclid: ttclid || undefined,
  };
}
