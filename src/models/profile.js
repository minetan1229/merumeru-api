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
 * Lightweight, null-safe wrapper for `/users/get_profile` `data` objects.
 */
export class Profile {
  /**
   * @param {Record<string, any> | null | undefined} [raw]
   * @param {any} [client]
   */
  constructor(raw = {}, client = null) {
    const source = raw && typeof raw === "object" ? raw : {};
    const data =
      source.data && typeof source.data === "object" && !("id" in source)
        ? source.data
        : source;

    /** @type {string} */
    this.id = data.id !== null && data.id !== undefined ? String(data.id) : "";
    /** @type {string} */
    this.name = data.name ?? "";
    /** @type {string} */
    this.photoUrl = data.photo_url ?? data.photoUrl ?? "";
    /** @type {string} */
    this.introduction = data.introduction ?? "";
    /** @type {number} */
    this.numSellItems =
      toNumberOrNull(data.num_sell_items ?? data.numSellItems) ?? 0;
    /** @type {Record<string, any> | null} */
    this.ratings = data.ratings ?? null;
    /** @type {number} */
    this.numRatings =
      toNumberOrNull(data.num_ratings ?? data.numRatings) ?? 0;
    /** @type {boolean} */
    this.isFollowable = Boolean(
      data.is_followable ?? data.isFollowable ?? false
    );
    /** @type {Date | null} */
    this.created = toDate(data.created);
    /** @type {Record<string, any>} */
    this.raw = data;
    /** @type {any} */
    this._client = client;
  }

  /**
   * Fetch all listings sold by this seller.
   * @returns {Promise<Items | null>}
   */
  async items() {
    if (!this._client) {
      throw new Error("No client bound to Profile");
    }
    return this._client.items(this.id);
  }
}

/**
 * Lightweight, null-safe wrapper for an item in `/items/get_items` responses.
 */
export class SellerItem {
  /**
   * @param {Record<string, any> | null | undefined} [raw]
   * @param {any} [client]
   */
  constructor(raw = {}, client = null) {
    const data = raw && typeof raw === "object" ? raw : {};
    const nestedSellerId =
      data.seller && typeof data.seller === "object" ? data.seller.id : null;
    const rawSellerId = nestedSellerId ?? data.seller_id ?? data.sellerId;

    /** @type {string} */
    this.id = data.id !== null && data.id !== undefined ? String(data.id) : "";
    /** @type {string | null} */
    this.sellerId =
      rawSellerId !== null && rawSellerId !== undefined
        ? String(rawSellerId)
        : null;
    /** @type {string} */
    this.name = data.name ?? "";
    /** @type {number | null} */
    this.price = toNumberOrNull(data.price);
    /** @type {string} */
    this.status = data.status ?? "";
    /** @type {string[]} */
    this.thumbnails = Array.isArray(data.thumbnails) ? data.thumbnails : [];
    /** @type {number} */
    this.numLikes = toNumberOrNull(data.num_likes ?? data.numLikes) ?? 0;
    /** @type {number} */
    this.numComments =
      toNumberOrNull(data.num_comments ?? data.numComments) ?? 0;
    /** @type {Date | null} */
    this.created = toDate(data.created);
    /** @type {Date | null} */
    this.updated = toDate(data.updated);
    /** @type {Record<string, any> | null} */
    this.itemCategory = data.item_category ?? data.itemCategory ?? null;
    /** @type {Record<string, any> | null} */
    this.shippingFromArea =
      data.shipping_from_area ?? data.shippingFromArea ?? null;
    /** @type {Record<string, any>} */
    this.raw = data;
    /** @type {any} */
    this._client = client;
  }

  /**
   * Fetch full details for this seller listing.
   * @returns {Promise<import("./item.js").Item | null>}
   */
  async fullItem() {
    if (!this._client) {
      throw new Error("No client bound to SellerItem");
    }
    return this._client.item(this.id);
  }
}

/**
 * Lightweight, null-safe wrapper for `/items/get_items` responses.
 */
export class Items {
  /**
   * @param {Record<string, any> | null | undefined} [raw]
   * @param {any} [client]
   */
  constructor(raw = {}, client = null) {
    const data = raw && typeof raw === "object" ? raw : {};
    const list = Array.isArray(data.data)
      ? data.data
      : Array.isArray(data.items)
        ? data.items
        : [];

    /** @type {SellerItem[]} */
    this.items = list.map((item) => new SellerItem(item, client));
    /** @type {Record<string, any>} */
    this.meta = data.meta && typeof data.meta === "object" ? data.meta : {};
    /** @type {Record<string, any>} */
    this.raw = data;
    /** @type {any} */
    this._client = client;
  }
}
