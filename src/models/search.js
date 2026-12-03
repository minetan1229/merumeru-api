/**
 * @typedef {object} SearchResultAuction
 * @property {string | null} id
 * @property {Date | null} bidDeadline
 * @property {number | null} totalBid
 * @property {number | null} highestBid
 */

/**
 * @typedef {object} SearchMeta
 * @property {string} nextPageToken
 * @property {string} previousPageToken
 * @property {number} numFound
 */

/**
 * @param {unknown} value
 * @returns {number | null}
 */
function toNumberOrNull(value) {
  if (value === null || value === undefined || value === "") {
    return null;
  }
  const num = Number(value);
  return Number.isNaN(num) ? null : num;
}

/**
 * @param {unknown} value
 * @returns {Date | null}
 */
function toDate(value) {
  if (value === null || value === undefined || value === "") {
    return null;
  }
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }
  const num = Number(value);
  if (!Number.isNaN(num)) {
    return new Date(num * 1000);
  }
  const parsed = new Date(String(value));
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/**
 * Lightweight, null-safe wrapper for a single item in `/v2/entities:search` results.
 */
export class SearchResultItem {
  /**
   * @param {Record<string, any> | null | undefined} [raw]
   * @param {any} [client]
   */
  constructor(raw = {}, client = null) {
    const data = raw && typeof raw === "object" ? raw : {};
    const rawAuction =
      data.auction && typeof data.auction === "object" ? data.auction : null;

    /** @type {string} */
    this.id = data.id !== null && data.id !== undefined ? String(data.id) : "";
    /** @type {string} */
    this.name = data.name ?? "";
    /** @type {number | null} */
    this.price = toNumberOrNull(data.price);
    /** @type {boolean} */
    this.isNoPrice = Boolean(data.isNoPrice ?? false);
    /** @type {string} */
    this.status = data.status ?? "";
    /** @type {string | null} */
    this.sellerId =
      data.sellerId !== null && data.sellerId !== undefined
        ? String(data.sellerId)
        : null;
    /** @type {string | null} */
    this.buyerId =
      data.buyerId !== null && data.buyerId !== undefined
        ? String(data.buyerId)
        : null;
    /** @type {string} */
    this.itemType = data.itemType ?? "";
    /** @type {number | null} */
    this.itemConditionId = toNumberOrNull(data.itemConditionId);
    /** @type {number | null} */
    this.shippingPayerId = toNumberOrNull(data.shippingPayerId);
    /** @type {string[]} */
    this.thumbnails = Array.isArray(data.thumbnails) ? data.thumbnails : [];
    /** @type {Date | null} */
    this.created = toDate(data.created);
    /** @type {Date | null} */
    this.updated = toDate(data.updated);
    /** @type {SearchResultAuction | null} */
    this.auction = rawAuction
      ? {
          id:
            rawAuction.id !== null && rawAuction.id !== undefined
              ? String(rawAuction.id)
              : null,
          bidDeadline: toDate(rawAuction.bidDeadline),
          totalBid: toNumberOrNull(rawAuction.totalBid),
          highestBid: toNumberOrNull(rawAuction.highestBid),
        }
      : null;
    /** @type {Record<string, any>} */
    this.raw = data;
    /** @type {any} */
    this._client = client;
  }

  /**
   * Actual price of the item, returning `null` when flagged as a no-price listing.
   * @returns {number | null}
   */
  get realPrice() {
    return this.isNoPrice ? null : this.price;
  }

  /**
   * Fetch the full item or Mercari Shops product details for this search result.
   * @returns {Promise<import("./item.js").Item | import("./product.js").Product | null>}
   */
  async fullItem() {
    if (!this._client) {
      throw new Error("No client bound to SearchResultItem");
    }
    if (this.itemType === "ITEM_TYPE_BEYOND") {
      return this._client.product(this.id);
    }
    return this._client.item(this.id);
  }
}

/**
 * Lightweight, null-safe wrapper for `/v2/entities:search` responses.
 */
export class SearchResults {
  /**
   * @param {Record<string, any> | null | undefined} [raw]
   * @param {any} [client]
   * @param {any} [request]
   */
  constructor(raw = {}, client = null, request = null) {
    const data = raw && typeof raw === "object" ? raw : {};
    const rawMeta =
      data.meta && typeof data.meta === "object" ? data.meta : {};

    /** @type {SearchMeta} */
    this.meta = {
      nextPageToken: rawMeta.nextPageToken ?? "",
      previousPageToken: rawMeta.previousPageToken ?? "",
      numFound: toNumberOrNull(rawMeta.numFound) ?? 0,
    };
    /** @type {SearchResultItem[]} */
    this.items = Array.isArray(data.items)
      ? data.items.map((item) => new SearchResultItem(item, client))
      : [];
    /** @type {Record<string, any>} */
    this.raw = data;
    /** @type {any} */
    this._client = client;
    /** @type {any} */
    this._request = request;
  }

  /**
   * Fetch the next page of search results, or `null` if no next page token is present.
   * @returns {Promise<SearchResults | null>}
   */
  async nextPage() {
    const token = this.meta.nextPageToken;
    if (!token || !this._client || !this._request) {
      return null;
    }
    return this._client._searchWithRequest(this._request.withPageToken(token));
  }

  /**
   * Fetch the previous page of search results, or `null` if no previous page token is present.
   * @returns {Promise<SearchResults | null>}
   */
  async prevPage() {
    const token = this.meta.previousPageToken;
    if (!token || !this._client || !this._request) {
      return null;
    }
    return this._client._searchWithRequest(this._request.withPageToken(token));
  }
}
