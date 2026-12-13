/**
 * 通过 Server酱（sct.ftqq.com）推送到微信
 * @param {{key:string, title:string, body:string, url?:string}} opts
 */
export async function pushServerChan({ key, title, body, url }) {
  if (!key) throw new Error("缺少 SERVERCHAN_KEY 环境变量");

  const desp = url ? `${body}\n\n[👉 查看完整日报](${url})` : body;

  const res = await fetch(`https://sctapi.ftqq.com/${key}.send`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ title, desp }),
  });

  const data = await res.json().catch(() => ({}));
  if (data.code !== 0) {
    throw new Error("Server酱推送失败: " + JSON.stringify(data));
  }
  return data;
}
