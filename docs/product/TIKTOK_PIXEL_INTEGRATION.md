# Jalwa — TikTok Pixel integration

**Marketing only.** Pixel totals are not the official source of truth for paid subscriptions, revenue, or entitlement. Prefer JazzCash PayViaToken / Status Inquiry / IPN + database attribution.

## Client campaign

| Item | Value |
| --- | --- |
| Landing URL | `https://watch-jalwa.com/landing1?utm=T&package=1&parameter=monthly10k&payment=jazzcash` |
| Path | `/landing1` |
| TikTok Pixel ID | `DBU5R83C77UCDH70PUCG` |
| Traffic marker | `utm=T` |
| Approved events | `PageView`, `ViewContent`, `InitiateCheckout`, `AddPaymentInfo`, `Subscribe` only |

## Env

```dotenv
TIKTOK_PIXEL_ID=DBU5R83C77UCDH70PUCG
NEXT_PUBLIC_TIKTOK_PIXEL_ID=DBU5R83C77UCDH70PUCG
# Server-only Events API token. Never commit the real value.
TIKTOK_EVENTS_API_ACCESS_TOKEN=
```

Resolution: runtime meta (`jalwa-tiktok-pixel-id`) ← `TIKTOK_PIXEL_ID` ← `NEXT_PUBLIC_TIKTOK_PIXEL_ID` ← product default `DBU5R83C77UCDH70PUCG`.

Browser Pixel uses TikTok’s official Array stub (`ttq.push`) so `events.js` can drain queued `page` / `track` calls, including `Subscribe` after JazzCash return.

## Event map (client-approved only)

| Moment | TikTok event | Where |
| --- | --- | --- |
| Any page (site-wide boot) | `PageView` via `ttq.page()` | `TikTokPixelBoot` |
| Landing open | `ViewContent` | `LandingAnalyticsBoot` → `trackLandingView` |
| JazzCash number + Subscribe Now | `InitiateCheckout` + `AddPaymentInfo` | `LandingSubscribe` → `trackLandingCheckoutIntent` |
| JazzCash payment success (`?premium=enabled&order=…`) | `Subscribe` (deduped by `order`) | `PostJazzcashAuthPrompt` → `trackLandingPaymentSuccess` |
| Payment failed / pending | _(none)_ | — |

**Do not fire** `AddToCart` or `CompletePayment` unless newly requested.

`order` on the return URL is `subscriptionId` or JazzCash `requestId` from `/callback` — used only as TikTok `event_id` for dedupe.

## Code map

| Concern | Path |
| --- | --- |
| Loader / track / dedupe | `apps/web/lib/tiktok-pixel.mjs` |
| Funnel helpers | `apps/web/lib/landing-analytics.mjs` |
| Events API client | `apps/web/lib/tiktok-events-client.mjs` |
| Events API server | `apps/web/lib/tiktok-events-api.mjs` |
| Events API bridge | `apps/web/app/api/campaign/tiktok-event/route.ts` |
| Runtime meta | `apps/web/app/tiktok-runtime-config.tsx` |
| Site-wide boot | `apps/web/components/tiktok-pixel-boot.tsx` |
| CSP (Next) | `apps/web/next.config.ts` |
| CSP (Caddy) | `infrastructure/production/Caddyfile` |
| Agent playbook | `TIKTOK_PIXEL_AGENT_GUIDE.md` |

## Verification

1. Open the campaign landing URL above.
2. Confirm `<meta name="jalwa-tiktok-pixel-id" content="DBU5R83C77UCDH70PUCG">`.
3. Network: `analytics.tiktok.com` not CSP-blocked.
4. Pixel Helper: PageView + ViewContent on load; **only** InitiateCheckout + AddPaymentInfo on CTA (no AddToCart).
5. Staging success with `order` id → one Subscribe (no CompletePayment); reload same order → no second Subscribe.

## Events Manager activation

`Subscribe` stays Inactive until TikTok receives one `Subscribe` beacon for Pixel `DBU5R83C77UCDH70PUCG`.

Priming URL (replace `TEST…` with the live Test Events code). This does not replace a real paid Subscribe:

```text
https://watch-jalwa.com/landing1?utm=T&package=1&parameter=monthly10k&payment=jazzcash&tt_debug=1&tt_test_event_code=TEST…&tt_activate_subscribe=1
```

Staging:

```text
https://jalwa-platform.codistan.org/landing1?utm=T&package=1&parameter=monthly10k&payment=jazzcash&tt_debug=1&tt_test_event_code=TEST…&tt_activate_subscribe=1
```

Requires `tt_activate_subscribe=1` plus `tt_debug=1` and/or a valid `TEST…` code. The landing then fires one `Subscribe` with `event_id` `activate-subscribe-…`.

### Events API dual-send

Browser Pixel + Events API 2.0 for the same five events, with a shared `event_id`. Funnel events generate a UUID; `Subscribe` uses the JazzCash order id. `ttclid` is stored 30 days. Dual-send is skipped when `TIKTOK_EVENTS_API_ACCESS_TOKEN` is unset; the browser Pixel still fires.
