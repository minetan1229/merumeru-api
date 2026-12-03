// 基本的なキーワード検索の例
// 外部プロジェクトでは "merumeru-api" からインポートします
import { Mercapi, SortBy, SortOrder, Status } from "../src/index.js";

const client = new Mercapi();

const results = await client.search("Nintendo Switch", {
  priceMin: 15000,
  priceMax: 35000,
  status: [Status.STATUS_ON_SALE],
  sortBy: SortBy.SORT_PRICE,
  sortOrder: SortOrder.ORDER_ASC,
  exclude: "ジャンク 箱のみ",
});

console.log(`ヒット件数: ${results.meta.numFound} 件`);
console.log(`取得件数: ${results.items.length} 件\n`);

for (const item of results.items.slice(0, 10)) {
  const priceLabel =
    item.realPrice !== null ? `¥${item.realPrice.toLocaleString()}` : "価格未設定";
  console.log(`[${item.id}] ${priceLabel} - ${item.name} (${item.status})`);
}
