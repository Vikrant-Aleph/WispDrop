# T-0015｜部署站点自动提供 sitemap.xml

- 2026-12-10（Asia/Shanghai）｜类型：HTTP/SEO 局部增强（轻量）；负责人：主开发 Agent。状态：`DONE`（实施及本地自检结束，原地归档；未安排独立审查或正式验收）。集成：本地与 `origin/master`；`NOT_RELEASED`。
- 需求：确认部署实例是否会自动生成 `sitemap.xml`，不会则按最小改动补上。依据为负责人本轮直接指示；同轮授权并鼓励把每一处已验证的改动推送到 WispDrop 的 `origin/master`，不包含打标签、发布或部署。仓库内原先没有 sitemap 生成逻辑或站点域名配置，只有静态 `public/robots.txt`。
- 基准：`f16d45248a1b8b72598763907be105698fcb4457`（`master`，与 `origin/master` 同步）。功能候选：`9d7d86720d96904e8087ca571b433684ec7a9e56`；本文档所在的文档提交紧随其后。工作区：`D:\project\WispDrop`，无其他 worktree；未提交记录不跨工作区共享。

## 修改目标

任意域名下部署的实例都能直接请求 `/sitemap.xml` 得到含绝对 URL 的 sitemap，且不需要构建步骤、静态域名配置或新增环境变量。

## 实际修改与影响范围

- 新增 [server/sitemap.js](../../../server/sitemap.js)：`parseRequestHost` 只接受能解析为独立 origin 的 `Host`（域名、IPv4、`[IPv6]`、可选端口，长度 ≤255），拒绝路径、用户信息、查询、片段等；`resolveSitemapOrigin` 使用连接协议，仅当 `TRUST_PROXY` > 0 时读取第一个 `X-Forwarded-Proto`（与 `getClientIp` 的信任边界一致）；`buildSitemap` 输出仅含站点根 `/` 的单条 `<url>`，值经 XML 转义。
- [server/server.js](../../../server/server.js)：在通配 301 之前新增 `GET /sitemap.xml`；`lastmod` 取 `public/index.html` 的修改日期，仅在启动时读取一次，读取失败时省略该字段并告警；非法 `Host` 返回 400；成功响应 `application/xml; charset=utf-8`、`Cache-Control: public, max-age=3600`。静态文件、`/config`、`/ip`、未知路径 301 与 WS 信令行为不变。
- 新增 [dev/checks/sitemap.test.mjs](../../../dev/checks/sitemap.test.mjs) 并加入 `npm run test:check`：[loopback-start.test.mjs](../../../dev/checks/loopback-start.test.mjs) 增加真实 Node 入口的 `/sitemap.xml` HTTP 断言。
- [dev/nginx/default.conf](../../../dev/nginx/default.conf) 与 [docs/host-your-own.md](../../host-your-own.md) 的 nginx 示例增加 `proxy_set_header Host $http_host;` 与 `proxy_set_header X-Forwarded-Proto $scheme;`；[docs/architecture.md](../../architecture.md)、[docs/development.md](../../development.md) 同步入口、来源边界与本地验证说明。

## 验证结果（Node `24.18.0`，Windows，仅回环，无外部网络）

- `npm run check`：通过；`Checked 31 JS files, 56 JSON files, 169 asset references and 111 i18n bindings; 0 problem(s).`
- `npm run test:check`：通过；`tests 141 / pass 141 / fail 0`（含新增 7 条 sitemap 单测）。
- `node --test dev/checks/loopback-start.test.mjs`：通过；`tests 3 / pass 3 / fail 0`，其中包含真实入口下 `/sitemap.xml` 的 200、`application/xml; charset=utf-8`、`<loc>http://127.0.0.1:<port>/</loc>` 与 `<lastmod>` 断言。
- 独立 HTTP 探针（临时脚本，未入库；服务以 `--localhost-only` 与 `TRUST_PROXY=1` 启动）实际结果：可信代理转交 `Host` + `X-Forwarded-Proto: https` 时为 `https://wispdrop.example.com/`；仅转交 `Host` 时为 `http://…`；非法 `Host` 为 400；未知路径仍 301 到 `/`；`/` 仍返回 WispDrop 页面；`TRUST_PROXY=0` 时伪造 `X-Forwarded-Proto` 被忽略。
- 未执行：Docker/Compose 与 nginx 配置重载、真实反向代理/TLS、公网爬虫或 Search Console、托管 CI、打标签或发布。`dev/nginx/default.conf` 的改动只做了人工核对，未在容器中加载。

## 未解决问题与风险

- 反向代理若改写了 Host 且未按上述说明转交公开 Host/协议，sitemap 会写出内部 `host:port` 与 `http` 来源；这属于部署配置，代码侧只做校验与回退，不猜测公网域名。
- sitemap 只声明站点根；`ice-probe.html` 为诊断页，未纳入。`robots.txt` 仍为静态文件，未加 `Sitemap:` 行（需要绝对 URL，且会改变现有静态文件行为），是否需要另行决定。
- 采用按请求生成而非启动时写文件：新增/更换域名后无需重启即可返回对应来源；代价是每个请求都要做一次 `Host` 解析与字符串拼接，未做缓存（量级可忽略）。`lastmod` 是 `index.html` 的 mtime，镜像构建/解包时间会体现在这里。
- 若未来在 `public/` 放置静态 `sitemap.xml`，它会覆盖该路由；这是 Express 静态中间件顺序的既有语义，未额外拦截。
