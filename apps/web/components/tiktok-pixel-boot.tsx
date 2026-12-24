"use client";

import { useEffect } from "react";
import { ensureTikTokPixel } from "@/lib/tiktok-pixel.mjs";
import { captureTtclidFromLocation, queueTikTokServerEvent } from "@/lib/tiktok-events-client.mjs";

let pageviewServerSent = false;

/** Site-wide TikTok Pixel base load + PageView (needed for payment return on `/`). */
export function TikTokPixelBoot() {
  useEffect(() => {
    captureTtclidFromLocation();
    ensureTikTokPixel();
    if (!pageviewServerSent) {
      pageviewServerSent = true;
      queueTikTokServerEvent({ event: "Pageview" });
    }
  }, []);
  return null;
}
