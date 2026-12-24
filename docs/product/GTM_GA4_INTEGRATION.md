# Jalwa — GTM and GA4 integration

**Marketing only.** GTM / GA4 totals are not the official source of truth for paid subscriptions, revenue, or entitlement. Prefer JazzCash PayViaToken / Status Inquiry / IPN + database attribution.

## Client property

| Item | Value |
| --- | --- |
| Stream name | Jalwa |
| Stream ID | `16612831111` |
| GA4 Measurement ID | `G-DD2RBFYCV3` |
| GTM Container ID | `GTM-MXLDF679` |
| Landing URL | `https://watch-jalwa.com/landing1?utm=T&package=1&parameter=monthly10k&payment=jazzcash` |

## Env

```dotenv
GA_MEASUREMENT_ID=G-DD2RBFYCV3
NEXT_PUBLIC_GA_MEASUREMENT_ID=G-DD2RBFYCV3
GTM_CONTAINER_ID=GTM-MXLDF679
NEXT_PUBLIC_GTM_CONTAINER_ID=GTM-MXLDF679
```

Resolution:

- GTM: runtime meta (`jalwa-gtm-container-id`) ← `GTM_CONTAINER_ID` ← `NEXT_PUBLIC_GTM_CONTAINER_ID` ← product default `GTM-MXLDF679`
- GA4: runtime meta (`jalwa-ga-measurement-id`) ← `GA_MEASUREMENT_ID` ← `NEXT_PUBLIC_GA_MEASUREMENT_ID` ← product default `G-DD2RBFYCV3`

`gtag('config', id, { send_page_view: false })`. Never throw.

## Event map

| Moment | GA4 / GTM event | Where |
| --- | --- | --- |
| Any page | `page_view` | `Ga4Boot` |
| Landing open | `landing_view`, `landing_page_view`, `view_item` | `LandingAnalyticsBoot` → `trackLandingView` |
| Subscribe Now | `add_to_cart`, `begin_checkout` | `LandingSubscribe` → `trackLandingCheckoutIntent` |
| Payment success | `payment_result` + `subscribe` (monthly) or `purchase` (yearly), once per order id | `trackLandingPaymentSuccess` |

Each funnel event is sent twice: `gtag('event', …)` for the GA4 Google tag inside GTM, and `dataLayer.push({ event })` for GTM Preview / custom-event triggers.

## Code map

| Concern | Path |
| --- | --- |
| GTM loader | `apps/web/lib/gtm.mjs` |
| GA4 loader | `apps/web/lib/ga4.mjs` |
| Funnel helpers | `apps/web/lib/landing-analytics.mjs` |
| Runtime meta | `apps/web/app/gtm-runtime-config.tsx`, `apps/web/app/ga-runtime-config.tsx` |
| Site-wide boot | `apps/web/components/gtm-boot.tsx`, `apps/web/components/ga4-boot.tsx` |
| CSP (Next) | `apps/web/next.config.ts` |
| CSP (Caddy) | `infrastructure/production/Caddyfile` |

## Verification

1. Open the campaign landing URL above.
2. Confirm `<meta name="jalwa-gtm-container-id" content="GTM-MXLDF679">` and `<meta name="jalwa-ga-measurement-id" content="G-DD2RBFYCV3">`.
3. Network: `googletagmanager.com/gtm.js?id=GTM-MXLDF679` is not CSP-blocked.
4. GA4 Realtime / Tag Assistant: `page_view`, `landing_view`, `view_item` on load; `add_to_cart` + `begin_checkout` on Subscribe Now; one `subscribe` after a successful return.
