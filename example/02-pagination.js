// ページネーション（nextPage / prevPage）の例
import { Mercapi, Status } from "../src/index.js";

const client = new Mercapi();

// 1ページ目を取得
const page1 = await client.search("キーボード", {
  status: [Status.STATUS_ON_SALE],
});
console.log(
  `Page 1: ${page1.items.length} 件 (先頭: ${page1.items[0]?.id ?? "なし"})`,
);

// 次のページへ進む
const page2 = await page1.nextPage();
if (!page2) {
  console.log("次のページはありません。");
  process.exit(0);
}
console.log(
  `Page 2: ${page2.items.length} 件 (先頭: ${page2.items[0]?.id ?? "なし"})`,
);

// 前のページへ戻る
const backToPage1 = await page2.prevPage();
if (!backToPage1) {
  console.log("前のページトークンがありません。");
  process.exit(0);
}
console.log(
  `Back to Page 1: ${backToPage1.items.length} 件 (先頭: ${backToPage1.items[0]?.id ?? "なし"})`,
);
