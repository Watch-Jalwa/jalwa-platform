import {
  JALWA_TIKTOK_DEBUG_META,
  JALWA_TIKTOK_PIXEL_DEFAULT,
  JALWA_TIKTOK_PIXEL_META,
  JALWA_TIKTOK_TEST_EVENT_META,
} from "@/lib/tiktok-pixel.mjs";

/**
 * Runtime-configurable TikTok Pixel ID via meta tag.
 * Prefer TIKTOK_PIXEL_ID (server/runtime) so container deploys can change ID without rebuild.
 *
 * Optional Test Events / debug meta (Events Manager activation):
 * - `TIKTOK_TEST_EVENT_CODE` / `NEXT_PUBLIC_TIKTOK_TEST_EVENT_CODE` (TEST…)
 * - `TIKTOK_PIXEL_DEBUG` / `NEXT_PUBLIC_TIKTOK_PIXEL_DEBUG` (`1` / `true`)
 */
export function TikTokRuntimeConfig() {
  const pixelId =
    String(process.env.TIKTOK_PIXEL_ID ?? process.env.NEXT_PUBLIC_TIKTOK_PIXEL_ID ?? "").trim() ||
    JALWA_TIKTOK_PIXEL_DEFAULT;
  const testEventCode = String(
    process.env.TIKTOK_TEST_EVENT_CODE ?? process.env.NEXT_PUBLIC_TIKTOK_TEST_EVENT_CODE ?? "",
  )
    .trim()
    .toUpperCase();
  const debugRaw = String(
    process.env.TIKTOK_PIXEL_DEBUG ?? process.env.NEXT_PUBLIC_TIKTOK_PIXEL_DEBUG ?? "",
  )
    .trim()
    .toLowerCase();
  const debugEnabled = debugRaw === "1" || debugRaw === "true";
  return (
    <>
      <meta name={JALWA_TIKTOK_PIXEL_META} content={pixelId} />
      {/^TEST[A-Z0-9]{2,64}$/i.test(testEventCode) ? (
        <meta name={JALWA_TIKTOK_TEST_EVENT_META} content={testEventCode} />
      ) : null}
      {debugEnabled ? <meta name={JALWA_TIKTOK_DEBUG_META} content="1" /> : null}
    </>
  );
}
