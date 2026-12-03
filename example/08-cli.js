#!/usr/bin/env node
// ゼロ依存のミニマル CLI ツール例
import { Mercapi, MercapiHttpError, Status } from "../src/index.js";

const USAGE = `Usage:
  node example/08-cli.js search <keyword> [--limit=5] [--on-sale]
  node example/08-cli.js item <itemId>
  node example/08-cli.js profile <sellerId>

Options:
  --limit=<n>   Number of search results to display (default: 5)
  --on-sale     Filter to on-sale listings only
  -h, --help    Show this help message`;

/**
 * コマンドライン引数をパースする
 * @param {string[]} args
 */
function parseSearchArgs(args) {
  let limit = 5;
  let onSale = false;
  /** @type {string[]} */
  const positional = [];

  for (const arg of args) {
    if (arg === "--on-sale") {
      onSale = true;
    } else if (arg.startsWith("--limit=")) {
      const parsed = Number(arg.slice("--limit=".length));
      if (!Number.isInteger(parsed) || parsed <= 0) {
        throw new Error(`Invalid --limit value: ${arg}`);
      }
      limit = parsed;
    } else if (arg.startsWith("-")) {
      throw new Error(`Unknown option: ${arg}`);
    } else {
      positional.push(arg);
    }
  }

  return { keyword: positional.join(" ").trim(), limit, onSale };
}

/**
 * メイン処理
 */
async function main() {
  const args = process.argv.slice(2);
  if (args.length === 0 || args.includes("-h") || args.includes("--help")) {
    console.log(USAGE);
    return;
  }

  const [command, ...rest] = args;
  const client = new Mercapi();

  if (command === "search") {
    const { keyword, limit, onSale } = parseSearchArgs(rest);
    if (!keyword) {
      console.error("Error: <keyword> is required.\n");
      console.log(USAGE);
      process.exitCode = 1;
      return;
    }

    const results = await client.search(keyword, {
      status: onSale ? [Status.STATUS_ON_SALE] : [],
    });
    console.log(`Found ${results.meta.numFound} items (showing up to ${limit}):`);
    for (const item of results.items.slice(0, limit)) {
      const price =
        item.realPrice !== null ? `¥${item.realPrice.toLocaleString()}` : "N/A";
      console.log(`- [${item.id}] ${price} | ${item.name} (${item.status})`);
    }
    return;
  }

  if (command === "item") {
    const itemId = rest[0];
    if (!itemId) {
      console.error("Error: <itemId> is required.\n");
      console.log(USAGE);
      process.exitCode = 1;
      return;
    }

    const item = await client.item(itemId);
    if (!item) {
      console.log(`Item not found: ${itemId}`);
      return;
    }

    console.log(`ID: ${item.id}`);
    console.log(`Name: ${item.name}`);
    console.log(
      `Price: ${item.price !== null ? `¥${item.price.toLocaleString()}` : "N/A"}`,
    );
    console.log(`Status: ${item.status}`);
    console.log(`Likes: ${item.numLikes} | Comments: ${item.numComments}`);
    if (item.description) {
      console.log(`\n${item.description}`);
    }
    return;
  }

  if (command === "profile") {
    const sellerId = rest[0];
    if (!sellerId) {
      console.error("Error: <sellerId> is required.\n");
      console.log(USAGE);
      process.exitCode = 1;
      return;
    }

    const profile = await client.profile(sellerId);
    if (!profile) {
      console.log(`Profile not found: ${sellerId}`);
      return;
    }

    console.log(`Seller: ${profile.name} (ID: ${profile.id})`);
    console.log(`Items: ${profile.numSellItems} | Ratings: ${profile.numRatings}`);
    if (profile.introduction) {
      console.log(`\n${profile.introduction}`);
    }
    return;
  }

  console.error(`Unknown command: ${command}\n`);
  console.log(USAGE);
  process.exitCode = 1;
}

main().catch((error) => {
  if (error instanceof MercapiHttpError) {
    console.error(`HTTP ${error.status}: ${error.message}`);
  } else {
    console.error(error instanceof Error ? error.message : String(error));
  }
  process.exitCode = 1;
});
