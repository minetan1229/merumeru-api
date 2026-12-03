// ブロック回避リトライ設定とエラーハンドリングの例
import {
  Mercapi,
  MercapiHttpError,
  ParseAPIResponseError,
  Status,
} from "../src/index.js";

// 1. 保守的なリトライ設定（429 / 5xx / ネットワークエラーのみ再試行し、403 / 404 は再試行しない）
const clientWithRetry = new Mercapi({
  retry: {
    maxRetries: 2,
    baseDelayMs: 500,
    maxDelayMs: 5000,
  },
});

// 2. リトライを完全に無効化したい場合
const clientNoRetry = new Mercapi({ retry: false });

// 存在しない商品 ID を取得した場合、例外ではなく null が返る（404 / 削除済み 403）
const missingItem = await clientNoRetry.item("m00000000000");
if (missingItem === null) {
  console.log("商品は見つかりませんでした（404 または削除済み）。");
}

// HTTP エラーや JSON パースエラーのハンドリング
try {
  const results = await clientWithRetry.search("ヘッドホン", {
    status: [Status.STATUS_ON_SALE],
  });
  console.log(`検索成功: ${results.items.length} 件取得`);
} catch (error) {
  if (error instanceof MercapiHttpError) {
    if (error.status === 403) {
      console.error(`アクセス拒否 (403): WAF ブロックの可能性があります (${error.url})`);
    } else if (error.status === 429) {
      console.error(`レート制限超過 (429): 時間をおいて再試行してください (${error.url})`);
    } else {
      console.error(`HTTP エラー (${error.status}): ${error.message}`);
    }
  } else if (error instanceof ParseAPIResponseError) {
    console.error(`レスポンスの JSON パースに失敗しました: ${error.message}`);
  } else {
    throw error;
  }
}
