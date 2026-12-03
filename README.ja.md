<div align="center">

# merumeru-api

[English](./README.md) | **日本語**

**ランタイム依存ゼロ・軽量な mercari.jp 用 JavaScript (ESM) クライアント**

[![Node.js](https://img.shields.io/badge/Node.js-%3E%3D18-339933?logo=node.js&logoColor=white)](https://nodejs.org/)
[![Dependencies](https://img.shields.io/badge/runtime%20deps-0-brightgreen)](#特徴)
[![Module](https://img.shields.io/badge/module-ESM-F7DF1E?logo=javascript&logoColor=black)](#クイックスタート)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)

*[take-kun/mercapi](https://github.com/take-kun/mercapi) を参考に、Web Crypto API（`ES256` DPoP）と標準 `fetch` で小さくシンプルに実装しています。*

</div>

---

## 目次

- [特徴](#特徴)
- [クイックスタート](#クイックスタート)
- [API 一覧](#api-一覧)
- [お手本集（`example/`）](#お手本集example)
- [プロキシ対応](#プロキシ対応)
- [ブロック回避リトライ方針](#ブロック回避リトライ方針)
- [検証ハーネスとテスト](#検証ハーネスとテスト)
- [ディレクトリ構成](#ディレクトリ構成)
- [参考文献・ライセンス](#参考文献ライセンス)

---

## 特徴

| 項目 | 内容 |
| :--- | :--- |
| **ランタイム依存ゼロ** | 標準 Web Crypto API（`crypto.subtle`）で NIST P-256 `ES256` DPoP JWT を署名し、標準 `fetch` で通信します。 |
| **小さくシンプル** | 純 JS（ESM）＋ JSDoc による静的型チェック（`tsc --noEmit`）。ビルド不要ですぐ動きます。 |
| **主要 5 エンドポイント対応** | `search` / `item` / `product`（メルカリ Shops） / `profile` / `items` と、`nextPage()`・`prevPage()`・`fullItem()` を提供します。 |
| **Null 安全な軽量モデル** | 価格なし商品・オークション情報なし・コメント空などの欠損フィールドでも落ちない安全設計です。 |
| **プロキシ対応ヘルパー** | カスタム `fetch` 注入に加え、必要時のみ `undici` を動的ロードする `createProxyFetch()` を同梱しています。 |
| **ブロック回避リトライ** | ネットワークエラー・`429`・`5xx` のみ控えめに再試行し、**`403` / `404` は一切リトライしません**。 |

---

## クイックスタート

**Node.js 18 以上**が必要です。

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

console.log(`ヒット件数: ${results.meta.numFound} 件`);

for (const item of results.items.slice(0, 5)) {
  console.log(`- [${item.id}] ${item.name} (¥${item.price ?? "価格未設定"})`);
}
```

> **ポイント:** NIST P-256 鍵ペアの生成コストを避けるため、1つの実行プロセス内では `Mercapi` インスタンスを使い回してください。

---

## API 一覧

| メソッド | エンドポイント | 概要 |
| :--- | :--- | :--- |
| `client.search(query, options)` | `POST /v2/entities:search` | キーワード・価格帯・状態・ソート等で検索（`results.nextPage()` / `prevPage()` でページ送り可能）。 |
| `client.item(id)` | `GET /items/get` | 商品詳細（説明・コメント・オークション・出品者情報）を取得。`404` / 削除済み `403` は `null` を返却。 |
| `client.product(productId)` | `GET /v1/marketplaces/shops/products/{id}` | メルカリ Shops 商品（`itemType === "ITEM_TYPE_BEYOND"`）の詳細を取得。 |
| `client.profile(sellerId)` | `GET /users/get_profile` | 出品者プロフィールを取得（`profile.items()` で出品一覧を取得可能）。 |
| `client.items(sellerId, opts)` | `GET /items/get_items` | 指定出品者の出品一覧を取得（`sellerItem.fullItem()` で詳細取得可能）。 |

---

## お手本集（`example/`）

`example/` 配下のスクリプトもすべて検証ハーネス（ESLint + `tsc --noEmit`）のチェック対象です。

| ファイル | 内容 |
| :--- | :--- |
| [`example/01-basic-search.js`](./example/01-basic-search.js) | キーワード検索・価格帯・販売中フィルタ・ソート・除外キーワード |
| [`example/02-pagination.js`](./example/02-pagination.js) | `results.nextPage()` / `page2.prevPage()` によるページ送り |
| [`example/03-item-detail.js`](./example/03-item-detail.js) | 検索結果からの `item.fullItem()` および `client.item(id)` による詳細・オークション情報取得 |
| [`example/04-shop-product.js`](./example/04-shop-product.js) | メルカリ Shops 商品（`ITEM_TYPE_BEYOND`）の `client.product(id)` 取得 |
| [`example/05-seller-profile.js`](./example/05-seller-profile.js) | 出品者プロフィール（`profile(id)`）と出品一覧（`profile.items()`）の取得 |
| [`example/06-proxy.js`](./example/06-proxy.js) | `createProxyFetch()` やカスタム `fetch` によるプロキシ経由アクセス |
| [`example/07-retry-and-errors.js`](./example/07-retry-and-errors.js) | ブロック回避向けリトライ設定と `MercapiHttpError` / `null` のハンドリング |
| [`example/08-cli.js`](./example/08-cli.js) | コマンドラインから検索・詳細・プロフィールを確認できる最小 CLI |

```bash
# 最小 CLI のヘルプ表示
node example/08-cli.js --help
```

---

## プロキシ対応

本体を依存ゼロに保つため、プロキシ機能は利用時のみ `undici` を動的インポートする薄いヘルパー（`createProxyFetch`）として提供しています。

```bash
npm install undici
```

```js
import { Mercapi, createProxyFetch } from "./src/index.js";

const proxyFetch = await createProxyFetch("http://127.0.0.1:8080");
const client = new Mercapi({ fetch: proxyFetch });
```

任意のカスタム `fetch` を直接 `new Mercapi({ fetch: customFetch })` へ渡すこともできます。

---

## ブロック回避リトライ方針

過剰な自動リトライは IP 制限や WAF ブロックを悪化させるため、デフォルトで控えめな設定にしています。

- **リトライ対象**: ネットワークエラー・HTTP `429`（`Retry-After` を尊重）・HTTP `5xx`（デフォルト最大 2 回、指数バックオフ `500ms` → `1000ms`、上限 `5000ms`）。
- **リトライしない**: HTTP `403`・`404` およびその他の `4xx`。
- **無効化する場合**: `new Mercapi({ retry: false })` を指定します。

---

## 検証ハーネスとテスト

ESLint・JSDoc 静的型チェック（`tsc --noEmit`）・オフライン単体／結合テストを一括実行します。

```bash
npm install
npm run verify
```

個別コマンド一覧:

| コマンド | 用途 |
| :--- | :--- |
| `npm run lint` | `src` / `test` / `scripts` / `example` を ESLint でチェック |
| `npm run typecheck` | `tsc --noEmit -p jsconfig.json` による JSDoc 静的型チェック |
| `npm test` | 決定論的なオフライン単体・カセット準拠結合テスト（`node:test`） |
| `npm run test:live` | 手動オプトインの実 API 疎通スモークテスト（`MERCAPI_LIVE_TEST=1`、最大 1 検索＋1 詳細） |

---

## ディレクトリ構成

```text
merumeru-api/
├── src/
│   ├── index.js            # エントリーポイント
│   ├── mercapi.js          # Mercapi クライアント（5 エンドポイント＋ブロック回避リトライ）
│   ├── util/
│   │   ├── jwt.js          # Web Crypto ES256 (NIST P-256) DPoP JWT 署名
│   │   ├── proxy.js        # オプションの undici ProxyAgent アダプタ
│   │   └── errors.js       # カスタムエラー定義
│   ├── requests/
│   │   └── search.js       # 検索リクエストビルダーと定数
│   └── models/
│       ├── index.js        # モデルエクスポート
│       ├── search.js       # SearchResults / SearchResultItem
│       ├── item.js         # Item 詳細モデル
│       ├── product.js      # メルカリ Shops Product モデル
│       └── profile.js      # Profile / SellerItem / Items モデル
├── example/                # 8 本のお手本スクリプト＋最小 CLI
├── test/                   # 単体テスト・カセット準拠結合テスト・実 API スモークテスト
├── scripts/verify.mjs      # 一括検証ハーネス
└── .github/workflows/ci.yml
```

---

## 参考文献・ライセンス

### 参考文献

本プロジェクトは、以下のライブラリの API 設計・DPoP 署名仕様・エンドポイント定義・テスト構造を参考にして JavaScript (ESM) で再実装したものです。

- **[take-kun/mercapi](https://github.com/take-kun/mercapi)** — Python API for querying and browsing mercari.jp（`MIT License`, Copyright (c) 2022 Take-kun）

著作権表記の詳細は [`NOTICE`](./NOTICE) を参照してください。

### ライセンス

[MIT License](./LICENSE) のもとで公開しています。

### 免責事項

`merumeru-api` は非公式のクライアントライブラリであり、株式会社メルカリとは一切関係ありません。利用にあたってはメルカリの利用規約を遵守し、過度なアクセスは控えてください。
