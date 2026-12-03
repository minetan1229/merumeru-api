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
 * Lightweight, null-safe wrapper for `/v1/marketplaces/shops/products/{id}` responses.
 */
export class Product {
  /**
   * @param {Record<string, any> | null | undefined} [raw]
   * @param {any} [client]
   */
  constructor(raw = {}, client = null) {
    const data = raw && typeof raw === "object" ? raw : {};

    /** @type {string} */
    this.name = data.name ?? "";
    /** @type {string} */
    this.displayName = data.displayName ?? data.display_name ?? "";
    /** @type {Record<string, any> | null} */
    this.productDetail = data.productDetail ?? data.product_detail ?? null;
    /** @type {number | null} */
    this.price = toNumberOrNull(data.price);
    /** @type {Record<string, any>} */
    this.raw = data;
    /** @type {any} */
    this._client = client;
  }
}
