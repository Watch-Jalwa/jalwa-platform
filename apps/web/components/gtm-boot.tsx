"use client";

import { type ReactElement, useEffect } from "react";

import { bootGtm, gtmNoscriptSrc } from "@/lib/gtm.mjs";

/**
 * Loads GTM on every page, including campaign landings.
 * Ga4Boot owns explicit page_view (`send_page_view: false` on the Measurement ID).
 */
export function GtmBoot(): ReactElement {
  useEffect(() => {
    bootGtm();
  }, []);

  const noscriptSrc = gtmNoscriptSrc();
  if (!noscriptSrc) return <></>;

  return (
    <noscript>
      <iframe
        src={noscriptSrc}
        height={0}
        width={0}
        style={{ display: "none", visibility: "hidden" }}
        title="Google Tag Manager"
      />
    </noscript>
  );
}
