"use client";

import { useEffect } from "react";
import { trackLandingView } from "@/lib/landing-analytics.mjs";
import { attributionForBilling } from "@/lib/landing-campaign.mjs";
import { postPremiumFunnelEvent } from "@/lib/premium-funnel.mjs";
import { stampUtmAttribution } from "@/lib/utm-attribution.mjs";

type Props = {
  landing: string;
  landingPath: string;
  planCode: string;
  utm: string;
  packageCode: string;
  parameter: string;
  payment: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  utmContent?: string;
  refCode?: string;
  he?: string;
  ttclid?: string;
};

export function LandingAnalyticsBoot(props: Props) {
  useEffect(() => {
    const campaign = {
      utm: props.utm,
      utm_source: props.utmSource ?? props.utm,
      utm_medium: props.utmMedium,
      utm_campaign: props.utmCampaign,
      utm_content: props.utmContent,
      package: props.packageCode,
      parameter: props.parameter,
      payment: props.payment,
      ref: props.refCode,
      landing: props.landing,
      landingPath: props.landingPath,
      he: props.he,
      ttclid: props.ttclid,
      planCode: props.planCode,
    };
    stampUtmAttribution(attributionForBilling(campaign));

    void postPremiumFunnelEvent({ event: "landing_view", campaign, landing: props.landing, planCode: props.planCode });
    void postPremiumFunnelEvent({ event: "paywall_viewed", campaign, landing: props.landing, planCode: props.planCode });

    trackLandingView({
      landing: props.landing,
      landingPath: props.landingPath,
      planCode: props.planCode,
      utm: props.utm,
      packageCode: props.packageCode,
      parameter: props.parameter,
      payment: props.payment,
    });
  }, [
    props.landing,
    props.landingPath,
    props.planCode,
    props.utm,
    props.packageCode,
    props.parameter,
    props.payment,
    props.utmSource,
    props.utmMedium,
    props.utmCampaign,
    props.utmContent,
    props.refCode,
    props.he,
    props.ttclid,
  ]);

  return null;
}
