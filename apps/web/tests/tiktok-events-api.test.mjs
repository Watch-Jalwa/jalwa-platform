import assert from "node:assert/strict";
import test from "node:test";

const {
  buildTikTokEventsApiPayload,
  normalizePhoneE164,
  normalizeTikTokEventsApiEventName,
} = await import("../lib/tiktok-events-api.mjs");

test("normalizes PageView aliases to Pageview", () => {
  assert.equal(normalizeTikTokEventsApiEventName("PageView"), "Pageview");
  assert.equal(normalizeTikTokEventsApiEventName("Pageview"), "Pageview");
  assert.equal(normalizeTikTokEventsApiEventName("Subscribe"), "Subscribe");
  assert.equal(normalizeTikTokEventsApiEventName("CompletePayment"), null);
});

test("normalizes Pakistan MSISDN to E.164", () => {
  assert.equal(normalizePhoneE164("03123456789"), "+923123456789");
  assert.equal(normalizePhoneE164("+923123456789"), "+923123456789");
});

test("builds Events API payload with shared event_id and hashed email", () => {
  const payload = buildTikTokEventsApiPayload(
    {
      event: "Subscribe",
      eventId: "order-42",
      eventTime: 1_700_000_000,
      pageUrl: "https://watch-jalwa.com/?premium=enabled",
      user: {
        ttclid: "tt.click.1",
        ttp: "ttp-cookie",
        ip: "1.2.3.4",
        userAgent: "node-test",
        email: "User@Example.com",
      },
      properties: {
        value: 990,
        currency: "pkr",
        contentId: "premium-monthly-pkr",
        contentName: "Jalwa Premium Monthly",
        orderId: "order-42",
      },
    },
    { pixelId: "DBU5R83C77UCDH70PUCG" },
  );

  assert.equal(payload.event_source, "web");
  assert.equal(payload.event_source_id, "DBU5R83C77UCDH70PUCG");
  assert.equal(payload.data[0].event, "Subscribe");
  assert.equal(payload.data[0].event_id, "order-42");
  assert.equal(payload.data[0].user.ttclid, "tt.click.1");
  assert.equal(payload.data[0].properties.currency, "PKR");
  assert.equal(payload.data[0].properties.order_id, "order-42");
  assert.notEqual(payload.data[0].user.email, "User@Example.com");
  assert.equal(payload.data[0].user.email.length, 64);
});
