// メルカリShops 商品（ITEM_TYPE_BEYOND）の取得例
import { Mercapi, Status } from "../src/index.js";

const client = new Mercapi();

// 引数で商品 ID が指定されていない場合は、検索結果から Shops 商品を1件探す
let productId = process.argv[2];
if (!productId) {
  const results = await client.search("コーヒー豆", {
    status: [Status.STATUS_ON_SALE],
  });
  const shopItem = results.items.find(
    (entry) => entry.itemType === "ITEM_TYPE_BEYOND",
  );
  productId = shopItem?.id;
}

if (!productId) {
  console.log("メルカリShops 商品が見つかりませんでした。商品 ID を引数で指定してください。");
  process.exit(0);
}

const product = await client.product(productId);
if (!product) {
  console.log(`Shops 商品 ${productId} は見つかりませんでした（404）。`);
  process.exit(0);
}

console.log(`商品名: ${product.displayName || product.name}`);
console.log(
  `価格: ${product.price !== null ? `¥${product.price.toLocaleString()}` : "不明"}`,
);
console.log("ショップ詳細:", product.productDetail?.shop ?? "情報なし");
