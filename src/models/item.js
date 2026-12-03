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
 * Lightweight, null-safe wrapper for `/items/get` `data` objects.
 */
export class Item {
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
    /** @type {number | null} */
    this.price = toNumberOrNull(data.price);
    /** @type {string} */
    this.status = data.status ?? "";
    /** @type {string} */
    this.description = data.description ?? "";
    /** @type {string[]} */
    this.photos = Array.isArray(data.photos) ? data.photos : [];
    /** @type {string[]} */
    this.thumbnails = Array.isArray(data.thumbnails) ? data.thumbnails : [];
    /** @type {Record<string, any> | null} */
    this.seller = data.seller ?? null;
    /** @type {Record<string, any> | null} */
    this.itemCategory = data.item_category ?? data.itemCategory ?? null;
    /** @type {Record<string, any> | null} */
    this.itemCondition = data.item_condition ?? data.itemCondition ?? null;
    /** @type {Record<string, any> | null} */
    this.shippingPayer = data.shipping_payer ?? data.shippingPayer ?? null;
    /** @type {Record<string, any> | null} */
    this.shippingMethod = data.shipping_method ?? data.shippingMethod ?? null;
    /** @type {Record<string, any> | null} */
    this.shippingFromArea =
      data.shipping_from_area ?? data.shippingFromArea ?? null;
    /** @type {Record<string, any> | null} */
    this.shippingDuration =
      data.shipping_duration ?? data.shippingDuration ?? null;
    /** @type {Record<string, any>[]} */
    this.comments = Array.isArray(data.comments) ? data.comments : [];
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
    this.auction = data.auction_info ?? data.auction ?? null;
    /** @type {Record<string, any>} */
    this.raw = data;
    /** @type {any} */
    this._client = client;
  }
}
