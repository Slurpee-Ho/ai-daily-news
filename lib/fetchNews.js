// AI 相关关键词（英文，用于 Hacker News 和英文源过滤）
const AI_RE_EN =
  /\b(ai|a\.i\.|artificial intelligence|machine learning|deep learning|neural|llm|large language model|gpt|openai|anthropic|claude|gemini|deepseek|mistral|llama|qwen|grok|stable diffusion|midjourney|nvidia|transformer|agent|copilot|diffusion|hugging face|chatgpt|multimodal)\b/i;

// AI 相关关键词（中文，用于中文综合源过滤）
const AI_RE_CN =
  /(人工智能|大模型|大语言模型|生成式|aigc|机器学习|深度学习|神经网络|智能体|多模态|chatgpt|openai|文心|通义|豆包|混元|智谱|月之暗面|kimi|昇腾|英伟达|nvidia|gpt|llm|具身智能)/i;

const AI_RE = new RegExp(`${AI_RE_EN.source}|${AI_RE_CN.source}`, "i");

// RSS 源；aiOnly=true 表示整站都是 AI 内容，无需再过滤
export const RSS_FEEDS = [
  { name: "机器之心", url: "https://www.jiqizhixin.com/rss", aiOnly: true },
  { name: "量子位", url: "https://www.qbitai.com/feed", aiOnly: true },
  { name: "TechCrunch AI", url: "https://techcrunch.com/category/artificial-intelligence/feed/", aiOnly: true },
  { name: "VentureBeat AI", url: "https://venturebeat.com/category/ai/feed/", aiOnly: true },
  { name: "36氪", url: "https://36kr.com/feed", aiOnly: false },
];

const UA = "Mozilla/5.0 (compatible; AIDailyBot/1.0)";

// ---- 极简 RSS / Atom 解析（零依赖） ----
function decodeEntities(s) {
  return s
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCharCode(parseInt(h, 16)))
    .replace(/&amp;/g, "&");
}

// 取 <tag>…</tag> 内容（支持 CDATA）
function pick(block, tag) {
  const re = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tag}>`, "i");
  const m = block.match(re);
  if (!m) return "";
  let v = m[1];
  const c = v.match(/<!\[CDATA\[([\s\S]*?)\]\]>/);
  if (c) v = c[1];
  return decodeEntities(v.trim());
}

// 取链接：Atom 用 <link href="">，RSS 用 <link>url</link>
function pickLink(block) {
  const atom = block.match(/<link[^>]*href=["']([^"']+)["'][^>]*\/?>/i);
  if (atom) return decodeEntities(atom[1].trim());
  return pick(block, "link");
}

function parseFeed(xml, source) {
  const blocks =
    xml.match(/<item(?:\s[^>]*)?>[\s\S]*?<\/item>|<entry(?:\s[^>]*)?>[\s\S]*?<\/entry>/gi) || [];
  return blocks
    .map((block) => {
      const title = pick(block, "title").replace(/\s+/g, " ").trim();
      const url = pickLink(block);
      const time =
        pick(block, "pubDate") ||
        pick(block, "published") ||
        pick(block, "updated") ||
        pick(block, "dc:date");
      return { title, url, source, score: 0, time };
    })
    .filter((it) => it.title && it.url);
}

// ① Hacker News：过去 24 小时的热门 AI 故事（带热度分）
async function fetchHN() {
  const since = Math.floor(Date.now() / 1000) - 24 * 3600;
  const url = `https://hn.algolia.com/api/v1/search?tags=story&numericFilters=created_at_i>${since}&hitsPerPage=100`;
  const res = await fetch(url, { headers: { "User-Agent": UA } });
  if (!res.ok) throw new Error("HTTP " + res.status);
  const data = await res.json();
  return (data.hits || [])
    .filter((h) => h.title && AI_RE.test(h.title))
    .map((h) => ({
      title: h.title,
      url: h.url || `https://news.ycombinator.com/item?id=${h.objectID}`,
      source: "Hacker News",
      score: h.points || 0,
      time: h.created_at || "",
    }));
}

// ② 单个 RSS 源
async function fetchFeed(feed) {
  const res = await fetch(feed.url, { headers: { "User-Agent": UA } });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const xml = await res.text();
  let items = parseFeed(xml, feed.name);
  if (!feed.aiOnly) items = items.filter((it) => AI_RE.test(it.title));
  return items.slice(0, 15);
}

// ③ arXiv 最新 AI 论文
async function fetchArxiv() {
  const q = "cat:cs.AI OR cat:cs.CL OR cat:cs.LG";
  const url = `http://export.arxiv.org/api/query?search_query=${encodeURIComponent(
    q
  )}&sortBy=submittedDate&sortOrder=descending&max_results=12`;
  const res = await fetch(url, { headers: { "User-Agent": UA } });
  if (!res.ok) throw new Error("HTTP " + res.status);
  const xml = await res.text();
  return parseFeed(xml, "arXiv").slice(0, 12);
}

// ④ 微博热搜（非官方接口，尽力而为；只保留 AI 相关词条）
async function fetchWeibo() {
  const res = await fetch("https://weibo.com/ajax/side/hotSearch", {
    headers: { "User-Agent": UA, Referer: "https://weibo.com/" },
  });
  if (!res.ok) throw new Error("HTTP " + res.status);
  const data = await res.json();
  const list = data?.data?.realtime || [];
  return list
    .filter((x) => x.word && AI_RE.test(x.word))
    .map((x) => ({
      title: x.word,
      url: `https://s.weibo.com/weibo?q=${encodeURIComponent("#" + x.word + "#")}`,
      source: "微博热搜",
      score: x.num || 0,
      time: new Date().toISOString(),
    }));
}

// 抓取全部来源并去重
export async function fetchAllNews() {
  const tasks = [
    { label: "Hacker News", fn: fetchHN },
    { label: "微博热搜", fn: fetchWeibo },
    { label: "arXiv", fn: fetchArxiv },
    ...RSS_FEEDS.map((f) => ({ label: f.name, fn: () => fetchFeed(f) })),
  ];

  const results = await Promise.allSettled(tasks.map((t) => t.fn()));
  results.forEach((r, i) => {
    if (r.status === "rejected") {
      console.warn(`[抓取失败] ${tasks[i].label}: ${r.reason?.message || r.reason}`);
    }
  });

  const items = results.filter((r) => r.status === "fulfilled").flatMap((r) => r.value);

  const seen = new Set();
  const deduped = [];
  for (const it of items) {
    const key = it.title.toLowerCase().replace(/\s+/g, " ").trim();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    deduped.push(it);
  }

  // 排序：先按热度分，再按时间
  deduped.sort((a, b) => (b.score || 0) - (a.score || 0) || new Date(b.time) - new Date(a.time));
  return deduped;
}
