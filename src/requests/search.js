import { randomUUID } from "node:crypto";

/**
 * Supported Mercari shipping method filters.
 * @readonly
 */
export const ShippingMethod = Object.freeze({
  SHIPPING_METHOD_ANONYMOUS: "SHIPPING_METHOD_ANONYMOUS",
  SHIPPING_METHOD_JAPAN_POST: "SHIPPING_METHOD_JAPAN_POST",
  SHIPPING_METHOD_NO_OPTION: "SHIPPING_METHOD_NO_OPTION",
});

/**
 * Supported Mercari listing status filters.
 * @readonly
 */
export const Status = Object.freeze({
  STATUS_ON_SALE: "STATUS_ON_SALE",
  STATUS_SOLD_OUT: "STATUS_SOLD_OUT",
});

/**
 * Supported Mercari search sort fields.
 * @readonly
 */
export const SortBy = Object.freeze({
  SORT_SCORE: "SORT_SCORE",
  SORT_CREATED_TIME: "SORT_CREATED_TIME",
  SORT_PRICE: "SORT_PRICE",
  SORT_NUM_LIKES: "SORT_NUM_LIKES",
});

/**
 * Supported Mercari search sort orders.
 * @readonly
 */
export const SortOrder = Object.freeze({
  ORDER_DESC: "ORDER_DESC",
  ORDER_ASC: "ORDER_ASC",
});

/** @typedef {typeof ShippingMethod[keyof typeof ShippingMethod]} ShippingMethodValue */
/** @typedef {typeof Status[keyof typeof Status]} StatusValue */
/** @typedef {typeof SortBy[keyof typeof SortBy]} SortByValue */
/** @typedef {typeof SortOrder[keyof typeof SortOrder]} SortOrderValue */

/**
 * @typedef {Object} SearchConditions
 * @property {string} [query]
 * @property {number[]} [categories]
 * @property {number[]} [brands]
 * @property {number[]} [sizes]
 * @property {number} [priceMin]
 * @property {number} [priceMax]
 * @property {number[]} [itemConditions]
 * @property {number[]} [shippingPayer]
 * @property {number[]} [colors]
 * @property {ShippingMethodValue[]} [shippingMethods]
 * @property {StatusValue[]} [status]
 * @property {SortByValue} [sortBy]
 * @property {SortOrderValue} [sortOrder]
 * @property {string} [exclude]
 */

const ALLOWED_SORTING = new Set([
  `${SortBy.SORT_SCORE}:${SortOrder.ORDER_DESC}`,
  `${SortBy.SORT_CREATED_TIME}:${SortOrder.ORDER_DESC}`,
  `${SortBy.SORT_PRICE}:${SortOrder.ORDER_DESC}`,
  `${SortBy.SORT_PRICE}:${SortOrder.ORDER_ASC}`,
  `${SortBy.SORT_NUM_LIKES}:${SortOrder.ORDER_DESC}`,
]);

/**
 * Generates a 32-character lowercase hexadecimal UUID string.
 * @returns {string}
 */
function hexUuid() {
  return randomUUID().replace(/-/g, "");
}

/**
 * Request builder for Mercari `/v2/entities:search` queries.
 */
export class SearchRequestData {
  /**
   * @param {SearchConditions} [conditions]
   * @param {string} [pageToken]
   */
  constructor(conditions = {}, pageToken = "") {
    /** @type {Required<SearchConditions>} */
    this.conditions = {
      query: conditions.query ?? "",
      categories: [...(conditions.categories ?? [])],
      brands: [...(conditions.brands ?? [])],
      sizes: [...(conditions.sizes ?? [])],
      priceMin: conditions.priceMin ?? 0,
      priceMax: conditions.priceMax ?? 0,
      itemConditions: [...(conditions.itemConditions ?? [])],
      shippingPayer: [...(conditions.shippingPayer ?? [])],
      colors: [...(conditions.colors ?? [])],
      shippingMethods: [...(conditions.shippingMethods ?? [])],
      status: [...(conditions.status ?? [])],
      sortBy: conditions.sortBy ?? SortBy.SORT_SCORE,
      sortOrder: conditions.sortOrder ?? SortOrder.ORDER_DESC,
      exclude: conditions.exclude ?? "",
    };

    /** @type {string} */
    this.pageToken = pageToken || "";
  }

  /**
   * Returns a new `SearchRequestData` with the specified `pageToken` without
   * mutating the current instance.
   *
   * @param {string} token
   * @returns {SearchRequestData}
   */
  withPageToken(token) {
    return new SearchRequestData(this.conditions, token);
  }

  /**
   * Serializes the search request into the JSON payload expected by Mercari's
   * `/v2/entities:search` endpoint.
   *
   * @returns {Record<string, unknown>}
   */
  toPayload() {
    const {
      query,
      categories,
      brands,
      sizes,
      priceMin,
      priceMax,
      itemConditions,
      shippingPayer,
      colors,
      shippingMethods,
      sortBy,
      sortOrder,
      exclude,
    } = this.conditions;

    /** @type {string[]} */
    const status = [...this.conditions.status];
    if (
      status.includes(Status.STATUS_SOLD_OUT) &&
      !status.includes("STATUS_TRADING")
    ) {
      status.push("STATUS_TRADING");
    }

    if (!ALLOWED_SORTING.has(`${sortBy}:${sortOrder}`)) {
      console.warn(
        `Parameter ${sortBy} used in conjunction with ${sortOrder} is not supported by the official web-app. Proceed with caution.`,
      );
    }

    return {
      userId: "",
      config: {
        responseToggles: ["QUERY_SUGGESTION_WEB_1"],
      },
      pageSize: 120,
      pageToken: this.pageToken || "",
      searchSessionId: hexUuid(),
      source: "BaseSerp",
      indexRouting: "INDEX_ROUTING_UNSPECIFIED",
      thumbnailTypes: [],
      searchCondition: {
        keyword: query,
        excludeKeyword: exclude || "",
        sort: sortBy,
        order: sortOrder,
        status,
        sizeId: [...sizes],
        categoryId: [...categories],
        brandId: [...brands],
        sellerId: [],
        priceMin,
        priceMax,
        itemConditionId: [...itemConditions],
        shippingPayerId: [...shippingPayer],
        shippingFromArea: [],
        shippingMethod: [...shippingMethods],
        colorId: [...colors],
        hasCoupon: false,
        attributes: [],
        itemTypes: [],
        skuIds: [],
        shopIds: [],
        excludeShippingMethodIds: [],
      },
      serviceFrom: "suruga",
      withItemBrand: true,
      withItemSize: false,
      withItemPromotions: true,
      withItemSizes: true,
      withShopname: false,
      useDynamicAttribute: true,
      withSuggestedItems: true,
      withOfferPricePromotion: true,
      withProductSuggest: true,
      withParentProducts: false,
      withProductArticles: true,
      withSearchConditionId: false,
      withAuction: true,
      laplaceDeviceUuid: hexUuid(),
    };
  }
}
