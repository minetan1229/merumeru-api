import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  Mercapi,
  MercapiHttpError,
  IncorrectRequestError,
  createProxyFetch,
  Status,
} from "../src/index.js";

/**
 * Helper to build a minimal mock Response.
 * @param {number} status
 * @param {unknown} body
 * @param {Record<string, string>} [headers]
 */
function mockResponse(status, body, headers = {}) {
  const textBody = typeof body === "string" ? body : JSON.stringify(body);
  return /** @type {Response} */ ({
    ok: status >= 200 && status < 300,
    status,
    headers: new Headers(headers),
    async json() {
      return JSON.parse(textBody);
    },
    async text() {
      return textBody;
    },
  });
}

describe("Mercapi client", () => {
  it("sends DPoP and X-Platform headers on search() and parses SearchResults", async () => {
    /** @type {{ url: string, init: RequestInit }[]} */
    const calls = [];
    const client = new Mercapi({
      retry: false,
      fetch: async (url, init) => {
        calls.push({ url, init: init ?? {} });
        return mockResponse(200, {
          meta: { nextPageToken: "v1:next", previousPageToken: "", numFound: "1" },
          items: [{ id: "m111", name: "Test Item", price: "1200", status: "ITEM_STATUS_ON_SALE" }],
        });
      },
    });

    const results = await client.search("switch", { status: [Status.STATUS_ON_SALE] });
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, "https://api.mercari.jp/v2/entities:search");
    const headers = /** @type {Record<string, string>} */ (calls[0].init.headers);
    assert.equal(headers["X-Platform"], "web");
    assert.equal(headers.DPoP.split(".").length, 3);
    assert.equal(results.items.length, 1);
    assert.equal(results.items[0].price, 1200);
    assert.equal(results.meta.nextPageToken, "v1:next");
  });

  it("returns null for deleted/not-found items (404 and 403) without retrying", async () => {
    let count = 0;
    const client = new Mercapi({
      retry: { maxRetries: 2, baseDelayMs: 1, maxDelayMs: 5 },
      fetch: async () => {
        count += 1;
        return mockResponse(403, { message: "deleted" });
      },
    });

    const item = await client.item("m_deleted");
    assert.equal(item, null);
    assert.equal(count, 1, "403 must never be retried");
  });

  it("throws MercapiHttpError on 403 for search() without retrying (block avoidance)", async () => {
    let count = 0;
    const client = new Mercapi({
      retry: { maxRetries: 2, baseDelayMs: 1, maxDelayMs: 5 },
      fetch: async () => {
        count += 1;
        return mockResponse(403, "blocked");
      },
    });

    await assert.rejects(
      () => client.search("test"),
      (err) => err instanceof MercapiHttpError && err.status === 403,
    );
    assert.equal(count, 1);
  });

  it("retries conservatively on 429 and 503 then succeeds", async () => {
    let count = 0;
    const client = new Mercapi({
      retry: { maxRetries: 2, baseDelayMs: 1, maxDelayMs: 5 },
      fetch: async () => {
        count += 1;
        if (count === 1) return mockResponse(429, "rate limited", { "retry-after": "0" });
        if (count === 2) return mockResponse(503, "unavailable");
        return mockResponse(200, { data: { id: "m222", name: "Recovered", price: 500 } });
      },
    });

    const item = await client.item("m222");
    assert.equal(count, 3);
    assert.equal(item?.id, "m222");
    assert.equal(item?.name, "Recovered");
  });

  it("fetches profile(), items(), and product() with exact query parameters", async () => {
    /** @type {string[]} */
    const urls = [];
    const client = new Mercapi({
      retry: false,
      fetch: async (url) => {
        urls.push(url);
        if (url.includes("/users/get_profile")) {
          return mockResponse(200, { data: { id: "u1", name: "Seller A" } });
        }
        if (url.includes("/items/get_items")) {
          return mockResponse(200, { data: [{ id: "m1", name: "Item 1", price: 300 }], meta: {} });
        }
        if (url.includes("/shops/products/")) {
          return mockResponse(200, { name: "products/p1", displayName: "Shop Item", price: "980" });
        }
        return mockResponse(404, {});
      },
    });

    const profile = await client.profile("u1");
    const items = await client.items("u1");
    const product = await client.product("p1");

    assert.equal(profile?.name, "Seller A");
    assert.equal(items?.items.length, 1);
    assert.equal(product?.displayName, "Shop Item");
    assert.ok(urls[0].includes("user_id=u1"));
    assert.ok(urls[1].includes("seller_id=u1"));
    assert.ok(urls[2].includes("/v1/marketplaces/shops/products/p1?view=FULL&imageType=JPEG"));
  });

  it("validates required arguments", async () => {
    const client = new Mercapi({ retry: false, fetch: async () => mockResponse(200, {}) });
    await assert.rejects(() => client.item(""), IncorrectRequestError);
    await assert.rejects(() => client.profile(""), IncorrectRequestError);
    await assert.rejects(() => client.items(""), IncorrectRequestError);
    await assert.rejects(() => client.product(""), IncorrectRequestError);
  });
});

describe("createProxyFetch helper", () => {
  it("injects dispatcher from agentFactory into baseFetch", async () => {
    const fakeDispatcher = { proxy: true };
    let capturedDispatcher;
    const proxyFetch = await createProxyFetch("http://127.0.0.1:8080", {
      agentFactory: async () => fakeDispatcher,
      baseFetch: async (_url, init) => {
        capturedDispatcher = init?.dispatcher;
        return mockResponse(200, { ok: true });
      },
    });

    const res = await proxyFetch("https://api.mercari.jp/items/get");
    assert.equal(res.status, 200);
    assert.equal(capturedDispatcher, fakeDispatcher);
  });

  it("throws IncorrectRequestError for empty proxyUrl", async () => {
    await assert.rejects(() => createProxyFetch(""), IncorrectRequestError);
  });
});
