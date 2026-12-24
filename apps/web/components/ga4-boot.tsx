"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { type ReactElement, Suspense, useEffect } from "react";

import { bootGa4, trackGa4PageView } from "@/lib/ga4.mjs";

function campaignParamsFromSearch(search: string): Record<string, string> | undefined {
  const params = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  const utm = params.get("utm")?.trim() || params.get("utm_source")?.trim() || "";
  const packageId = params.get("package")?.trim() || "";
  const parameter = params.get("parameter")?.trim() || "";
  const payment = params.get("payment")?.trim() || "";
  if (!utm && !packageId && !parameter && !payment) return undefined;

  const traffic = utm.toUpperCase();
  const source = traffic === "T" || traffic === "TIKTOK" ? "tiktok" : traffic === "M" || traffic === "META" ? "meta" : "direct";
  return {
    utm_code: utm || "D",
    traffic_source: source,
    utm_source: source,
    utm_medium: source === "direct" ? "none" : "paid_social",
    ...(packageId ? { package_id: packageId, campaign_package: packageId } : {}),
    ...(parameter ? { banner_parameter: parameter, utm_campaign: parameter, campaign_name: parameter } : {}),
    ...(payment ? { payment } : {}),
  };
}

/**
 * Owns GA4 page_view for every route (first load + App Router navigations).
 */
let lastPageViewKey = "";

function Ga4BootInner(): null {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  useEffect(() => {
    bootGa4();
    const query = searchParams?.toString() ?? "";
    const pageViewKey = `${pathname || "/"}?${query}`;
    if (lastPageViewKey === pageViewKey) return;
    lastPageViewKey = pageViewKey;
    const pageLocation =
      typeof window !== "undefined"
        ? window.location.href
        : query
          ? `${pathname}?${query}`
          : pathname;
    const params = campaignParamsFromSearch(query ? `?${query}` : "");
    const landingMatch = /^\/(landing\d*)$/.exec(pathname || "");
    trackGa4PageView({
      pagePath: pathname || "/",
      pageLocation,
      ...(params || landingMatch
        ? {
            params: {
              ...(params ?? {}),
              ...(landingMatch ? { landing: landingMatch[1], campaign_landing: landingMatch[1] } : {}),
            },
          }
        : {}),
    });
  }, [pathname, searchParams]);

  return null;
}

export function Ga4Boot(): ReactElement {
  return (
    <Suspense fallback={null}>
      <Ga4BootInner />
    </Suspense>
  );
}
