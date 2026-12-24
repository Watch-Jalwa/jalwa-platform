import { attributionForBilling } from "./landing-campaign.mjs";

/** Best-effort ops funnel POST. Never throws; does not block checkout. */
export async function postPremiumFunnelEvent(input) {
  try {
    const landingPath =
      input.landingPath ||
      (typeof window !== "undefined" ? `${window.location.pathname}${window.location.search}` : input.campaign?.landingPath);
    const attribution = attributionForBilling({
      ...input.campaign,
      landing: input.landing ?? input.campaign?.landing,
      landingPath,
    });
    await fetch("/api/v1/premium/analytics/events", {
      method: "POST",
      credentials: "same-origin",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        event: input.event,
        source: "landing",
        client: "web",
        planCode: input.planCode ?? input.campaign?.planCode,
        attribution,
        metadata: input.metadata ?? {},
      }),
      keepalive: true,
    });
  } catch {
    /* funnel analytics must never interrupt payment */
  }
}
