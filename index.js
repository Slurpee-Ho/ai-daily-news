import fs from "node:fs";
import path from "node:path";
import { fetchAllNews } from "./lib/fetchNews.js";
import { summarize } from "./lib/summarize.js";
import { renderPage } from "./lib/render.js";
import { pushServerChan } from "./lib/notify.js";

const args = new Set(process.argv.slice(2));
const fetchOnly = args.has("--fetch-only"); // 只抓取，不调 LLM、不推送（用于本地调试）
const noNotify = fetchOnly || args.has("--no-notify");

const TOP_N = Number(process.env.TOP_N || 8);

// 取北京时间的 YYYY-MM-DD
function todayStr() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

async function main() {
  const date = todayStr();
  console.log(`===== AI 日报 ${date} =====`);

  console.log("① 抓取新闻...");
  const items = await fetchAllNews();
  console.log(`   候选 ${items.length} 条`);

  console.log(fetchOnly ? "② 跳过 LLM（--fetch-only）" : "② 调用 LLM 生成中文摘要...");
  const picked = fetchOnly
    ? items.slice(0, TOP_N).map((it) => ({ ...it, title_zh: it.title, summary_zh: "" }))
    : await summarize(items, TOP_N);
  console.log(`   精选 ${picked.length} 条`);

  // 生成网页：docs/YYYY-MM-DD.html（存档）与 docs/index.html（最新）
  const docsDir = path.resolve("docs");
  fs.mkdirSync(docsDir, { recursive: true });
  const html = renderPage({ date, items: picked });
  fs.writeFileSync(path.join(docsDir, `${date}.html`), html);
  fs.writeFileSync(path.join(docsDir, "index.html"), html);
  console.log(`③ 已生成 docs/${date}.html`);

  // 推送到微信
  const siteUrl = (process.env.SITE_URL || "").replace(/\/$/, "");
  const pageUrl = siteUrl ? `${siteUrl}/${date}.html` : "";
  const key = process.env.SERVERCHAN_KEY;

  if (noNotify || !key) {
    console.log(`④ 跳过推送（${fetchOnly ? "--fetch-only" : "未配置 SERVERCHAN_KEY"}）`);
  } else {
    console.log("④ 推送到微信...");
    const body = picked
      .map((it, i) => `${i + 1}. **${it.title_zh}**\n${it.summary_zh || ""}`)
      .join("\n\n");
    await pushServerChan({ key, title: `AI 日报 · ${date}`, body, url: pageUrl });
    console.log("   推送成功 ✅");
  }

  console.log("===== 完成 =====");
}

main().catch((e) => {
  console.error("出错:", e);
  process.exit(1);
});
