# Antigravity & Gemini Reset

开源的 **Antigravity reset 与 Gemini reset 公告追踪器**：集中查看最新已核验公告、距上次重置的时间、受影响模型和历史记录。

[Antigravity 在线版](https://antigravityreset.com/) · [Gemini 在线版](https://antigravityreset.com/gemini-reset) · [English](README.md) · [自部署说明](docs/self-hosting.md)

## 解决什么问题

重置消息散落在社交平台，用户容易错过公告，也容易混淆“计划重置”“已经重置”以及不同产品的额度。本项目保留来源链接，核验公告、区分模型，并展示真实公告时间和历史。

- `/`：Antigravity Reset，展示 Antigravity 的公开重置公告。
- `/gemini-reset`：Gemini Reset，筛选涉及 Gemini 模型的公告，并区分 Antigravity、Gemini App 和 Gemini API 的规则。

**Gemini 公告记录的范围是 Antigravity 内的 Gemini 模型。** 本项目不会替你重置账户、绕过额度限制或读取个人剩余额度。计时器显示距上次公告的时间；统计估计不代表官方重置计划。个人额度以账户内显示为准。

## 包含什么

来源校验、公告分类、模型筛选、幂等入库、重置日历、本地与太平洋时区、英文/简繁中文/西班牙文/日文/韩文/阿拉伯文，以及可选浏览器通知、Telegram 和双重确认邮件提醒。

技术栈：React、TypeScript、Vinext/Vite、Cloudflare Workers、D1 和 Drizzle。保留原应用的社区、价格与赞助模块；支付和通知必须使用自己的凭据。开源版未配置原站的统计 ID、生产资源标识和精选赞助商，不包含线上数据库、私有仓库历史或浏览器登录资料。

## 本地运行

需要 Node.js 22.18+，推荐 24 LTS。测试使用原生 TypeScript 加载和 `node:sqlite`。

```sh
git clone https://github.com/Betagg/antigravity-gemini-reset.git
cd antigravity-gemini-reset
npm ci
cp .env.example .env.local
# 为 .env.local 中的 MONITOR_INGEST_TOKEN 设置自己的随机密钥。
npm run configure:site -- https://reset.your-domain.com
npm run build
node scripts/migrate.mjs
npm run dev -- --port 3107
```

打开 `http://localhost:3107/` 与 `http://localhost:3107/gemini-reset`。迁移命令只初始化新的本地数据库。纯本地试用可以先保留默认域名 `https://reset.example`；正式部署前必须配置自己的域名，避免 canonical、分享卡片、邮件链接和站点地图指向错误地址。

```sh
npm test
npm run typecheck
npm run build
```

部署和采集说明见 [docs/self-hosting.md](docs/self-hosting.md)。**网站上线不会自动启动采集器**；公开代码只包含一个公告种子，不会复制线上完整历史。采集器为可选的旧版实现，需要先验证覆盖范围；持续运行与 Docker 尚未由本次测试验证。

## 参与贡献

欢迎提交公告识别修复、翻译、来源核验、部署和无障碍改进。提交问题时请附公开来源链接，避免上传密钥、个人账户截图或登录资料。详见 [贡献指南](CONTRIBUTING.md)。

代码采用 [MIT 许可证](LICENSE)。第三方字体与资源保留各自许可证，品牌、肖像和公告原文的权利归原权利人所有，详见 [第三方说明](THIRD_PARTY_NOTICES.md)。本项目为独立社区项目，与 Google 无官方关联。
