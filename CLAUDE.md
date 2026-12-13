# CLAUDE.md

> 本文件记录「AI 日报」项目的背景、结构与维护约定，方便后续维护时快速理解现状。
> 最后更新：2026-12-14

## 一、项目简介

每天自动抓取过去约 24 小时的 **AI 热点新闻**，用 LLM 生成**中文标题 + 摘要**，然后：
1. 生成一个**日报网页**（`docs/` 下）；
2. 通过 **Server酱** 把「摘要 + 日报链接」**推送到微信**。

- 运行环境：**GitHub Actions**（每天 10:00 北京时间自动跑）
- 技术方案：**Node.js，零第三方依赖**（Node 18+ 自带 `fetch`）

## 二、目录结构

```
ai-daily-news/
├── index.js                  # 主流程：抓取 → LLM 摘要 → 生成网页 → 推送
├── lib/
│   ├── fetchNews.js          # 抓取（Hacker News + RSS）与去重
│   ├── summarize.js          # 调 LLM（DeepSeek）生成中文标题/摘要
│   ├── render.js             # 生成日报 HTML
│   └── notify.js             # Server酱微信推送
├── docs/                     # 生成的日报网页（GitHub Pages 从这里发布）
│   ├── index.html            # 最新一期
│   └── YYYY-MM-DD.html       # 每日存档
├── .github/workflows/daily.yml # GitHub Actions 定时任务
├── .env.example              # 环境变量示例
└── CLAUDE.md                 # 本说明
```

## 三、运行流程

`node index.js` 依次执行：
1. **抓取**：Hacker News（过去 24h，按热度过滤 AI 关键词）+ 若干 AI 相关 RSS，去重排序。
2. **精选**：把候选交给 LLM，挑选最重要的 `TOP_N` 条，生成中文标题与 1-2 句摘要。
3. **生成网页**：写入 `docs/YYYY-MM-DD.html` 和 `docs/index.html`。
4. **推送**：通过 Server酱发送标题 + 摘要列表 + 日报链接。

调试用法：
- `node index.js --fetch-only`：只抓取，不调 LLM、不推送（本地快速验证抓取）。
- `node index.js --no-notify`：正常流程但不推送。

## 四、环境变量

| 变量 | 说明 | 是否必需 |
|---|---|---|
| `DEEPSEEK_API_KEY` | DeepSeek API Key，用于生成摘要 | 是（跳过 LLM 时不用） |
| `SERVERCHAN_KEY` | Server酱 SendKey，用于微信推送 | 推送时必需 |
| `SITE_URL` | 日报网页公网地址（推送里的链接） | 建议配置 |
| `TOP_N` | 每天精选条数，默认 8 | 否 |
| `LLM_BASE_URL` | 自定义 LLM 接口，默认 `https://api.deepseek.com` | 否 |
| `LLM_MODEL` | 模型名，默认 `deepseek-chat` | 否 |

## 五、本地运行

```bash
cd ~/Projects/ai-daily-news
cp .env.example .env   # 填入你的 Key
node index.js --fetch-only   # 只测抓取
node index.js                # 完整流程（会推送到微信）
```

> ⚠️ 沙箱说明：在 Trae 的沙箱内执行时，脚本**无法写入 `docs/`**（EPERM）。
> 请在**自己的终端**（或配置沙箱规则允许 `~/Projects`）中运行。

## 六、部署到 GitHub（线上自动运行）

1. 新建仓库，把本项目推上去。
2. 仓库 **Settings → Secrets and variables → Actions**：
   - Secrets 添加 `DEEPSEEK_API_KEY`、`SERVERCHAN_KEY`
   - Variables 添加 `SITE_URL`（如 `https://<用户名>.github.io/<仓库名>`）
3. **Settings → Pages**：Source 选 `Deploy from a branch`，分支选 `main`、目录选 `/docs`。
4. **Settings → Actions → General → Workflow permissions**：勾选 `Read and write permissions`（否则无法提交 `docs`）。
5. 定时任务在 `.github/workflows/daily.yml`（`cron: "0 2 * * *"` = 北京时间 10:00），也可用 `workflow_dispatch` 手动触发。

## 七、维护约定

- 数据源在 [lib/fetchNews.js](lib/fetchNews.js) 的 `RSS_FEEDS` 增删；Hacker News 关键词过滤在 `AI_RE`。
- 摘要提示词在 [lib/summarize.js](lib/summarize.js)。
- 页面样式在 [lib/render.js](lib/render.js)。
- 保持**零依赖**，不要把需要 `npm install` 的包引进来（沙箱 + 简化 CI）。
- 注释与文档用中文。

## 八、已完成工作记录

- [2026-12-14] 搭建项目：完成抓取（HN + RSS）、LLM 中文摘要、日报网页生成、Server酱推送、GitHub Actions 定时与 Pages 发布。
- [2026-12-14] 本地验证抓取流程正常（约 40 条候选）；因 Trae 沙箱限制未能本地写文件/调 LLM，需用户在自己终端或 GitHub Actions 中运行。

## 九、待办 / 可扩展

- [ ] 根据实际使用调整数据源（如加入更多中文源）
- [ ] 日报网页增加「历史存档」列表页
- [ ] 可选：增加更多推送渠道（飞书/邮件）
