import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  SearchResultItem,
  SearchResults,
  Item,
  Product,
  Profile,
  SellerItem,
  Items,
} from "../src/models/index.js";

describe("SearchResultItem & SearchResults", () => {
  it("parses complete search results including auction and timestamps", () => {
    const raw = {
      meta: {
        nextPageToken: "v1:next",
        previousPageToken: "v1:prev",
        numFound: "42",
      },
      items: [
        {
          id: "m123456789",
          name: "Vintage Camera",
          price: "15000",
          status: "ITEM_STATUS_ON_SALE",
          sellerId: "998877",
          buyerId: "",
          itemType: "ITEM_TYPE_MERCARI",
          itemConditionId: "3",
          shippingPayerId: "2",
          thumbnails: ["https://static.mercdn.net/thumb/m123456789.jpg"],
          created: "1700000000",
          updated: 1700003600,
          auction: {
            id: "auc_1",
            bidDeadline: "2026-01-01T12:00:00Z",
            totalBid: "5",
            highestBid: "16500",
          },
        },
      ],
    };

    const results = new SearchResults(raw);
    assert.deepEqual(results.meta, {
      nextPageToken: "v1:next",
      previousPageToken: "v1:prev",
      numFound: 42,
    });
    assert.equal(results.items.length, 1);
    assert.equal(results.raw, raw);

    const item = results.items[0];
    assert.equal(item.id, "m123456789");
    assert.equal(item.name, "Vintage Camera");
    assert.equal(item.price, 15000);
    assert.equal(item.realPrice, 15000);
    assert.equal(item.status, "ITEM_STATUS_ON_SALE");
    assert.equal(item.sellerId, "998877");
    assert.equal(item.buyerId, "");
    assert.equal(item.itemType, "ITEM_TYPE_MERCARI");
    assert.equal(item.itemConditionId, 3);
    assert.equal(item.shippingPayerId, 2);
    assert.deepEqual(item.thumbnails, [
      "https://static.mercdn.net/thumb/m123456789.jpg",
    ]);
    assert.equal(item.created?.getTime(), 1700000000 * 1000);
    assert.equal(item.updated?.getTime(), 1700003600 * 1000);
    assert.equal(item.auction?.id, "auc_1");
    assert.equal(item.auction?.totalBid, 5);
    assert.equal(item.auction?.highestBid, 16500);
    assert.equal(
      item.auction?.bidDeadline?.toISOString(),
      "2026-01-01T12:00:00.000Z"
    );
    assert.equal(item.raw, raw.items[0]);
  });

  it("handles missing/null fields safely (no-price item, missing auction, empty payload)", () => {
    const noPriceItem = new SearchResultItem({
      id: "m_noprice",
      name: "Offer Only Item",
      isNoPrice: true,
    });
    assert.equal(noPriceItem.id, "m_noprice");
    assert.equal(noPriceItem.price, null);
    assert.equal(noPriceItem.realPrice, null);
    assert.equal(noPriceItem.auction, null);
    assert.equal(noPriceItem.sellerId, null);
    assert.equal(noPriceItem.buyerId, null);
    assert.deepEqual(noPriceItem.thumbnails, []);
    assert.equal(noPriceItem.created, null);
    assert.equal(noPriceItem.updated, null);

    const noPriceWithSentinel = new SearchResultItem({
      id: "m_noprice_2",
      price: "9999999",
      isNoPrice: true,
    });
    assert.equal(noPriceWithSentinel.price, 9999999);
    assert.equal(noPriceWithSentinel.realPrice, null);

    const emptyResults = new SearchResults(null);
    assert.deepEqual(emptyResults.meta, {
      nextPageToken: "",
      previousPageToken: "",
      numFound: 0,
    });
    assert.deepEqual(emptyResults.items, []);
  });

  it("supports nextPage() and prevPage() and returns null when token is missing", async () => {
    /** @type {any[]} */
    const receivedRequests = [];
    const stubClient = {
      async _searchWithRequest(req) {
        receivedRequests.push(req);
        return new SearchResults(
          { meta: { nextPageToken: "", previousPageToken: "", numFound: 1 }, items: [] },
          stubClient,
          req
        );
      },
    };

    const makeRequest = (pageToken = "") => ({
      pageToken,
      withPageToken(token) {
        return makeRequest(token);
      },
    });

    const page1 = new SearchResults(
      {
        meta: {
          nextPageToken: "v1:page2",
          previousPageToken: "",
          numFound: 100,
        },
        items: [],
      },
      stubClient,
      makeRequest("")
    );

    assert.equal(await page1.prevPage(), null);
    assert.equal(receivedRequests.length, 0);

    const page2 = await page1.nextPage();
    assert.ok(page2 instanceof SearchResults);
    assert.equal(receivedRequests.length, 1);
    assert.equal(receivedRequests[0].pageToken, "v1:page2");
    assert.equal(await page2.nextPage(), null);

    const pageWithPrev = new SearchResults(
      {
        meta: {
          nextPageToken: "",
          previousPageToken: "v1:page1",
          numFound: 100,
        },
        items: [],
      },
      stubClient,
      makeRequest("v1:page2")
    );
    const back = await pageWithPrev.prevPage();
    assert.ok(back instanceof SearchResults);
    assert.equal(receivedRequests.length, 2);
    assert.equal(receivedRequests[1].pageToken, "v1:page1");
  });

  it("routes fullItem() to client.item() for standard items and client.product() for ITEM_TYPE_BEYOND", async () => {
    /** @type {Array<{ method: string, id: string }>} */
    const calls = [];
    const stubClient = {
      async item(id) {
        calls.push({ method: "item", id });
        return new Item({ id, name: "Full Standard Item", price: 1200 }, stubClient);
      },
      async product(id) {
        calls.push({ method: "product", id });
        return new Product(
          { name: `products/${id}`, displayName: "Shop Product", price: "2500" },
          stubClient
        );
      },
    };

    const standard = new SearchResultItem(
      { id: "m111", itemType: "ITEM_TYPE_MERCARI" },
      stubClient
    );
    const fullStandard = await standard.fullItem();
    assert.ok(fullStandard instanceof Item);
    assert.equal(fullStandard.id, "m111");

    const shop = new SearchResultItem(
      { id: "shop_999", itemType: "ITEM_TYPE_BEYOND" },
      stubClient
    );
    const fullShop = await shop.fullItem();
    assert.ok(fullShop instanceof Product);
    assert.equal(fullShop.displayName, "Shop Product");
    assert.equal(fullShop.price, 2500);

    assert.deepEqual(calls, [
      { method: "item", id: "m111" },
      { method: "product", id: "shop_999" },
    ]);
  });
});

describe("Item", () => {
  it("parses /items/get data and handles missing/empty optional fields", () => {
    const raw = {
      id: "m555",
      name: "Mechanical Keyboard",
      price: 8900,
      status: "on_sale",
      description: "Gently used",
      photos: ["https://example.com/1.jpg"],
      thumbnails: ["https://example.com/t1.jpg"],
      seller: { id: 101, name: "Taro" },
      item_category: { id: 10, name: "PC" },
      item_condition: { id: 2, name: "Near Mint" },
      shipping_payer: { id: 2, name: "Seller" },
      shipping_method: { id: 14, name: "Rakuraku Mercari" },
      shipping_from_area: { id: 13, name: "Tokyo" },
      shipping_duration: { id: 1, name: "1-2 days" },
      comments: [{ id: 1, message: "Still available?" }],
      num_likes: 7,
      num_comments: 1,
      created: 1700000000,
      updated: 1700001000,
      auction_info: { id: "a1", highest_bid: 9000 },
    };

    const item = new Item(raw);
    assert.equal(item.id, "m555");
    assert.equal(item.name, "Mechanical Keyboard");
    assert.equal(item.price, 8900);
    assert.equal(item.status, "on_sale");
    assert.equal(item.description, "Gently used");
    assert.deepEqual(item.photos, ["https://example.com/1.jpg"]);
    assert.deepEqual(item.thumbnails, ["https://example.com/t1.jpg"]);
    assert.deepEqual(item.seller, { id: 101, name: "Taro" });
    assert.deepEqual(item.itemCategory, { id: 10, name: "PC" });
    assert.deepEqual(item.itemCondition, { id: 2, name: "Near Mint" });
    assert.deepEqual(item.shippingPayer, { id: 2, name: "Seller" });
    assert.deepEqual(item.shippingMethod, { id: 14, name: "Rakuraku Mercari" });
    assert.deepEqual(item.shippingFromArea, { id: 13, name: "Tokyo" });
    assert.deepEqual(item.shippingDuration, { id: 1, name: "1-2 days" });
    assert.equal(item.comments.length, 1);
    assert.equal(item.numLikes, 7);
    assert.equal(item.numComments, 1);
    assert.equal(item.created?.getTime(), 1700000000 * 1000);
    assert.equal(item.updated?.getTime(), 1700001000 * 1000);
    assert.deepEqual(item.auction, { id: "a1", highest_bid: 9000 });
    assert.equal(item.raw, raw);

    const minimal = new Item({ id: "m_min" });
    assert.equal(minimal.id, "m_min");
    assert.equal(minimal.price, null);
    assert.deepEqual(minimal.photos, []);
    assert.deepEqual(minimal.comments, []);
    assert.equal(minimal.auction, null);
    assert.equal(minimal.numLikes, 0);
    assert.equal(minimal.numComments, 0);
  });
});

describe("Product", () => {
  it("parses Mercari Shops product response and handles null/missing fields", () => {
    const raw = {
      name: "products/abc",
      displayName: "Matcha Set",
      price: "4200",
      productDetail: { description: "Ceremonial grade", photos: [] },
    };
    const product = new Product(raw);
    assert.equal(product.name, "products/abc");
    assert.equal(product.displayName, "Matcha Set");
    assert.equal(product.price, 4200);
    assert.deepEqual(product.productDetail, raw.productDetail);
    assert.equal(product.raw, raw);

    const empty = new Product(undefined);
    assert.equal(empty.name, "");
    assert.equal(empty.displayName, "");
    assert.equal(empty.price, null);
    assert.equal(empty.productDetail, null);
  });
});

describe("Profile, SellerItem & Items", () => {
  it("parses Profile and fetches seller items via Profile.items()", async () => {
    /** @type {string[]} */
    const itemCalls = [];
    /** @type {string[]} */
    const fullItemCalls = [];
    const stubClient = {
      async items(userId) {
        itemCalls.push(userId);
        return new Items(
          {
            data: [
              {
                id: "m777",
                seller: { id: 12345 },
                name: "Seller Listing",
                price: 3000,
                status: "on_sale",
              },
            ],
            meta: { has_next: false },
          },
          stubClient
        );
      },
      async item(id) {
        fullItemCalls.push(id);
        return new Item({ id, name: "Seller Listing Full", price: 3000 }, stubClient);
      },
    };

    const profile = new Profile(
      {
        id: 12345,
        name: "Hanako",
        photo_url: "https://example.com/avatar.jpg",
        introduction: "Fast shipper",
        num_sell_items: 12,
        ratings: { good: 50, normal: 1, bad: 0 },
        num_ratings: 51,
        is_followable: true,
        created: 1600000000,
      },
      stubClient
    );

    assert.equal(profile.id, "12345");
    assert.equal(profile.name, "Hanako");
    assert.equal(profile.photoUrl, "https://example.com/avatar.jpg");
    assert.equal(profile.introduction, "Fast shipper");
    assert.equal(profile.numSellItems, 12);
    assert.deepEqual(profile.ratings, { good: 50, normal: 1, bad: 0 });
    assert.equal(profile.numRatings, 51);
    assert.equal(profile.isFollowable, true);
    assert.equal(profile.created?.getTime(), 1600000000 * 1000);

    const sellerItems = await profile.items();
    assert.ok(sellerItems instanceof Items);
    assert.deepEqual(itemCalls, ["12345"]);
    assert.deepEqual(sellerItems.meta, { has_next: false });
    assert.equal(sellerItems.items.length, 1);

    const first = sellerItems.items[0];
    assert.ok(first instanceof SellerItem);
    assert.equal(first.id, "m777");
    assert.equal(first.sellerId, "12345");
    assert.equal(first.price, 3000);

    const full = await first.fullItem();
    assert.ok(full instanceof Item);
    assert.equal(full.id, "m777");
    assert.deepEqual(fullItemCalls, ["m777"]);
  });

  it("handles null/empty Profile and Items payloads safely", () => {
    const emptyProfile = new Profile(null);
    assert.equal(emptyProfile.id, "");
    assert.equal(emptyProfile.name, "");
    assert.equal(emptyProfile.numSellItems, 0);
    assert.equal(emptyProfile.ratings, null);
    assert.equal(emptyProfile.isFollowable, false);
    assert.equal(emptyProfile.created, null);

    const emptyItems = new Items(null);
    assert.deepEqual(emptyItems.items, []);
    assert.deepEqual(emptyItems.meta, {});
  });
});
