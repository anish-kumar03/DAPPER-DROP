import http from "k6/http";
import { check, group, sleep } from "k6";
import { Rate, Trend } from "k6/metrics";

/**
 * Dapper Drop — Staging Load & Latency Baseline Script (Phase 11)
 *
 * Targets staging (NEVER production).
 * Example:
 *   BASE_URL=http://127.0.0.1:3100 K6_VUS=15 K6_DURATION=30s k6 run tests/load/k6-baseline.js
 */

const baseUrl = (__ENV.BASE_URL || "http://127.0.0.1:3100").replace(/\/+$/, "");
const testOfferId = __ENV.K6_TEST_OFFER_ID || "50000000-0000-4000-8000-000000000001";
const vusTarget = Number(__ENV.K6_VUS || 12);
const steadyDuration = __ENV.K6_DURATION || "20s";

const errorRate = new Rate("dd_http_error_rate");
const homeDuration = new Trend("dd_home_duration", true);
const categoryDuration = new Trend("dd_category_duration", true);
const searchApiDuration = new Trend("dd_search_api_duration", true);
const productDuration = new Trend("dd_product_duration", true);
const savedDuration = new Trend("dd_saved_duration", true);
const redirectDuration = new Trend("dd_affiliate_redirect_duration", true);

export const options = {
  stages: [
    { duration: "5s", target: Math.max(2, Math.floor(vusTarget / 2)) },
    { duration: steadyDuration, target: vusTarget },
    { duration: "5s", target: 0 },
  ],
  thresholds: {
    http_req_failed: ["rate<0.01"],
    dd_http_error_rate: ["rate<0.01"],
    http_req_duration: ["p(95)<500"],
    dd_home_duration: ["p(95)<400"],
    dd_category_duration: ["p(95)<450"],
    dd_search_api_duration: ["p(95)<350"],
    dd_product_duration: ["p(95)<450"],
    dd_saved_duration: ["p(95)<350"],
    dd_affiliate_redirect_duration: ["p(95)<350"],
  },
};

export default function runLoadJourney() {
  group("homepage", () => {
    const res = http.get(`${baseUrl}/`);
    homeDuration.add(res.timings.duration);
    const ok = check(res, {
      "homepage status 200": (r) => r.status === 200,
    });
    errorRate.add(!ok);
  });

  group("category", () => {
    const res = http.get(`${baseUrl}/men/clothing`);
    categoryDuration.add(res.timings.duration);
    const ok = check(res, {
      "category status 200": (r) => r.status === 200,
    });
    errorRate.add(!ok);
  });

  group("search_api", () => {
    const res = http.get(`${baseUrl}/api/catalog/search?q=oxford&limit=12`);
    searchApiDuration.add(res.timings.duration);
    const ok = check(res, {
      "search API status 200": (r) => r.status === 200,
    });
    errorRate.add(!ok);
  });

  group("product_detail", () => {
    const res = http.get(`${baseUrl}/product/brushed-oxford-button-down-sky-blue`);
    productDuration.add(res.timings.duration);
    const ok = check(res, {
      "product detail status 200": (r) => r.status === 200,
    });
    errorRate.add(!ok);
  });

  group("saved_deals", () => {
    const res = http.get(`${baseUrl}/saved`);
    savedDuration.add(res.timings.duration);
    const ok = check(res, {
      "saved page status 200": (r) => r.status === 200,
    });
    errorRate.add(!ok);
  });

  group("affiliate_redirect", () => {
    // 302/307 when live DB offer exists; 404/503 if unseeded fixture fallback is used
    const res = http.get(`${baseUrl}/go/${encodeURIComponent(testOfferId)}`, {
      redirects: 0,
    });
    redirectDuration.add(res.timings.duration);
    const ok = check(res, {
      "affiliate redirect responded without 500": (r) =>
        [302, 307, 404, 410, 503].includes(r.status),
    });
    errorRate.add(!ok);
  });

  sleep(0.5);
}
