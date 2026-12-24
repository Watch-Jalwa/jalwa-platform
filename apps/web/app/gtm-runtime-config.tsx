import type { ReactElement } from "react";

import { JALWA_GTM_CONTAINER_ID, JALWA_GTM_CONTAINER_META } from "@/lib/gtm.mjs";

/**
 * Exposes the GTM container ID at request time so staging/production can
 * configure tracking via container `.env` without rebuilding the web image.
 */
export function GtmRuntimeConfig(): ReactElement | null {
  const containerId = (
    process.env.GTM_CONTAINER_ID ??
    process.env.NEXT_PUBLIC_GTM_CONTAINER_ID ??
    JALWA_GTM_CONTAINER_ID
  ).trim();
  if (!/^GTM-[A-Z0-9]+$/i.test(containerId)) return null;

  return <meta name={JALWA_GTM_CONTAINER_META} content={containerId.toUpperCase()} />;
}
