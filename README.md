<div align="center">

# merumeru-api

**English** | [日本語](./README.ja.md)

**Lightweight, zero-dependency JavaScript (ESM) client for mercari.jp**

[![Node.js](https://img.shields.io/badge/Node.js-%3E%3D18-339933?logo=node.js&logoColor=white)](https://nodejs.org/)
[![Dependencies](https://img.shields.io/badge/runtime%20deps-0-brightgreen)](#features)
[![Module](https://img.shields.io/badge/module-ESM-F7DF1E?logo=javascript&logoColor=black)](#quick-start)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)

*Inspired by [take-kun/mercapi](https://github.com/take-kun/mercapi) — built with Web Crypto API (`ES256` DPoP) and native `fetch`.*

</div>

---

## Contents

- [Features](#features)
- [Quick Start](#quick-start)
- [API Overview](#api-overview)
- [Examples (`example/`)](#examples-example)
- [Proxy Support](#proxy-support)
- [Block-Avoidance Retry Policy](#block-avoidance-retry-policy)
- [Verification Harness & Testing](#verification-harness--testing)
- [Project Structure](#project-structure)
- [References & License](#references--license)

---

## Features

| Feature | Detail |
| :--- | :--- |
| **Zero Runtime Dependencies** | Uses standard Web Crypto API (`crypto.subtle`) for NIST P-256 `ES256` DPoP JWT signing and native `fetch`. |
| **Small & Simple Architecture** | Pure ESM + JSDoc static typing (`tsc --noEmit`). No build step required. |
| **Full Core Endpoints** | `search`, `item`, `product` (Mercari Shops), `profile`, and `items` with `nextPage()` / `prevPage()` / `fullItem()`. |
| **Null-Safe Lightweight Models** | Gracefully handles missing fields (no-price items, missing auction metadata, empty comments). |
| **Optional Proxy Helper** | Inject any custom `fetch`, or use `createProxyFetch()` backed by optional `undici` (`ProxyAgent`). |
| **Block-Avoidance Retry** | Retries only transient failures (`429`, `5xx`, network errors) with exponential backoff; **never retries `403` / `404`**. |

---

## Quick Start

Requires **Node.js 18+**.

```js
import { Mercapi, Status, SortBy, SortOrder } from "./src/index.js";

const client = new Mercapi();

const results = await client.search("Nintendo Switch", {
  status: [Status.STATUS_ON_SALE],
  priceMin: 10000,
  priceMax: 35000,
  sortBy: SortBy.SORT_PRICE,
  sortOrder: SortOrder.ORDER_ASC,
});

console.log(`Found: ${results.meta.numFound} items`);

for (const item of results.items.slice(0, 5)) {
  console.log(`- [${item.id}] ${item.name} (¥${item.price ?? "N/A"})`);
}
```

> **Tip:** Reuse a single `Mercapi` instance per runtime so the NIST P-256 signing key pair is generated only once.

---

## API Overview

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `client.search(query, options)` | `POST /v2/entities:search` | Search listings with filters, sorting, and pagination (`results.nextPage()` / `prevPage()`). |
| `client.item(id)` | `GET /items/get` | Fetch full listing details (comments, auction, seller). Returns `null` on `404` or deleted `403`. |
| `client.product(productId)` | `GET /v1/marketplaces/shops/products/{id}` | Fetch Mercari Shops listing (`itemType === "ITEM_TYPE_BEYOND"`). |
| `client.profile(sellerId)` | `GET /users/get_profile` | Fetch seller profile (`profile.items()` fetches their listings). |
| `client.items(sellerId, opts)` | `GET /items/get_items` | Fetch listings by seller ID (`sellerItem.fullItem()` loads details). |

---

## Examples (`example/`)

All examples under `example/` are statically checked by ESLint and `tsc --noEmit` in the verification harness.

| File | What it demonstrates |
| :--- | :--- |
| [`example/01-basic-search.js`](./example/01-basic-search.js) | Keyword search with price range, `STATUS_ON_SALE`, sort, and exclude keyword |
| [`example/02-pagination.js`](./example/02-pagination.js) | Navigating pages via `results.nextPage()` and `page2.prevPage()` |
| [`example/03-item-detail.js`](./example/03-item-detail.js) | Loading full item details via `item.fullItem()` and `client.item(id)` |
| [`example/04-shop-product.js`](./example/04-shop-product.js) | Fetching Mercari Shops (`ITEM_TYPE_BEYOND`) items via `client.product(id)` |
| [`example/05-seller-profile.js`](./example/05-seller-profile.js) | Fetching seller profile and listings via `profile(id)` and `profile.items()` |
| [`example/06-proxy.js`](./example/06-proxy.js) | Routing requests through an HTTP/HTTPS proxy with `createProxyFetch()` |
| [`example/07-retry-and-errors.js`](./example/07-retry-and-errors.js) | Block-avoidance retry configuration and `MercapiHttpError` / `null` handling |
| [`example/08-cli.js`](./example/08-cli.js) | Minimal zero-dependency CLI (`search`, `item`, `profile`) |

```bash
# Try the minimal CLI help
node example/08-cli.js --help
```

---

## Proxy Support

To keep the core package dependency-free, proxy support is provided as a thin adapter (`createProxyFetch`) that dynamically loads `undici` only when called:

```bash
npm install undici
```

```js
import { Mercapi, createProxyFetch } from "./src/index.js";

const proxyFetch = await createProxyFetch("http://127.0.0.1:8080");
const client = new Mercapi({ fetch: proxyFetch });
```

You can also pass any custom `fetch` implementation directly to `new Mercapi({ fetch: customFetch })`.

---

## Block-Avoidance Retry Policy

Excessive retries can worsen IP rate-limiting or WAF blocks. By default, `merumeru-api` uses a conservative retry strategy:

- **Retried**: Network errors, HTTP `429` (respecting `Retry-After`), and HTTP `5xx` (default `maxRetries: 2`, exponential backoff `500ms` → `1000ms`, capped at `5000ms`).
- **Never Retried**: HTTP `403`, `404`, and other `4xx` responses.
- **Disable completely**: `new Mercapi({ retry: false })`.

---

## Verification Harness & Testing

Run the full deterministic verification harness (ESLint + JSDoc `tsc --noEmit` + offline unit & cassette integration tests):

```bash
npm install
npm run verify
```

Individual commands:

| Command | Purpose |
| :--- | :--- |
| `npm run lint` | Run ESLint across `src`, `test`, `scripts`, and `example` |
| `npm run typecheck` | Run static JSDoc type checking (`tsc --noEmit -p jsconfig.json`) |
| `npm test` | Run deterministic offline unit & cassette-derived integration tests (`node:test`) |
| `npm run test:live` | Opt-in live API smoke test (`MERCAPI_LIVE_TEST=1`, max 1 search + 1 item fetch) |

---

## Project Structure

```text
merumeru-api/
├── src/
│   ├── index.js            # Public entry point
│   ├── mercapi.js          # Mercapi client (5 endpoints + block-avoidance retry)
│   ├── util/
│   │   ├── jwt.js          # Web Crypto ES256 (NIST P-256) DPoP JWT signer
│   │   ├── proxy.js        # Optional undici ProxyAgent adapter
│   │   └── errors.js       # Custom error hierarchy
│   ├── requests/
│   │   └── search.js       # SearchRequestData builder & filter enums
│   └── models/
│       ├── index.js        # Model exports
│       ├── search.js       # SearchResults & SearchResultItem
│       ├── item.js         # Item detail model
│       ├── product.js      # Mercari Shops Product model
│       └── profile.js      # Profile, SellerItem & Items models
├── example/                # 8 runnable examples + minimal CLI
├── test/                   # Unit, cassette-derived integration, and opt-in live smoke tests
├── scripts/verify.mjs      # Deterministic verification harness
└── .github/workflows/ci.yml
```

---

## References & License

### References

This project is a JavaScript (ESM) re-implementation referencing the API design, DPoP signing specification, endpoint parameters, and test fixture structures of:

- **[take-kun/mercapi](https://github.com/take-kun/mercapi)** — Python API for querying and browsing mercari.jp (`MIT License`, Copyright (c) 2022 Take-kun)

See [`NOTICE`](./NOTICE) for full attribution details.

### License

Released under the [MIT License](./LICENSE).

### Disclaimer

`merumeru-api` is an unofficial client library and is not affiliated with, endorsed by, or supported by Mercari, Inc. Please respect Mercari's Terms of Service and keep request rates reasonable.
