// プロキシ利用（createProxyFetch）とカスタム fetch の注入例
// ※ createProxyFetch を使うには optional 依存の undici が必要です: npm install undici
import { createProxyFetch, Mercapi, Status } from "../src/index.js";

const proxyUrl = process.env.PROXY_URL;

// 1. PROXY_URL が設定されている場合は createProxyFetch を使ってプロキシ経由でリクエスト
if (proxyUrl) {
  const proxyFetch = await createProxyFetch(proxyUrl);
  const proxyClient = new Mercapi({ fetch: proxyFetch });

  const results = await proxyClient.search("マグカップ", {
    status: [Status.STATUS_ON_SALE],
  });
  console.log(`[Proxy] 取得件数: ${results.items.length} 件`);
} else {
  console.log("PROXY_URL が未設定のため、プロキシ経由の例をスキップしました。");
  console.log("実行例: PROXY_URL=http://127.0.0.1:8080 node example/06-proxy.js\n");
}

// 2. 任意のカスタム fetch を注入する例（ログ出力＋タイムアウト付与）
/**
 * @param {string} url
 * @param {RequestInit} [init]
 * @returns {Promise<Response>}
 */
async function customFetch(url, init = {}) {
  const startedAt = Date.now();
  const response = await fetch(url, {
    ...init,
    signal: init.signal ?? AbortSignal.timeout(10_000),
  });
  console.log(
    `[customFetch] ${init.method ?? "GET"} ${url} -> ${response.status} (${Date.now() - startedAt}ms)`,
  );
  return response;
}

const customClient = new Mercapi({ fetch: customFetch });
const results = await customClient.search("マグカップ", {
  status: [Status.STATUS_ON_SALE],
});
console.log(`[customFetch] 取得件数: ${results.items.length} 件`);
