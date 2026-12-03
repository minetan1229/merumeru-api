// 商品詳細の取得例（検索結果から fullItem() / ID 指定で client.item(id)）
import { Item, Mercapi, Status } from "../src/index.js";

/**
 * 商品詳細を見やすく表示する
 * @param {Item} item
 */
function printItemDetail(item) {
  console.log(`ID: ${item.id}`);
  console.log(`商品名: ${item.name}`);
  console.log(
    `価格: ${item.price !== null ? `¥${item.price.toLocaleString()}` : "不明"}`,
  );
  console.log(`ステータス: ${item.status}`);
  console.log(`いいね数: ${item.numLikes} / コメント数: ${item.numComments}`);
  console.log(`説明文:\n${item.description.slice(0, 200)}`);

  // オークション情報がある場合は表示
  if (item.auction) {
    console.log("オークション情報:", item.auction);
  }
}

const client = new Mercapi();

// 1. 検索結果から fullItem() で詳細を取得
const results = await client.search("ワイヤレスイヤホン", {
  status: [Status.STATUS_ON_SALE],
});
const standardItem = results.items.find(
  (entry) => entry.itemType !== "ITEM_TYPE_BEYOND",
);

if (standardItem) {
  const detail = await standardItem.fullItem();
  if (detail instanceof Item) {
    console.log("=== 検索結果から fullItem() で取得 ===");
    printItemDetail(detail);
  }
}

// 2. 商品 ID を直接指定して client.item(id) で取得
const itemId = process.argv[2] ?? standardItem?.id;
if (itemId) {
  console.log("\n=== client.item(id) で直接取得 ===");
  const direct = await client.item(itemId);
  if (!direct) {
    console.log(`商品 ${itemId} は見つかりませんでした（削除済みまたは 404）。`);
  } else {
    printItemDetail(direct);
  }
}
