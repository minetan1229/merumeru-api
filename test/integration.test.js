import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  Mercapi,
  SearchResults,
  SearchResultItem,
  Item,
  Product,
  Profile,
  Items,
  SellerItem,
  Status,
} from "../src/index.js";

/**
 * Build a minimal fetch Response mock for offline cassette tests.
 * @param {number} status
 * @param {unknown} body
 * @param {Record<string, string>} [headers]
 * @returns {Response}
 */
function mockResponse(status, body, headers = {}) {
  const textBody = typeof body === "string" ? body : JSON.stringify(body);
  return /** @type {Response} */ ({
    ok: status >= 200 && status < 300,
    status,
    headers: new Headers({ "content-type": "application/json", ...headers }),
    async json() {
      return JSON.parse(textBody);
    },
    async text() {
      return textBody;
    },
  });
}

/**
 * Decode a compact JWS/JWT (header and payload) without external dependencies.
 * @param {string} token
 * @returns {{ header: Record<string, any>, payload: Record<string, any>, signature: string }}
 */
function decodeJwt(token) {
  const parts = token.split(".");
  assert.equal(parts.length, 3, "DPoP JWT must have 3 dot-separated segments");
  const header = JSON.parse(Buffer.from(parts[0], "base64url").toString("utf8"));
  const payload = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"));
  return { header, payload, signature: parts[2] };
}

// ---------------------------------------------------------------------------
// Realistic fixtures derived from take-kun/mercapi cassette response shapes
// ---------------------------------------------------------------------------

/** Derived from `test_simple_search_query.yml` (page 1 of 2). */
const CASSETTE_SEARCH_PAGE_1 = {
  meta: {
    nextPageToken: "v1:page2token",
    previousPageToken: "",
    numFound: "3",
    properties: [],
  },
  items: [
    {
      id: "m31445272497",
      sellerId: "721974225",
      buyerId: "",
      status: "ITEM_STATUS_ON_SALE",
      name: "DJ SHARPNEL Cyclick(SRPC-0026)",
      price: "70000",
      created: "1761358367",
      updated: "1768192928",
      thumbnails: [
        "https://static.mercdn.net/thumb/item/webp/m31445272497_1.jpg?1761358367",
      ],
      itemType: "ITEM_TYPE_MERCARI",
      itemConditionId: "3",
      shippingPayerId: "2",
      itemSizes: [],
      itemBrand: null,
      itemPromotions: [],
      shopName: "",
      itemSize: null,
      shippingMethodId: "17",
      categoryId: "700",
      isNoPrice: false,
      title: "",
      isLiked: false,
      auction: null,
      shop: null,
    },
    {
      id: "m94338609985",
      sellerId: "276747051",
      buyerId: "",
      status: "ITEM_STATUS_ON_SALE",
      name: "CYCLICK CONTROL - UPSHFT SHOWCASE",
      price: "800",
      created: "1693961420",
      updated: "1721860193",
      thumbnails: [
        "https://static.mercdn.net/thumb/item/webp/m94338609985_1.jpg?1693961420",
      ],
      itemType: "ITEM_TYPE_MERCARI",
      itemConditionId: "3",
      shippingPayerId: "2",
      itemSizes: [],
      itemBrand: null,
      itemPromotions: [],
      shopName: "",
      itemSize: null,
      shippingMethodId: "14",
      categoryId: "700",
      isNoPrice: false,
      title: "",
      isLiked: false,
      auction: null,
      shop: null,
    },
  ],
};

/** Page 2 of 2 for pagination round-trip (last page: empty `nextPageToken`). */
const CASSETTE_SEARCH_PAGE_2 = {
  meta: {
    nextPageToken: "",
    previousPageToken: "v1:page1token",
    numFound: "3",
    properties: [],
  },
  items: [
    {
      id: "m51544155922",
      sellerId: "450814041",
      buyerId: "",
      status: "ITEM_STATUS_ON_SALE",
      name: "セール！メタモルフォーゼ*CandybottleJSK*赤系",
      price: "18000",
      created: "1750949482",
      updated: "1776935164",
      thumbnails: [
        "https://static.mercdn.net/thumb/item/jpeg/m51544155922_1.jpg?1750949482",
      ],
      itemType: "ITEM_TYPE_MERCARI",
      itemConditionId: "1",
      shippingPayerId: "2",
      isNoPrice: false,
      auction: {
        id: "24316796",
        bidDeadline: "1777636800",
        totalBid: "0",
        highestBid: "18000",
      },
    },
  ],
};

/** Derived from `test_search_no_price_item.yml` (no-price listing). */
const CASSETTE_SEARCH_NO_PRICE = {
  meta: {
    nextPageToken: "",
    previousPageToken: "",
    numFound: "1",
    properties: [],
  },
  items: [
    {
      id: "m92358406176",
      sellerId: "307145838",
      buyerId: "",
      status: "ITEM_STATUS_ON_SALE",
      name: "【非売品】beatmaniaIIDX RED TRAXX",
      price: "9999999",
      created: "1719574855",
      updated: "1719576521",
      thumbnails: [
        "https://static.mercdn.net/c!/w=240,f=webp/thumb/photos/m92358406176_1.jpg?1719574855",
      ],
      itemType: "ITEM_TYPE_MERCARI",
      itemConditionId: "1",
      shippingPayerId: "2",
      itemSizes: [],
      itemBrand: null,
      itemPromotions: [],
      shopName: "",
      itemSize: null,
      shippingMethodId: "14",
      categoryId: "1163",
      isNoPrice: true,
      title: "",
      isLiked: false,
    },
  ],
};

/** Mixed search result containing both a standard Mercari item and a Mercari Shops (`ITEM_TYPE_BEYOND`) product. */
const CASSETTE_SEARCH_MIXED_TYPES = {
  meta: {
    nextPageToken: "",
    previousPageToken: "",
    numFound: "2",
    properties: [],
  },
  items: [
    {
      id: "m70888717210",
      sellerId: "492113432",
      buyerId: "",
      status: "ITEM_STATUS_SOLD_OUT",
      name: "日本國民 BORDERLESS JAP-0106",
      price: "5000",
      created: "1674890646",
      updated: "1675338566",
      thumbnails: [
        "https://static.mercdn.net/thumb/item/jpeg/m70888717210_1.jpg?1675073767",
      ],
      itemType: "ITEM_TYPE_MERCARI",
      itemConditionId: "3",
      shippingPayerId: "2",
      isNoPrice: false,
      auction: {
        id: "24316796",
        bidDeadline: "1777636800",
        totalBid: "2",
        highestBid: "18500",
      },
    },
    {
      id: "uU4Ahinr6rGNFLNYQpa9E7",
      sellerId: "wkkCxHU3Rx8WqyZ77YgMaF",
      buyerId: "",
      status: "ITEM_STATUS_SOLD_OUT",
      name: "【PS2】Beatmania ⅡDX 16 EMPRESS + PREMIUM BEST ソフトのみ ビートマニア",
      price: "6000",
      created: "1744726175",
      updated: "1762738073",
      thumbnails: [
        "https://assets.mercari-shops-static.com/-/small/plain/5VX9LCnEfBdm3hvv97sAXT.jpg@jpg",
      ],
      itemType: "ITEM_TYPE_BEYOND",
      itemConditionId: "4",
      shippingPayerId: "2",
      isNoPrice: false,
      shopName: "直江堂",
    },
  ],
};

/** Derived from `test_item_with_comments.yml` and `test_item_auction.yml`. */
const CASSETTE_ITEM_WITH_COMMENTS_AND_AUCTION = {
  result: "OK",
  data: {
    id: "m70888717210",
    seller: {
      id: 492113432,
      name: "ヨシカズ",
      photo_url:
        "https://static.mercdn.net/members/resized/webp/492113432.jpg?1672566263",
      created: 1672440129,
      num_sell_items: 178,
      ratings: { good: 246, normal: 0, bad: 0 },
      num_ratings: 246,
      is_followable: true,
    },
    status: "sold_out",
    name: "日本國民 BORDERLESS JAP-0106",
    price: 5000,
    description: "中古品のため小傷があります。",
    photos: [
      "https://static.mercdn.net/item/detail/orig/photos/m70888717210_1.jpg?1675073767",
      "https://static.mercdn.net/item/detail/orig/photos/m70888717210_2.jpg?1674890646",
    ],
    thumbnails: [
      "https://static.mercdn.net/thumb/item/jpeg/m70888717210_1.jpg?1675073767",
    ],
    item_category: {
      id: 700,
      name: "その他",
      parent_category_id: 75,
      parent_category_name: "CD",
      root_category_id: 9879,
      root_category_name: "CD・DVD・ブルーレイ",
    },
    item_condition: {
      id: 3,
      name: "目立った傷や汚れなし",
      subname: "細かな使用感・傷・汚れはあるが、目立たない",
    },
    shipping_payer: {
      id: 2,
      name: "送料込み(出品者負担)",
      code: "seller",
    },
    shipping_method: {
      id: 14,
      name: "らくらくメルカリ便",
      is_deprecated: "no",
    },
    shipping_from_area: {
      id: 27,
      name: "大阪府",
    },
    shipping_duration: {
      id: 3,
      name: "4~7日で発送",
      min_days: 4,
      max_days: 7,
    },
    comments: [
      {
        id: 681142153291317,
        user: {
          id: 492113432,
          name: "ヨシカズ",
          photo_url:
            "https://static.mercdn.net/members/resized/webp/492113432.jpg?1672566263",
        },
        message: "値下げ了承しました。",
        created: 1675072827,
      },
      {
        id: 486204198966173,
        user: {
          id: 737458319,
          name: "びすこあ(プロフを読んでね)",
          photo_url:
            "https://static.mercdn.net/members/resized/webp/737458319.jpg?1538650363",
        },
        message: "5000円にお値下げしていただくことは可能でしょうか？",
        created: 1675070644,
      },
    ],
    num_likes: 2,
    num_comments: 2,
    created: 1674890646,
    updated: 1675338566,
    auction_info: {
      id: "24316796",
      start_time: 1777622400,
      expected_end_time: 1777636800,
      total_bids: 2,
      initial_price: 18000,
      highest_bid: 18500,
      state: "STATE_ONGOING",
      auction_type: "AUCTION_TYPE_FLASH",
    },
  },
};

/** Derived from `test_product.yml` (Mercari Shops product). */
const CASSETTE_SHOP_PRODUCT = {
  name: "uU4Ahinr6rGNFLNYQpa9E7",
  displayName:
    "【PS2】Beatmania ⅡDX 16 EMPRESS + PREMIUM BEST ソフトのみ ビートマニア",
  productTags: ["sold_out"],
  thumbnail:
    "https://assets.mercari-shops-static.com/-/small/plain/5VX9LCnEfBdm3hvv97sAXT.jpg@jpg",
  price: "6000",
  createTime: "2025-04-15T14:09:35Z",
  updateTime: "2025-11-10T01:27:53Z",
  attributes: [],
  isBlockedShop: false,
  productDetail: {
    shop: {
      name: "wkkCxHU3Rx8WqyZ77YgMaF",
      displayName: "直江堂",
      shopStats: {
        shopId: "wkkCxHU3Rx8WqyZ77YgMaF",
        score: 5,
        reviewCount: "13218",
      },
    },
    photos: [
      "https://assets.mercari-shops-static.com/-/large/plain/5VX9LCnEfBdm3hvv97sAXT.jpg@jpg",
    ],
    description: "動作確認済み。ソフトのみ",
    categories: [
      {
        categoryId: "7145",
        displayName: "ソフト",
        parentId: "7136",
        rootId: "1328",
        hasChild: false,
      },
    ],
    condition: {
      displayName: "やや傷や汚れあり",
      description: "目につく傷や汚れがある",
    },
    shippingFromArea: {
      shippingAreaCode: "jp33",
      displayName: "岡山県",
    },
  },
};

/** Derived from `test_profile.yml`. */
const CASSETTE_PROFILE = {
  result: "OK",
  data: {
    id: 362164700,
    name: "nananao",
    photo_url: "https://static.mercdn.net/images/member_photo_noimage.png",
    ratings: { good: 2654, normal: 3, bad: 1 },
    num_ratings: 2658,
    is_followable: true,
    created: 1521901729,
    introduction: "即購入可。時間短縮のため無言取引可。",
    num_sell_items: 1705,
  },
  meta: {},
};

/** Derived from `test_items.yml`. */
const CASSETTE_SELLER_ITEMS = {
  result: "OK",
  meta: { has_next: true },
  data: [
    {
      id: "m50109631296",
      seller: { id: 362164700, name: "dont-use-this" },
      status: "on_sale",
      name: "ワークマン 防水エアロゲル JETキャップ 59cm ブラック ゴルフ",
      price: 1600,
      thumbnails: [
        "https://static.mercdn.net/thumb/item/jpeg/m50109631296_1.jpg?1771575495",
      ],
      num_likes: 3,
      num_comments: 1,
      created: 1771575495,
      updated: 1771575495,
      item_category: null,
      shipping_from_area: { id: 10, name: "群馬県" },
      is_no_price: false,
    },
    {
      id: "m89252813342",
      seller: { id: 362164700, name: "dont-use-this" },
      status: "sold_out",
      name: "ダークソウル リマスター Switch スイッチ",
      price: 3700,
      thumbnails: [
        "https://static.mercdn.net/thumb/item/jpeg/m89252813342_1.jpg?1771575453",
      ],
      num_likes: 0,
      num_comments: 0,
      created: 1771575453,
      updated: 1771745759,
      item_category: null,
      shipping_from_area: { id: 10, name: "群馬県" },
      is_no_price: false,
    },
  ],
};

/** Full item fixture for `m50109631296` referenced from `CASSETTE_SELLER_ITEMS`. */
const CASSETTE_SELLER_FULL_ITEM = {
  result: "OK",
  data: {
    id: "m50109631296",
    seller: { id: 362164700, name: "nananao" },
    status: "on_sale",
    name: "ワークマン 防水エアロゲル JETキャップ 59cm ブラック ゴルフ",
    price: 1600,
    description: "新品未使用の防水キャップです。",
    photos: [
      "https://static.mercdn.net/item/detail/orig/photos/m50109631296_1.jpg?1771575495",
    ],
    thumbnails: [
      "https://static.mercdn.net/thumb/item/jpeg/m50109631296_1.jpg?1771575495",
    ],
    shipping_from_area: { id: 10, name: "群馬県" },
    comments: [],
    num_likes: 3,
    num_comments: 1,
    created: 1771575495,
    updated: 1771575495,
  },
};

// ---------------------------------------------------------------------------
// Offline Integration Tests
// ---------------------------------------------------------------------------

describe("Mercapi offline cassette integration flows", () => {
  it("performs simple search with valid DPoP JWT & X-Platform headers and supports nextPage()/prevPage() round-trip", async () => {
    /** @type {{ url: string, method: string, headers: Record<string, string>, body: Record<string, any> }[]} */
    const requests = [];

    const client = new Mercapi({
      retry: false,
      fetch: async (url, init) => {
        const headers = /** @type {Record<string, string>} */ (init?.headers ?? {});
        const body = init?.body ? JSON.parse(String(init.body)) : {};
        requests.push({
          url,
          method: init?.method ?? "GET",
          headers,
          body,
        });

        if (body.pageToken === "v1:page2token") {
          return mockResponse(200, CASSETTE_SEARCH_PAGE_2);
        }
        return mockResponse(200, CASSETTE_SEARCH_PAGE_1);
      },
    });

    // Page 1
    const page1 = await client.search("cyclick", { status: [Status.STATUS_ON_SALE] });
    assert.ok(page1 instanceof SearchResults);
    assert.equal(page1.items.length, 2);
    assert.ok(page1.items[0] instanceof SearchResultItem);
    assert.equal(page1.items[0].id, "m31445272497");
    assert.equal(page1.items[0].price, 70000);
    assert.equal(page1.items[0].realPrice, 70000);
    assert.equal(page1.meta.numFound, 3);
    assert.equal(page1.meta.nextPageToken, "v1:page2token");
    assert.equal(page1.meta.previousPageToken, "");

    // Verify request headers and DPoP JWT claims
    assert.equal(requests.length, 1);
    assert.equal(requests[0].method, "POST");
    assert.equal(requests[0].url, "https://api.mercari.jp/v2/entities:search");
    assert.equal(requests[0].headers["X-Platform"], "web");
    assert.equal(requests[0].headers["Content-Type"], "application/json");
    assert.ok(requests[0].headers.DPoP, "DPoP header must be present");

    const { header, payload } = decodeJwt(requests[0].headers.DPoP);
    assert.equal(header.alg, "ES256");
    assert.equal(header.typ, "dpop+jwt");
    assert.equal(header.jwk?.kty, "EC");
    assert.equal(header.jwk?.crv, "P-256");
    assert.equal(payload.htm, "POST");
    assert.equal(payload.htu, "https://api.mercari.jp/v2/entities:search");
    assert.equal(typeof payload.iat, "number");
    assert.equal(typeof payload.jti, "string");
    assert.equal(typeof payload.uuid, "string");

    // First page has no previous page -> returns null without a network call
    assert.equal(await page1.prevPage(), null);
    assert.equal(requests.length, 1);

    // Advance to page 2
    const page2 = await page1.nextPage();
    assert.ok(page2 instanceof SearchResults);
    assert.equal(requests.length, 2);
    assert.equal(requests[1].body.pageToken, "v1:page2token");
    assert.equal(requests[1].body.searchCondition.keyword, "cyclick");
    assert.equal(page2.items.length, 1);
    assert.equal(page2.items[0].id, "m51544155922");
    assert.equal(page2.items[0].auction?.highestBid, 18000);
    assert.equal(page2.meta.nextPageToken, "");
    assert.equal(page2.meta.previousPageToken, "v1:page1token");

    // Last page has no next page -> returns null without a network call
    assert.equal(await page2.nextPage(), null);
    assert.equal(requests.length, 2);

    // Round-trip back to page 1 via prevPage()
    const backToPage1 = await page2.prevPage();
    assert.ok(backToPage1 instanceof SearchResults);
    assert.equal(requests.length, 3);
    assert.equal(requests[2].body.pageToken, "v1:page1token");
    assert.equal(backToPage1.items[0].id, "m31445272497");
    assert.equal(await backToPage1.prevPage(), null);
    assert.equal(requests.length, 3);
  });

  it("handles no-price search items gracefully without throwing", async () => {
    const client = new Mercapi({
      retry: false,
      fetch: async () => mockResponse(200, CASSETTE_SEARCH_NO_PRICE),
    });

    const results = await client.search("beatmaniaIIDX RED TRAXX");
    assert.equal(results.items.length, 1);

    const item = results.items[0];
    assert.equal(item.id, "m92358406176");
    assert.equal(item.isNoPrice, true);
    assert.equal(item.price, 9999999);
    assert.equal(item.realPrice, null);
    assert.ok(item.created instanceof Date);
    assert.ok(item.updated instanceof Date);
  });

  it("routes searchResultItem.fullItem() to /items/get (with comments & auction) and ITEM_TYPE_BEYOND to /v1/marketplaces/shops/products/{id}", async () => {
    /** @type {string[]} */
    const visitedUrls = [];

    const client = new Mercapi({
      retry: false,
      fetch: async (url) => {
        visitedUrls.push(url);
        if (url.includes("/v2/entities:search")) {
          return mockResponse(200, CASSETTE_SEARCH_MIXED_TYPES);
        }
        if (url.includes("/items/get")) {
          return mockResponse(200, CASSETTE_ITEM_WITH_COMMENTS_AND_AUCTION);
        }
        if (url.includes("/v1/marketplaces/shops/products/uU4Ahinr6rGNFLNYQpa9E7")) {
          return mockResponse(200, CASSETTE_SHOP_PRODUCT);
        }
        return mockResponse(404, { message: "unexpected url" });
      },
    });

    const results = await client.search("beatmania");
    assert.equal(results.items.length, 2);

    // 1. Standard Mercari item -> /items/get with comments and auction_info
    const mercariFull = await results.items[0].fullItem();
    assert.ok(mercariFull instanceof Item);
    assert.equal(mercariFull.id, "m70888717210");
    assert.equal(mercariFull.price, 5000);
    assert.equal(mercariFull.comments.length, 2);
    assert.equal(mercariFull.comments[0].user.name, "ヨシカズ");
    assert.equal(mercariFull.numComments, 2);
    assert.equal(mercariFull.auction?.id, "24316796");
    assert.equal(mercariFull.auction?.highest_bid, 18500);
    assert.equal(mercariFull.auction?.state, "STATE_ONGOING");
    assert.ok(mercariFull.created instanceof Date);

    // 2. Mercari Shops item (ITEM_TYPE_BEYOND) -> /v1/marketplaces/shops/products/{id}
    const shopProduct = await results.items[1].fullItem();
    assert.ok(shopProduct instanceof Product);
    assert.equal(shopProduct.name, "uU4Ahinr6rGNFLNYQpa9E7");
    assert.equal(shopProduct.price, 6000);
    assert.equal(shopProduct.productDetail?.shop?.displayName, "直江堂");

    assert.ok(
      visitedUrls[1].startsWith("https://api.mercari.jp/items/get?id=m70888717210"),
      "Standard item should route to /items/get",
    );
    assert.ok(visitedUrls[1].includes("include_auction=true"));
    assert.equal(
      visitedUrls[2],
      "https://api.mercari.jp/v1/marketplaces/shops/products/uU4Ahinr6rGNFLNYQpa9E7?view=FULL&imageType=JPEG",
    );
  });

  it("chains profile() -> profile.items() -> sellerItem.fullItem() end-to-end", async () => {
    /** @type {string[]} */
    const visitedUrls = [];

    const client = new Mercapi({
      retry: false,
      fetch: async (url) => {
        visitedUrls.push(url);
        if (url.includes("/users/get_profile")) {
          return mockResponse(200, CASSETTE_PROFILE);
        }
        if (url.includes("/items/get_items")) {
          return mockResponse(200, CASSETTE_SELLER_ITEMS);
        }
        if (url.includes("/items/get")) {
          return mockResponse(200, CASSETTE_SELLER_FULL_ITEM);
        }
        return mockResponse(404, {});
      },
    });

    const profile = await client.profile("362164700");
    assert.ok(profile instanceof Profile);
    assert.equal(profile.id, "362164700");
    assert.equal(profile.name, "nananao");
    assert.equal(profile.numSellItems, 1705);
    assert.equal(profile.numRatings, 2658);
    assert.equal(profile.isFollowable, true);
    assert.ok(profile.created instanceof Date);

    const sellerItems = await profile.items();
    assert.ok(sellerItems instanceof Items);
    assert.equal(sellerItems.meta.has_next, true);
    assert.equal(sellerItems.items.length, 2);
    assert.ok(sellerItems.items[0] instanceof SellerItem);
    assert.equal(sellerItems.items[0].id, "m50109631296");
    assert.equal(sellerItems.items[0].sellerId, "362164700");
    assert.equal(sellerItems.items[0].price, 1600);

    const fullItem = await sellerItems.items[0].fullItem();
    assert.ok(fullItem instanceof Item);
    assert.equal(fullItem.id, "m50109631296");
    assert.equal(fullItem.name, sellerItems.items[0].name);
    assert.equal(fullItem.shippingFromArea?.name, "群馬県");

    assert.equal(visitedUrls.length, 3);
    assert.ok(visitedUrls[0].includes("/users/get_profile?user_id=362164700&_user_format=profile"));
    assert.ok(visitedUrls[1].includes("/items/get_items?seller_id=362164700"));
    assert.ok(visitedUrls[2].includes("/items/get?id=m50109631296"));
  });

  it("returns null for deleted item (403) and missing profile (404)", async () => {
    /** @type {string[]} */
    const visitedUrls = [];

    const client = new Mercapi({
      retry: false,
      fetch: async (url) => {
        visitedUrls.push(url);
        if (url.includes("/items/get")) {
          return mockResponse(403, {
            result: "ERROR",
            errors: [{ message: "item deleted" }],
          });
        }
        if (url.includes("/users/get_profile")) {
          return mockResponse(404, {
            result: "ERROR",
            errors: [{ message: "user not found" }],
          });
        }
        return mockResponse(500, {});
      },
    });

    const deletedItem = await client.item("m00000000000");
    assert.equal(deletedItem, null);

    const missingProfile = await client.profile("999999999999");
    assert.equal(missingProfile, null);

    assert.equal(visitedUrls.length, 2);
  });
});
