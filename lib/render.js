// HTML 转义，避免标题里的特殊字符破坏页面
function esc(s) {
  return String(s || "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[c]));
}

/**
 * 生成日报 HTML 页面
 * @param {{date:string, items:Array}} data
 * @returns {string} 完整 HTML
 */
export function renderPage({ date, items }) {
  const list = items
    .map((it, i) => {
      const titleZh = esc(it.title_zh || it.title);
      const summary = esc(it.summary_zh || "");
      const url = esc(it.url || "#");
      const source = esc(it.source || "");
      const heat = it.score ? `<span class="heat">🔥 ${it.score}</span>` : "";
      return `
      <li class="item">
        <div class="idx">${i + 1}</div>
        <div class="body">
          <a class="title" href="${url}" target="_blank" rel="noopener">${titleZh}</a>
          ${summary ? `<p class="summary">${summary}</p>` : ""}
          <div class="meta">
            <span class="source">${source}</span>
            ${heat}
            <a class="readmore" href="${url}" target="_blank" rel="noopener">阅读原文 →</a>
          </div>
        </div>
      </li>`;
    })
    .join("");

  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>AI 日报 · ${esc(date)}</title>
<style>
  :root { --accent:#3b6cff; --bg:#f5f7fb; --card:#fff; --text:#1c2230; --muted:#7a8699; }
  * { box-sizing:border-box; margin:0; padding:0; }
  body { font-family:-apple-system,"PingFang SC","Microsoft YaHei",sans-serif; background:var(--bg); color:var(--text); line-height:1.7; }
  .wrap { max-width:720px; margin:0 auto; padding:32px 18px 64px; }
  header { text-align:center; margin-bottom:28px; }
  header h1 { font-size:26px; letter-spacing:1px; }
  header .date { color:var(--muted); font-size:14px; margin-top:6px; }
  header .desc { color:var(--muted); font-size:13px; margin-top:10px; }
  ul { list-style:none; }
  .item { display:flex; gap:14px; background:var(--card); border-radius:14px; padding:18px; margin-bottom:14px; box-shadow:0 4px 18px rgba(28,34,48,.06); }
  .idx { flex:0 0 32px; height:32px; width:32px; border-radius:50%; background:var(--accent); color:#fff; font-weight:700; display:flex; align-items:center; justify-content:center; font-size:15px; }
  .title { font-size:17px; font-weight:600; color:var(--text); text-decoration:none; }
  .title:hover { color:var(--accent); }
  .summary { color:#3d4658; font-size:14px; margin-top:8px; }
  .meta { margin-top:10px; display:flex; gap:10px; align-items:center; font-size:12px; color:var(--muted); }
  .source { background:#eef2ff; color:var(--accent); padding:2px 8px; border-radius:999px; }
  .heat { color:#e8590c; }
  .readmore { margin-left:auto; color:var(--accent); text-decoration:none; font-weight:600; }
  .readmore:hover { text-decoration:underline; }
  footer { text-align:center; color:var(--muted); font-size:12px; margin-top:32px; }
</style>
</head>
<body>
  <div class="wrap">
    <header>
      <h1>📰 AI 日报</h1>
      <div class="date">${esc(date)}</div>
      <div class="desc">取自 Hacker News 与 AI 媒体的近 24 小时热点，由 AI 精选并摘要</div>
    </header>
    <ul>${list || '<li class="item">今日暂无内容</li>'}</ul>
    <footer>由 ai-daily-news 自动生成</footer>
  </div>
</body>
</html>`;
}
