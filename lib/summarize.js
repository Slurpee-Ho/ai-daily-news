const API_BASE = process.env.LLM_BASE_URL || "https://api.deepseek.com";
const API_KEY = process.env.DEEPSEEK_API_KEY || process.env.LLM_API_KEY;
const MODEL = process.env.LLM_MODEL || "deepseek-chat";

/**
 * 调用 LLM 从候选新闻中挑选最热的若干条，并生成中文标题与摘要
 * @param {Array} items 候选新闻列表
 * @param {number} topN 精选条数
 * @returns {Promise<Array>} 带 title_zh / summary_zh 的新闻列表
 */
export async function summarize(items, topN) {
  if (!API_KEY) throw new Error("缺少 DEEPSEEK_API_KEY 环境变量");
  if (!items.length) return [];

  const candidates = items.slice(0, 40);
  const numbered = candidates
    .map((it, i) => `${i + 1}. [${it.source}]${it.score ? " 热度" + it.score : ""} ${it.title}`)
    .join("\n");

  const prompt = `你是资深科技媒体编辑。下面是最近 24 小时的 AI 相关新闻候选（编号、来源、英文/中文标题）：

${numbered}

请从中挑选最重要、最值得关注的 ${topN} 条，为每条写一个简体中文标题和一个 1-2 句的中文摘要。
要求：
- 优先选择影响力大、讨论热度高的事件；
- 摘要要具体，点出关键信息（谁、做了什么、有什么影响）；
- 只返回 JSON，不要任何多余文字。

返回格式：
{"items":[{"index":<对应候选编号>,"title_zh":"中文标题","summary_zh":"中文摘要"}]}`;

  const res = await fetch(`${API_BASE}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${API_KEY}`,
    },
    body: JSON.stringify({
      model: MODEL,
      messages: [{ role: "user", content: prompt }],
      temperature: 0.5,
      response_format: { type: "json_object" },
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`LLM 请求失败: ${res.status} ${errText}`);
  }

  const data = await res.json();
  const content = data.choices?.[0]?.message?.content || "{}";

  let parsed;
  try {
    parsed = JSON.parse(content);
  } catch {
    throw new Error("LLM 返回内容不是合法 JSON: " + content.slice(0, 200));
  }

  const picked = (parsed.items || [])
    .map((x) => {
      const src = candidates[(Number(x.index) || 0) - 1];
      if (!src) return null;
      return {
        ...src,
        title_zh: (x.title_zh || "").trim() || src.title,
        summary_zh: (x.summary_zh || "").trim(),
      };
    })
    .filter(Boolean);

  return picked;
}
