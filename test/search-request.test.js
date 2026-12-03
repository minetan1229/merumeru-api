import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  SearchRequestData,
  ShippingMethod,
  SortBy,
  SortOrder,
  Status,
} from "../src/requests/search.js";

const HEX_32_RE = /^[0-9a-f]{32}$/;

describe("search request enums", () => {
  it("exports frozen enum objects matching the reference", () => {
    assert.equal(Object.isFrozen(ShippingMethod), true);
    assert.equal(Object.isFrozen(Status), true);
    assert.equal(Object.isFrozen(SortBy), true);
    assert.equal(Object.isFrozen(SortOrder), true);

    assert.deepEqual(ShippingMethod, {
      SHIPPING_METHOD_ANONYMOUS: "SHIPPING_METHOD_ANONYMOUS",
      SHIPPING_METHOD_JAPAN_POST: "SHIPPING_METHOD_JAPAN_POST",
      SHIPPING_METHOD_NO_OPTION: "SHIPPING_METHOD_NO_OPTION",
    });
    assert.deepEqual(Status, {
      STATUS_ON_SALE: "STATUS_ON_SALE",
      STATUS_SOLD_OUT: "STATUS_SOLD_OUT",
    });
    assert.deepEqual(SortBy, {
      SORT_SCORE: "SORT_SCORE",
      SORT_CREATED_TIME: "SORT_CREATED_TIME",
      SORT_PRICE: "SORT_PRICE",
      SORT_NUM_LIKES: "SORT_NUM_LIKES",
    });
    assert.deepEqual(SortOrder, {
      ORDER_DESC: "ORDER_DESC",
      ORDER_ASC: "ORDER_ASC",
    });
  });
});

describe("SearchRequestData", () => {
  it("builds default payload fields matching Mercari /v2/entities:search", () => {
    const req = new SearchRequestData({ query: "switch" });
    const payload = /** @type {any} */ (req.toPayload());

    assert.equal(payload.userId, "");
    assert.deepEqual(payload.config, {
      responseToggles: ["QUERY_SUGGESTION_WEB_1"],
    });
    assert.equal(payload.pageSize, 120);
    assert.equal(payload.pageToken, "");
    assert.match(payload.searchSessionId, HEX_32_RE);
    assert.match(payload.laplaceDeviceUuid, HEX_32_RE);
    assert.equal(payload.source, "BaseSerp");
    assert.equal(payload.indexRouting, "INDEX_ROUTING_UNSPECIFIED");
    assert.deepEqual(payload.thumbnailTypes, []);
    assert.equal(payload.serviceFrom, "suruga");
    assert.equal(payload.withItemBrand, true);
    assert.equal(payload.withItemSize, false);
    assert.equal(payload.withItemPromotions, true);
    assert.equal(payload.withItemSizes, true);
    assert.equal(payload.withShopname, false);
    assert.equal(payload.useDynamicAttribute, true);
    assert.equal(payload.withSuggestedItems, true);
    assert.equal(payload.withOfferPricePromotion, true);
    assert.equal(payload.withProductSuggest, true);
    assert.equal(payload.withParentProducts, false);
    assert.equal(payload.withProductArticles, true);
    assert.equal(payload.withSearchConditionId, false);
    assert.equal(payload.withAuction, true);

    assert.deepEqual(payload.searchCondition, {
      keyword: "switch",
      excludeKeyword: "",
      sort: "SORT_SCORE",
      order: "ORDER_DESC",
      status: [],
      sizeId: [],
      categoryId: [],
      brandId: [],
      sellerId: [],
      priceMin: 0,
      priceMax: 0,
      itemConditionId: [],
      shippingPayerId: [],
      shippingFromArea: [],
      shippingMethod: [],
      colorId: [],
      hasCoupon: false,
      attributes: [],
      itemTypes: [],
      skuIds: [],
      shopIds: [],
      excludeShippingMethodIds: [],
    });
  });

  it("maps all filter fields onto searchCondition", () => {
    const req = new SearchRequestData(
      {
        query: "jacket",
        categories: [1, 2],
        brands: [10],
        sizes: [3, 4],
        priceMin: 1500,
        priceMax: 8000,
        itemConditions: [1, 2, 3],
        shippingPayer: [2],
        colors: [1, 5],
        shippingMethods: [
          ShippingMethod.SHIPPING_METHOD_ANONYMOUS,
          ShippingMethod.SHIPPING_METHOD_JAPAN_POST,
        ],
        status: [Status.STATUS_ON_SALE],
        sortBy: SortBy.SORT_PRICE,
        sortOrder: SortOrder.ORDER_ASC,
        exclude: "damaged",
      },
      "v1:1",
    );

    const payload = /** @type {any} */ (req.toPayload());
    assert.equal(payload.pageToken, "v1:1");
    assert.deepEqual(payload.searchCondition, {
      keyword: "jacket",
      excludeKeyword: "damaged",
      sort: "SORT_PRICE",
      order: "ORDER_ASC",
      status: ["STATUS_ON_SALE"],
      sizeId: [3, 4],
      categoryId: [1, 2],
      brandId: [10],
      sellerId: [],
      priceMin: 1500,
      priceMax: 8000,
      itemConditionId: [1, 2, 3],
      shippingPayerId: [2],
      shippingFromArea: [],
      shippingMethod: [
        "SHIPPING_METHOD_ANONYMOUS",
        "SHIPPING_METHOD_JAPAN_POST",
      ],
      colorId: [1, 5],
      hasCoupon: false,
      attributes: [],
      itemTypes: [],
      skuIds: [],
      shopIds: [],
      excludeShippingMethodIds: [],
    });
  });

  it("appends STATUS_TRADING automatically when STATUS_SOLD_OUT is present", () => {
    const req = new SearchRequestData({
      query: "camera",
      status: [Status.STATUS_SOLD_OUT],
    });
    const payload = /** @type {any} */ (req.toPayload());
    assert.deepEqual(payload.searchCondition.status, [
      "STATUS_SOLD_OUT",
      "STATUS_TRADING",
    ]);

    const onSaleOnly = new SearchRequestData({
      query: "camera",
      status: [Status.STATUS_ON_SALE],
    });
    assert.deepEqual(
      /** @type {any} */ (onSaleOnly.toPayload()).searchCondition.status,
      ["STATUS_ON_SALE"],
    );
  });

  it("returns a new instance from withPageToken() without mutating the original", () => {
    const original = new SearchRequestData(
      { query: "vinyl", categories: [75], priceMin: 500 },
      "v1:0",
    );
    const next = original.withPageToken("v1:1");

    assert.notEqual(next, original);
    assert.equal(original.pageToken, "v1:0");
    assert.equal(next.pageToken, "v1:1");
    assert.equal(/** @type {any} */ (original.toPayload()).pageToken, "v1:0");
    assert.equal(/** @type {any} */ (next.toPayload()).pageToken, "v1:1");
    assert.deepEqual(
      /** @type {any} */ (next.toPayload()).searchCondition,
      /** @type {any} */ (original.toPayload()).searchCondition,
    );
  });
});
