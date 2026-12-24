import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const {
  JALWA_GA_MEASUREMENT_ID,
  JALWA_GA_MEASUREMENT_META,
  bootGa4,
  isGa4Configured,
  logGa4Event,
  resolveGaMeasurementId,
  trackGa4PageView,
} = await import("../lib/ga4.mjs");

const {
  JALWA_GTM_CONTAINER_ID,
  JALWA_GTM_CONTAINER_META,
  JALWA_GTM_SCRIPT_ID,
  bootGtm,
  gtmNoscriptSrc,
  isGtmConfigured,
  pushGtmDataLayer,
  resolveGtmContainerId,
} = await import("../lib/gtm.mjs");

const {
  trackLandingCheckoutIntent,
  trackLandingPaymentSuccess,
  trackLandingView,
} = await import("../lib/landing-analytics.mjs");

function installMockDom(options = {}) {
  const appended = [];
  const dataLayer = [];
  const store = new Map();
  const scripts = [];
  const document = {
    title: "Jalwa",
    cookie: "",
    head: {
      appendChild(node) {
        appended.push(node);
        scripts.push(node);
        return node;
      },
    },
    createElement() {
      return {
        id: "",
        async: false,
        src: "",
        dataset: {},
        parentNode: null,
      };
    },
    getElementById(id) {
      return appended.find((node) => node.id === id) ?? scripts.find((node) => node.id === id) ?? null;
    },
    querySelector(sel) {
      if (String(sel).includes(JALWA_GTM_CONTAINER_META) && options.gtmMeta) {
        return { getAttribute: () => options.gtmMeta };
      }
      if (String(sel).includes(JALWA_GA_MEASUREMENT_META) && options.gaMeta) {
        return { getAttribute: () => options.gaMeta };
      }
      if (String(sel).includes("gtag/js") && options.existingGtagSrc) {
        return { src: options.existingGtagSrc };
      }
      return null;
    },
    getElementsByTagName(tag) {
      if (tag === "script") {
        const first = scripts[0] ?? {
          parentNode: {
            insertBefore(node) {
              appended.push(node);
              scripts.unshift(node);
              return node;
            },
          },
        };
        return { 0: first, length: scripts.length || 1 };
      }
      return { length: 0 };
    },
  };

  globalThis.document = document;
  globalThis.window = {
    document,
    dataLayer,
    location: {
      href: "https://watch-jalwa.com/landing1?utm=T&package=1&parameter=monthly10k&payment=jazzcash",
      pathname: "/landing1",
      search: "?utm=T&package=1&parameter=monthly10k&payment=jazzcash",
    },
  };
  globalThis.sessionStorage = {
    getItem(key) {
      return store.has(key) ? store.get(key) : null;
    },
    setItem(key, value) {
      store.set(key, String(value));
    },
    removeItem(key) {
      store.delete(key);
    },
  };
  globalThis.localStorage = globalThis.sessionStorage;
  return { appended, dataLayer, store };
}

function clearDom() {
  delete globalThis.window;
  delete globalThis.document;
  delete globalThis.sessionStorage;
  delete globalThis.localStorage;
}

test("Jalwa GTM and GA4 default to the client container and stream IDs", () => {
  installMockDom();
  assert.equal(JALWA_GTM_CONTAINER_ID, "GTM-MXLDF679");
  assert.equal(JALWA_GA_MEASUREMENT_ID, "G-DD2RBFYCV3");
  assert.equal(resolveGtmContainerId(), "GTM-MXLDF679");
  assert.equal(resolveGaMeasurementId(), "G-DD2RBFYCV3");
  assert.equal(isGtmConfigured(), true);
  assert.equal(isGa4Configured(), true);
  clearDom();
});

test("bootGtm injects the official container snippet once", () => {
  const { appended, dataLayer } = installMockDom();
  assert.equal(bootGtm(), true);
  assert.equal(bootGtm(), true);
  assert.equal(appended.filter((node) => node.id === JALWA_GTM_SCRIPT_ID).length, 1);
  assert.match(appended[0]?.src ?? "", /gtm\.js\?id=GTM-MXLDF679/);
  assert.equal(dataLayer.some((entry) => entry?.event === "gtm.js"), true);
  assert.match(gtmNoscriptSrc(), /ns\.html\?id=GTM-MXLDF679/);
  clearDom();
});

test("runtime meta overrides the default GTM container", () => {
  const { appended } = installMockDom({ gtmMeta: "GTM-TEST1234" });
  assert.equal(bootGtm(), true);
  assert.match(appended[0]?.src ?? "", /gtm\.js\?id=GTM-TEST1234/);
  clearDom();
});

test("GA4 queues gtag commands as Arguments objects", () => {
  const { appended, dataLayer } = installMockDom({ gaMeta: "G-DD2RBFYCV3" });
  assert.equal(bootGa4(), true);
  assert.equal(appended[0]?.id, "jalwa-ga4-gtag");
  assert.match(appended[0]?.src ?? "", /gtag\/js\?id=G-DD2RBFYCV3/);
  const config = dataLayer.find((entry) => entry && entry[0] === "config");
  assert.equal(config?.[1], "G-DD2RBFYCV3");
  assert.equal(Array.isArray(config), false);
  assert.equal(typeof config?.length, "number");
  assert.deepEqual(config?.[2], { send_page_view: false });
  clearDom();
});

test("GA4 reuses GTM gtag/js for the same Measurement ID", () => {
  const { appended } = installMockDom({
    gaMeta: "G-DD2RBFYCV3",
    existingGtagSrc: "https://www.googletagmanager.com/gtag/js?id=G-DD2RBFYCV3&cx=c&gtm=4e6c21",
  });
  assert.equal(bootGa4(), true);
  assert.equal(appended.length, 0);
  clearDom();
});

test("page_view and custom events reach dataLayer", () => {
  const { dataLayer } = installMockDom({ gaMeta: "G-DD2RBFYCV3" });
  trackGa4PageView({ pagePath: "/landing1" });
  logGa4Event("landing_view", { landing: "landing1", utm_code: "T" });
  pushGtmDataLayer("landing_page_view", { landing: "landing1" });
  assert.equal(
    dataLayer.some((entry) => entry && entry[0] === "event" && entry[1] === "page_view"),
    true,
  );
  assert.equal(
    dataLayer.some((entry) => entry && entry[0] === "event" && entry[1] === "landing_view"),
    true,
  );
  assert.equal(
    dataLayer.some((entry) => entry?.event === "landing_page_view"),
    true,
  );
  clearDom();
});

test("landing funnel fires GA4 + GTM events used by the Jalwa stream", () => {
  const { dataLayer } = installMockDom({ gaMeta: "G-DD2RBFYCV3" });
  trackLandingView({
    landing: "landing1",
    landingPath: "/landing1",
    planCode: "premium-monthly-pkr",
    utm: "T",
    packageCode: "1",
    parameter: "monthly10k",
    payment: "jazzcash",
  });
  trackLandingCheckoutIntent({
    landing: "landing1",
    planCode: "premium-monthly-pkr",
    utm: "T",
    packageCode: "1",
    parameter: "monthly10k",
    payment: "jazzcash",
  });
  trackLandingPaymentSuccess({
    orderId: "sub-abc",
    planCode: "premium-monthly-pkr",
    landing: "landing1",
    utm: "T",
    parameter: "monthly10k",
  });
  trackLandingPaymentSuccess({
    orderId: "sub-abc",
    planCode: "premium-monthly-pkr",
  });

  const gaEvents = dataLayer
    .filter((entry) => entry && entry[0] === "event")
    .map((entry) => entry[1]);
  const gtmEvents = dataLayer.filter((entry) => entry?.event).map((entry) => entry.event);
  for (const name of ["landing_view", "landing_page_view", "view_item", "add_to_cart", "begin_checkout", "subscribe"]) {
    assert.equal(gaEvents.includes(name), true, `missing GA4 ${name}`);
    assert.equal(gtmEvents.includes(name), true, `missing GTM ${name}`);
  }
  assert.equal(gaEvents.filter((name) => name === "subscribe").length, 1);
  trackLandingView({
    landing: "landing1",
    landingPath: "/landing1",
    planCode: "premium-monthly-pkr",
    utm: "T",
    packageCode: "1",
    parameter: "monthly10k",
    payment: "jazzcash",
  });
  const gaEventsAfterReload = dataLayer
    .filter((entry) => entry && entry[0] === "event")
    .map((entry) => entry[1]);
  assert.equal(gaEventsAfterReload.filter((name) => name === "landing_view").length, 1);
  clearDom();
});

test("GTM/GA4 boot never throws without a document", () => {
  clearDom();
  assert.equal(bootGtm(), false);
  assert.equal(bootGa4(), false);
  assert.doesNotThrow(() => logGa4Event("landing_view"));
  assert.doesNotThrow(() => trackGa4PageView());
  assert.doesNotThrow(() => pushGtmDataLayer("landing_view"));
});

test("wiring + CSP + product record cover Jalwa GTM and GA4 IDs", async () => {
  const read = (rel) => readFile(new URL(`../../../${rel}`, import.meta.url), "utf8");
  const [nextConfig, caddy, layout, envExample, productMd] = await Promise.all([
    read("apps/web/next.config.ts"),
    read("infrastructure/production/Caddyfile"),
    read("apps/web/app/layout.tsx"),
    read(".env.example"),
    read("docs/product/GTM_GA4_INTEGRATION.md"),
  ]);

  assert.match(nextConfig, /googletagmanager\.com/);
  assert.match(caddy, /googletagmanager\.com/);
  assert.match(caddy, /google-analytics\.com/);
  assert.match(layout, /GtmRuntimeConfig/);
  assert.match(layout, /GaRuntimeConfig/);
  assert.match(layout, /GtmBoot/);
  assert.match(layout, /Ga4Boot/);
  assert.match(envExample, /GTM_CONTAINER_ID=GTM-MXLDF679/);
  assert.match(envExample, /GA_MEASUREMENT_ID=G-DD2RBFYCV3/);
  assert.match(productMd, /GTM-MXLDF679/);
  assert.match(productMd, /G-DD2RBFYCV3/);
  assert.match(productMd, /16612831111/);
});
