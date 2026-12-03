import { randomUUID } from "node:crypto";
import { generateDpop, generateKeyPair } from "./util/jwt.js";
import {
  IncorrectRequestError,
  MercapiHttpError,
  ParseAPIResponseError,
} from "./util/errors.js";
import { SearchRequestData } from "./requests/search.js";
import { Item, Items, Product, Profile, SearchResults } from "./models/index.js";

const DEFAULT_USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.3";

const API_BASE = "https://api.mercari.jp";

/**
 * @typedef {object} RetryOptions
 * @property {number} [maxRetries=2] Maximum retries for transient errors (network, 429, 5xx).
 * @property {number} [baseDelayMs=500] Initial backoff delay in milliseconds.
 * @property {number} [maxDelayMs=5000] Maximum backoff delay in milliseconds.
 */

/**
 * @typedef {object} MercapiOptions
 * @property {string} [userAgent] Custom User-Agent header.
 * @property {(url: string, init?: RequestInit) => Promise<Response>} [fetch]
 *   Custom fetch implementation (e.g. from `createProxyFetch()` or a test mock).
 * @property {RetryOptions | false} [retry]
 *   Conservative retry config (429 / 5xx / network errors only; never retries 403/404). Set `false` to disable.
 */

/**
 * @typedef {import("./requests/search.js").SearchConditions} SearchConditions
 */

/**
 * Wait for `ms` milliseconds.
 * @param {number} ms
 * @returns {Promise<void>}
 */
function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Parse Retry-After header (seconds) if present.
 * @param {Response} res
 * @param {number} maxDelayMs
 * @returns {number | null}
 */
function parseRetryAfterMs(res, maxDelayMs) {
  const header = res.headers?.get?.("retry-after");
  if (!header) {
    return null;
  }
  const seconds = Number(header);
  if (Number.isFinite(seconds) && seconds >= 0) {
    return Math.min(seconds * 1000, maxDelayMs);
  }
  return null;
}

/**
 * Lightweight, zero-dependency JavaScript client for mercari.jp API.
 * Reuse a single instance per runtime to avoid redundant P-256 key generation.
 */
export class Mercapi {
  /**
   * @param {MercapiOptions} [options]
   */
  constructor(options = {}) {
    this._userAgent = options.userAgent || DEFAULT_USER_AGENT;
    this._fetch = options.fetch ?? globalThis.fetch;
    this._uuid = randomUUID();
    /** @type {Promise<import("./util/jwt.js").DpopKeyPair> | null} */
    this._keyPairPromise = null;

    if (options.retry === false) {
      this._retry = { maxRetries: 0, baseDelayMs: 0, maxDelayMs: 0 };
    } else {
      const r = options.retry ?? {};
      this._retry = {
        maxRetries: r.maxRetries ?? 2,
        baseDelayMs: r.baseDelayMs ?? 500,
        maxDelayMs: r.maxDelayMs ?? 5000,
      };
    }
  }

  /**
   * Lazily generate and cache the NIST P-256 ECDSA key pair for DPoP signing.
   * @returns {Promise<import("./util/jwt.js").DpopKeyPair>}
   */
  async _getKeyPair() {
    if (!this._keyPairPromise) {
      this._keyPairPromise = generateKeyPair();
    }
    return this._keyPairPromise;
  }

  /**
   * Build URL with query params, sign with DPoP, and execute with conservative retry.
   * Never retries 403 or 404 to avoid triggering WAF blocks.
   *
   * @param {"GET" | "POST"} method
   * @param {string} path
   * @param {{ params?: Record<string, string | number | boolean>, json?: Record<string, unknown>, nullOnStatuses?: number[] }} [opts]
   * @returns {Promise<any | null>}
   */
  async _request(method, path, opts = {}) {
    const urlObj = new URL(path, API_BASE);
    if (opts.params) {
      for (const [key, value] of Object.entries(opts.params)) {
        if (value !== undefined && value !== null) {
          urlObj.searchParams.set(key, String(value));
        }
      }
    }
    const fullUrl = urlObj.toString();
    const keyPair = await this._getKeyPair();
    const nullOnStatuses = opts.nullOnStatuses ?? [];

    let attempt = 0;
    while (true) {
      const dpop = await generateDpop(fullUrl, method, keyPair, {
        uuid: this._uuid,
      });

      /** @type {Record<string, string>} */
      const headers = {
        "User-Agent": this._userAgent,
        "X-Platform": "web",
        DPoP: dpop,
      };

      /** @type {RequestInit} */
      const init = { method, headers };
      if (opts.json !== undefined) {
        headers["Content-Type"] = "application/json";
        init.body = JSON.stringify(opts.json);
      }

      /** @type {Response} */
      let response;
      try {
        response = await this._fetch(fullUrl, init);
      } catch (networkError) {
        if (attempt < this._retry.maxRetries) {
          const delay = Math.min(
            this._retry.baseDelayMs * 2 ** attempt,
            this._retry.maxDelayMs,
          );
          attempt += 1;
          if (delay > 0) {
            await sleep(delay);
          }
          continue;
        }
        throw networkError;
      }

      if (nullOnStatuses.includes(response.status)) {
        return null;
      }

      // Block-avoidance policy: retry ONLY on 429 or 5xx, never on 403/404/4xx
      const isRetryableStatus = response.status === 429 || response.status >= 500;
      if (isRetryableStatus && attempt < this._retry.maxRetries) {
        const retryAfter = parseRetryAfterMs(response, this._retry.maxDelayMs);
        const delay =
          retryAfter ??
          Math.min(
            this._retry.baseDelayMs * 2 ** attempt,
            this._retry.maxDelayMs,
          );
        attempt += 1;
        if (delay > 0) {
          await sleep(delay);
        }
        continue;
      }

      if (!response.ok) {
        const bodyText = await response.text().catch(() => "");
        throw new MercapiHttpError(
          `Mercari API request failed with status ${response.status}`,
          { status: response.status, url: fullUrl, body: bodyText },
        );
      }

      try {
        return await response.json();
      } catch (error) {
        throw new ParseAPIResponseError(
          `Failed to parse JSON response from ${fullUrl}`,
          { cause: error },
        );
      }
    }
  }

  /**
   * Search Mercari listings (`/v2/entities:search`).
   *
   * @param {string} query Search keyword.
   * @param {Omit<SearchConditions, "query"> & { pageToken?: string }} [options]
   * @returns {Promise<SearchResults>}
   */
  async search(query, options = {}) {
    if (typeof query !== "string") {
      throw new IncorrectRequestError("query must be a string.");
    }
    const { pageToken = "", ...rest } = options;
    const request = new SearchRequestData({ query, ...rest }, pageToken);
    return this._searchWithRequest(request);
  }

  /**
   * Internal search execution used by `SearchResults.nextPage()` / `prevPage()`.
   *
   * @param {SearchRequestData} request
   * @returns {Promise<SearchResults>}
   */
  async _searchWithRequest(request) {
    const body = await this._request("POST", "/v2/entities:search", {
      json: request.toPayload(),
    });
    return new SearchResults(body ?? {}, this, request);
  }

  /**
   * Fetch full details for a single item (`/items/get`).
   * Returns `null` when the listing is not found (404) or deleted (403).
   *
   * @param {string} id Listing ID (e.g. `"m12345678901"`).
   * @returns {Promise<Item | null>}
   */
  async item(id) {
    if (!id || typeof id !== "string") {
      throw new IncorrectRequestError("item id must be a non-empty string.");
    }
    const body = await this._request("GET", "/items/get", {
      params: {
        id,
        include_item_attributes: true,
        include_product_page_component: true,
        include_non_ui_item_attributes: true,
        include_donation: true,
        include_item_attributes_sections: true,
        include_auction: true,
        country_code: "JP",
      },
      nullOnStatuses: [404, 403],
    });
    if (!body) {
      return null;
    }
    return new Item(body.data ?? {}, this);
  }

  /**
   * Fetch seller profile details (`/users/get_profile`).
   *
   * @param {string} id Seller ID.
   * @returns {Promise<Profile | null>}
   */
  async profile(id) {
    if (!id || typeof id !== "string") {
      throw new IncorrectRequestError("profile id must be a non-empty string.");
    }
    const body = await this._request("GET", "/users/get_profile", {
      params: {
        user_id: id,
        _user_format: "profile",
      },
      nullOnStatuses: [404],
    });
    if (!body) {
      return null;
    }
    return new Profile(body.data ?? {}, this);
  }

  /**
   * Fetch items listed by a seller (`/items/get_items`).
   *
   * @param {string} profileId Seller ID.
   * @param {{ limit?: number, status?: string }} [options]
   * @returns {Promise<Items | null>}
   */
  async items(profileId, options = {}) {
    if (!profileId || typeof profileId !== "string") {
      throw new IncorrectRequestError("profileId must be a non-empty string.");
    }
    const body = await this._request("GET", "/items/get_items", {
      params: {
        seller_id: profileId,
        limit: options.limit ?? 30,
        with_auction: true,
        status: options.status ?? "on_sale,trading,sold_out",
      },
      nullOnStatuses: [404],
    });
    if (!body) {
      return null;
    }
    return new Items(body, this);
  }

  /**
   * Fetch a Mercari Shops product (`/v1/marketplaces/shops/products/{id}`).
   * Use when `itemType === "ITEM_TYPE_BEYOND"`.
   *
   * @param {string} productId Shop product ID.
   * @returns {Promise<Product | null>}
   */
  async product(productId) {
    if (!productId || typeof productId !== "string") {
      throw new IncorrectRequestError("productId must be a non-empty string.");
    }
    const body = await this._request(
      "GET",
      `/v1/marketplaces/shops/products/${encodeURIComponent(productId)}`,
      {
        params: {
          view: "FULL",
          imageType: "JPEG",
        },
        nullOnStatuses: [404],
      },
    );
    if (!body) {
      return null;
    }
    return new Product(body, this);
  }
}
