// 出品者プロフィールと出品一覧の取得例
import { Mercapi, Status } from "../src/index.js";

const client = new Mercapi();

// 引数で出品者 ID が指定されていない場合は、検索結果から1件取得する
let sellerId = process.argv[2];
if (!sellerId) {
  const results = await client.search("文庫本", {
    status: [Status.STATUS_ON_SALE],
  });
  sellerId = results.items.find((item) => item.sellerId)?.sellerId ?? undefined;
}

if (!sellerId) {
  console.log("出品者 ID を取得できませんでした。引数で sellerId を指定してください。");
  process.exit(0);
}

const profile = await client.profile(sellerId);
if (!profile) {
  console.log(`出品者 ${sellerId} は見つかりませんでした（404）。`);
  process.exit(0);
}

console.log(`出品者名: ${profile.name} (ID: ${profile.id})`);
console.log(`出品数: ${profile.numSellItems} / 評価数: ${profile.numRatings}`);
if (profile.introduction) {
  console.log(`自己紹介: ${profile.introduction.slice(0, 120)}`);
}

// 出品者の商品一覧を取得
const listings = await profile.items();
if (!listings) {
  console.log("出品一覧を取得できませんでした。");
  process.exit(0);
}

console.log(`\n出品一覧 (${listings.items.length} 件):`);
for (const item of listings.items.slice(0, 10)) {
  const priceLabel =
    item.price !== null ? `¥${item.price.toLocaleString()}` : "不明";
  console.log(`- [${item.id}] ${priceLabel} ${item.name} (${item.status})`);
}
