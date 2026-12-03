import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  Mercapi,
  SearchResults,
  Item,
  Product,
  Status,
} from "../src/index.js";

const LIVE_ENABLED = process.env.MERCAPI_LIVE_TEST === "1";

describe("Mercapi live API smoke test", { skip: !LIVE_ENABLED }, () => {
  it("runs 1 search and 1 fullItem() call against api.mercari.jp", async () => {
    const client = new Mercapi({ retry: false });

    const results = await client.search("nintendo switch", {
      status: [Status.STATUS_ON_SALE],
    });

    assert.ok(results instanceof SearchResults);
    assert.equal(typeof results.meta.numFound, "number");
    assert.ok(Array.isArray(results.items));
    assert.ok(results.items.length > 0, "Expected at least one on-sale search result");

    const first = results.items[0];
    assert.equal(typeof first.id, "string");
    assert.ok(first.id.length > 0, "Expected non-empty item id");
    assert.equal(typeof first.name, "string");

    const full = await first.fullItem();
    assert.ok(full !== null, "Expected fullItem() to resolve to an Item or Product");
    assert.ok(
      full instanceof Item || full instanceof Product,
      "Expected fullItem() to return an Item or Product instance",
    );
    assert.equal(typeof full.name, "string");
  });
});
