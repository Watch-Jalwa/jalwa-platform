import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const { sanitizePremiumAttribution, extractTtclidFromLandingPath } = await import("../lib/premium-attribution.mjs");
const { normalizeLanding1Campaign, attributionForBilling } = await import("../lib/landing-campaign.mjs");

test("Jalwa keeps paid ttclid on campaign attribution and drops preview ids", () => {
  const campaign = normalizeLanding1Campaign({
    utm: "T",
    package: "1",
    parameter: "monthly10k",
    payment: "jazzcash",
    ttclid: "E.C.P.paid_click",
  });
  assert.equal(campaign.ttclid, "E.C.P.paid_click");
  assert.match(campaign.landingPath, /ttclid=E\.C\.P\.paid_click/);
  const attribution = attributionForBilling(campaign);
  assert.equal(attribution.ttclid, "E.C.P.paid_click");
  assert.equal(
    sanitizePremiumAttribution({
      landingPath: "/landing1?utm=T&ttclid=E.C.P.Preview_test",
    }).ttclid,
    undefined,
  );
  assert.equal(extractTtclidFromLandingPath("/mainLanding?ttclid=E.C.P.from_path"), "E.C.P.from_path");
});

test("landing boot saves Skill Up-style funnel events", async () => {
  const boot = await readFile(new URL("../app/landing/landing-analytics-boot.tsx", import.meta.url), "utf8");
  const route = await readFile(new URL("../app/api/v1/premium/analytics/events/route.ts", import.meta.url), "utf8");
  const billing = await readFile(new URL("../lib/payments/jazzcash-landing-billing.mjs", import.meta.url), "utf8");
  assert.match(boot, /postPremiumFunnelEvent\(\{ event: "landing_view"/);
  assert.match(boot, /postPremiumFunnelEvent\(\{ event: "paywall_viewed"/);
  assert.match(route, /commercial_events/);
  assert.match(billing, /"ttclid"/);
  assert.match(billing, /set request_id = \$2/);
});
