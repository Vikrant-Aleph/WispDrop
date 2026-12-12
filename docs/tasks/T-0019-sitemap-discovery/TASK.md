# T-0019｜生成的 sitemap.xml 无法被 Google 抓取

- 2026-12-12（Asia/Singapore）｜类型：HTTP/SEO 缺陷修复（轻量）；负责人：主开发 Agent。状态：`ACCEPTED / RELEASED`（负责人 2026-12-12 指示推送并发布新版；实施与本地自检完成；[REVIEW-001](REVIEW-001.md) 有条件通过，[REVIEW-002](REVIEW-002.md) 复审 R-001～R-003 全部 `VERIFIED`；修复提交 `b0f4615`、版本提交 `6c08357`、标签 `v1.12.7` 已推送；GitHub Release、CLI 资产与 GHCR 已回读；未部署、未合并上游；真实爬虫/GSC 与真实反代+TLS 仍为发布后确认边界）。
- 依据：负责人本轮直接指示「自动生成的 sitemap.xml 似乎无法被 Google 抓取」，要求复现、验证根因、在现有授权内针对性修复并回归；随后负责人直接指示「核实独立审查发现的问题，修复真实且属于现有授权范围的缺陷，并保存验证证据」。本记录同时是本任务的持久化载体（沿用 T-0015 的轻量单文件格式），未另建 `SPEC`/`PLAN`/`IMPLEMENTATION`/`PROGRESS` 空壳；动态执行状态与问题生命周期分别由本文件和 [FIXES.md](FIXES.md) 维护。
- 现场：`D:\project\WispDrop`，`master` 与 `origin/master` 同步，HEAD `e4c12e01bbc06a0d122747b18da1493236fb72a9`，开始时工作区干净；无其他 worktree。改动未提交，跨工作区不共享；未提交记录不跨分支/worktree 可见。编号取 [任务索引](../INDEX.md) 当时预分配的「下一个待协调编号」T-0019，已在索引登记，未另起并行编号。2026-12-12 负责人指示推送并发布新版后，候选已提交（`b0f4615`）、版本提交 `6c08357` 与标签 `v1.12.7` 已推送 `origin/master`，详见「发布记录」。
- 候选标识（可重算，修复后）：跟踪差异 `git --no-pager diff --no-color` **24097 字节**，sha256 `d0139167130f3f45292bb341d14a0617877fc5952c2094b430afe1b158036cd1`，`git hash-object` blob `9e1e459cac69757e51cc4089d74731a3ddcf8311`；覆盖 9 个跟踪文件（8 改 1 删：`dev/checks/loopback-start.test.mjs`、`dev/checks/sitemap.test.mjs`、`docs/architecture.md`、`docs/development.md`、`docs/host-your-own.md`、`docs/tasks/INDEX.md`、`public/robots.txt`(D)、`server/server.js`、`server/sitemap.js`）。**排除**记录文件 `TASK.md`、`FIXES.md`、`REVIEW-001.md`、`REVIEW-002.md`（均未跟踪，不进入 `git diff`）。任何跟踪文件的后续改动都须重算并更新此标识；命令见 [FIXES.md](FIXES.md)（R-001 条）。
- 关联：T-0015（新增 `GET /sitemap.xml`，`v1.12.4` 发布）在其记录「未解决问题与风险」中明确留下「`robots.txt` 仍为静态文件，未加 `Sitemap:` 行……是否需要另行决定」；本任务承接该未决项。

## 问题摘要

部署实例的 `GET /sitemap.xml` 本身工作正常，但实例没有任何机制告诉爬虫它存在，因此 Google 从不请求该文件——「自动生成的 sitemap 无法被抓取」在可观察层面成立。

## 复现条件与证据

基线（改动前）：`npm run check` → `0 problem(s)`；`npm run test:check` → `149 pass / 0 fail`；`npm run test:security` → `10 pass / 0 fail`；`node --test dev/checks/loopback-start.test.mjs` → `3 pass / 0 fail`。

Node `24.18.0`、Windows 回环，按[开发说明](../../development.md)启动（临时 `RTC_CONFIG={"iceServers":[]}`、`WS_FALLBACK/ SIGNALING_SERVER/ DEBUG_MODE=false`、`--localhost-only`），端口 34117。

1. **确定复现——无发现通道。** `GET /robots.txt` 返回 200、`text/plain`，正文仅 `User-agent: *` 与 `Disallow:`，无 `Sitemap:` 行；全仓库 `grep -i robots` 只命中文档与 T-0005 历史证据，没有任何代码生成或注入该指令；`public/` 下不存在 `sitemap.xml`，也没有 sitemap index。按 Google 官方文档，sitemap 的发现方式只有 Search Console 提交、Search Console API 和 robots.txt 的 `Sitemap:` 行三种，前两者在仓库之外，故默认部署的 sitemap 是**无人引用的孤儿资源**。
2. **排除「端点本身损坏」。** 同一次运行中 `/sitemap.xml` 返回 200、`application/xml; charset=utf-8`、`Cache-Control: public, max-age=3600`；正文是合法 `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">`，含单条绝对 `<loc>` 与合法的 W3C 日期 `<lastmod>`；HEAD 返回 200 空 body；带 `If-None-Match` 返回 304；`/`、`/config`、`/ice-probe.html`、`/manifest.json` 与未知路径 301 均与改动前一致。故**不是**端点 404/5xx、类型错误、XML 非法或 robots.txt 禁抓。
3. **关联风险（环境相关，本轮未改）。** `<loc>` 的来源由请求 `Host` 与连接协议推导。用原始 socket/自定义头实测：`Host: pairdrop:3000`（nginx `proxy_pass` 未覆盖 Host 的默认行为）得到 `http://pairdrop:3000/`；TLS 由代理终结且未设 `TRUST_PROXY` 时，即便转交了 `X-Forwarded-Proto: https` 仍得到 `http://wispdrop.example.com/`。Google 文档明确「会按 sitemap 中列出的 URL 原样抓取」，这两类来源会让爬虫抓向不可达或不同站点的 URL。该行为已在 [部署文档](../../host-your-own.md) 说明，且已有既有整改手段（转交公开 `Host` + `X-Forwarded-Proto` 并设 `TRUST_PROXY`），实测 `TRUST_PROXY=1` + `X-Forwarded-Proto: https` 时 sitemap 与 robots 均为 `https://wispdrop.example.com`。

## 根因

- **触发条件**：默认部署，且未在 Search Console 提交 sitemap。
- **直接原因**：`robots.txt` 是静态文件，没有绝对 `Sitemap:` 行，实例不向任何爬虫声明 sitemap 位置。
- **根本原因**：T-0015 只实现了 sitemap 的生成，没有实现它的**发现**；发现通道被留在仓库之外，而 `Sitemap:` 行是实例唯一能自力控制的通道。这不是重试、超时或缓存问题，加 sleep、改重试次数或吞异常都无助于此。
- 已证伪的假设：端点损坏（见复现 2）、robots.txt 禁止抓取（`Disallow:` 为空，全站允许）、XML/编码非法（UTF-8 声明与内容一致）、`<lastmod>` 格式非法（纯日期是 Google 接受的 W3C Datetime 形式）。

## 实际修改与影响范围

- [server/sitemap.js](../../../server/sitemap.js)：新增导出 `buildRobotsTxt(origin)`，输出 `User-agent: *`、`Disallow:`，并在来源可用时追加绝对行 `Sitemap: <origin>/sitemap.xml`；来源为 `null` 时只返回策略行。`origin` 只能取自 `resolveSitemapOrigin`（`parseRequestHost` 限定为 ASCII 主机字符），因此不会把空白或换行注入该文件。
- [server/server.js](../../../server/server.js)：在 `express.static` **之前**注册 `GET /robots.txt`，复用 `resolveSitemapOrigin(req, conf.trustProxy)` 与 sitemap 使用同一来源；`text/plain; charset=utf-8`、`Cache-Control: public, max-age=0`（保留原静态文件的 freshness 与按主机可缓存性），`res.send` 自带 ETag 以支持条件请求。非法 `Host` 仍返回 **200 + 策略行**（不含 `Sitemap:`），因为 robots.txt 的 4xx/5xx 会改变整站抓取语义。
- 删除 `public/robots.txt`：内容已由上面的路由生成，保留静态文件会形成第二处事实来源，并在静态托管场景下悄悄覆盖生成内容。仓库内无其他文件引用它（`check-project` 只校验对 `public/` 的引用，service worker 预缓存清单不含该文件）。
- [docs/architecture.md](../../architecture.md)、[docs/development.md](../../development.md)、[docs/host-your-own.md](../../host-your-own.md)：记录 `/robots.txt` 的生成契约、「来源不可用仍返回策略」的边界、本地验证项，以及「同两条代理头既决定可发现也决定可抓取」。
- 行为兼容：`/sitemap.xml`、静态资源、`/config`、`/ip`、未知路径 301 与 WS 信令均未改动；`User-agent: *` / `Disallow:` 语义不变，仅新增一行 sitemap 声明。回滚方式：恢复 `public/robots.txt` 并删除该路由即可回到改动前行为。

## 回归测试与验证结果

新增测试先行编写并确认**改动前失败**：
- `node --test dev/checks/sitemap.test.mjs` → 改动前 `SyntaxError: does not provide an export named 'buildRobotsTxt'`（0 pass / 1 fail）；改动后 `9 pass / 0 fail`。
- `node --test dev/checks/loopback-start.test.mjs` → 改动前 3 个用例全部因 `actual: 'User-agent: *\r\nDisallow:\r\n'` 缺少 `Sitemap:` 行失败；改动后 `3 pass / 0 fail`。断言针对可观察行为：状态 200、`text/plain; charset=utf-8`、`User-agent: *`、`Disallow:`、以及与该实例端口一致的绝对 `Sitemap: http://127.0.0.1:<port>/sitemap.xml`。

改动后完整门禁（Node `24.18.0`、Windows、仅回环、无外网）：
- `npm run check` → `Checked 31 JS files, 56 JSON files, 170 asset references and 114 i18n bindings; 0 problem(s).`
- `npm run test:check` → `151 pass / 0 fail`（基线 149，新增 2 条 robots 单测）。
- `npm run test:security` → `10 pass / 0 fail`（需已装依赖，本机存在 `node_modules`）。
- `node --test dev/checks/loopback-start.test.mjs` → `3 pass / 0 fail`。

改动后手工 HTTP 探针（真实入口，原始 socket 与 HTTP 客户端）：
- `/robots.txt` 200，正文 `User-agent: *` / `Disallow:` / `Sitemap: http://127.0.0.1:34119/sitemap.xml`；`Cache-Control: public, max-age=0`；带 ETag 的条件请求返回 304。
- `TRUST_PROXY=1` + `X-Forwarded-Proto: https`：robots 与 sitemap 同为 `https://wispdrop.example.com`，两者来源一致。
- 原始 socket 发送 `Host: bad host`、`Host: //evil.example`、无 `Host`：`/robots.txt` 均 200 且只含策略行；`/sitemap.xml` 仍 400 `Invalid Host header`（保持不变）。
- 伪造 `X-Forwarded-Proto: https` 而 `TRUST_PROXY=0`：robot 仍写 `http://`，即未放宽既有的可信代理门禁。

## 审查后修复轮（对应 REVIEW-001）

- 原始审查 [REVIEW-001.md](REVIEW-001.md) 保留不变：结论「有条件通过」，无 P0/P1/P2，3 项 P3。逐项核实与修复记录见 [FIXES.md](FIXES.md)，全部标为 `FIXED_PENDING_REVIEW`，未标 `VERIFIED`。
- **R-001（记录）**：本文件补入候选差异哈希与排除声明，见上方「候选标识」。
- **R-002（覆盖）**：[dev/checks/loopback-start.test.mjs](../../../dev/checks/loopback-start.test.mjs) 新增原始 socket 负例——`Host: bad host` 时 `/robots.txt` 必须 200 且仅策略行、`/sitemap.xml` 必须 400。变异实验（临时副本，已删除）：把路由改成对不可用 Host 返回 400 → `3 pass / 0 fail` 变 `0 pass / 3 fail`；把路由移到静态中间件之后并放入同名 `public/robots.txt` → `0 pass / 3 fail`；未改代码 + 同名静态文件 → `3 pass / 0 fail`，即生成路由确实优先。
- **R-003（文档）**：[docs/host-your-own.md](../../host-your-own.md) 两个 Apache 示例补 `ProxyPreserveHost On`（443 另加 `RequestHeader set X-Forwarded-Proto "https"`）与说明段；依据 Apache 官方文档确认 `ProxyPreserveHost` 默认 `Off`。未在真实 Apache 环境验证。
- 重申门禁（修复后复跑）：`npm run check` → 0 problem；`npm run test:check` → `151 pass / 0 fail`；`npm run test:security` → `10 pass / 0 fail`；`node --test dev/checks/loopback-start.test.mjs` → `3 pass / 0 fail`。候选的服务端代码在本轮**未改动**（`server/server.js` +16、`server/sitemap.js` +17，与 round 1 相同），变更集中在测试与文档。

## 复审轮（对应 REVIEW-002）

- [REVIEW-002.md](REVIEW-002.md)（2026-12-12，第 2 轮独立只读复审）：R-001～R-003 全部 `VERIFIED`；无 P0/P1/P2，无新增问题（无 R-004）；**发现项审查循环结束**。
- 复核候选标识与记录一致（24097 字节 / sha256 `d0139167…` / blob `9e1e459c…`）；服务端代码与第 1 轮逐字一致，变化仅在测试、部署文档、索引状态与记录。
- 门禁复跑：`npm run check` 0 问题；`npm run test:check` 151/151；`npm run test:security` 10/10；`node --test dev/checks/loopback-start.test.mjs` 3/3。R-002 另有独立变异实验：不可用 Host 改 400 → 0/3 失败；删除生成路由并保留静态文件 → 0/3 失败；对照 3/3 通过。
- 仍待负责人：REVIEW-001 §10 的 GSC/真实代理确认、真实 Apache/Docker/反代验证、`loopback-start.test.mjs` 接入 CI 的授权、`docs/tasks/INDEX.md` 状态同步；详见 [REVIEW-002](REVIEW-002.md) §6–§8。

## 发布记录（v1.12.7）

- 授权：负责人 2026-12-12 直接指示「先推送并发一个新版」；此前记录中的未提交候选、审查条件与发布边界据此处理。该授权只覆盖本次提交、推送与发布，不等同于真实 Googlebot/GSC、真实反代+TLS、真实 Apache 或 Docker 运行时已验证。
- 提交：修复提交 `b0f4615`（`fix(T-0019): advertise the generated sitemap through robots.txt`）、版本提交 `6c08357`（`chore(release): 1.12.7`，仅 `package.json` / `package-lock.json` 3 行）。推送后 `master` 与 `origin/master` 均为 `6c08357`。
- 标签：annotated `v1.12.7`（标签对象 `368966b99f1ade6df22b5fec18285f587233e752`，指向 `6c08357`），已推送。
- 发布前门禁（在发布候选上复跑）：`npm run check` → 0 problem；`npm run test:check` → `151 pass / 0 fail`；`npm run test:security` → `10 pass / 0 fail`；`node --test dev/checks/loopback-start.test.mjs` → `3 pass / 0 fail`。
- GitHub Release：<https://github.com/Vikrant-Aleph/WispDrop/releases/tag/v1.12.7>，非草稿、非预发布；资产 `wispdrop-cli.zip`（26,444 B）。
- 产物溯源：下载资产读取 `SOURCE`：`Release tag: v1.12.7`、`Commit: 6c0835748ecd2f6f0397f68fa3a413fef310be28`，与发布提交一致。
- GHCR：`v1.12.7` 与 `latest` 匿名 manifest 均 HTTP 200，digest `sha256:6eb352587684d7d1f77d8879a99d4e09520e2977229a357da4cdcbe2243ca110`（OCI index，linux/amd64、linux/arm64）。
- 工作流回读：Engineering checks（master push）、Security integration checks（master push）、Docker Image CI（master push）、Zip Release（tag）、GHCR Image CI（tag）均 `completed / success`。
- 未部署公网服务；未合并上游；未改动或复用旧标签。
- 发布后确认边界：真实 Googlebot/GSC 的抓取与收录、真实反向代理 + TLS 与 `TRUST_PROXY`、真实 Apache 示例、Docker 运行时与容器启动。本发布只证明「sitemap 现在可被发现」，不证明 Google 已抓取或收录。

## 未验证事项与剩余风险

- **未验证**：没有真实 Googlebot、Google Search Console 或第三方 sitemap 校验器的抓取结果；没有在真实反向代理 + TLS 下端到端验证；未在本机构建或运行 Docker 镜像（仅回读 CI 镜像 manifest）；未在真实 Apache 环境验证示例；未访问外网；未部署公网服务。发布状态见「发布记录」。因此本修复只能证明「sitemap 现在可被爬虫发现」，不能证明「Google 已抓取或已收录」。
- **待确认（负责人）**：① 该实例是否已在 Search Console 提交过 sitemap，以及当时 GSC 报出的具体错误文案——这决定用户遇到的到底是「未发现」还是「已发现但 `<loc>` 不可达」；② 实际反代是否转交了公开 `Host` 与 `X-Forwarded-Proto`，是否设置了与跳数一致的 `TRUST_PROXY`。若为后者，本修复只解决发现，还需按[部署文档](../../host-your-own.md)修正代理头，否则爬虫会被引向 `http://` 或内部 `host:port`。③ 是否授权把 `dev/checks/loopback-start.test.mjs` 接入 CI（目前不在任何 npm 脚本或工作流中，属「对外验证单列授权」范围，本轮未改 `.github/workflows`）。④ 是否处理 [FIXES.md](FIXES.md) 记录的审查范围外文档观察 O-001（Apache 示例 `ProxyPass ... https://127.0.0.1:3000/` 与纯 HTTP 上游不符）与 O-002（`Redirect permanent` 指向回环上游）。
- **剩余风险**：① `robots.txt` 由静态文件改为按请求生成，若有人把 `public/` 单独托管在静态空间而不跑 Node 服务，该目录下将不再有 robots.txt（本仓库未记录这种部署方式，Docker/Node/nginx 反代均经过服务端）；② 该端点按 `Host` 变化，经共享缓存时必须按主机分键，现已显式声明 `max-age=0` 以降低风险；③ 「来源不符」的部署仍会写出错误来源，代码侧只做校验与回退，不猜测公网域名；④ 抓取与收录仍有外部延迟，且 sitemap 只声明站点根；⑤ 「同名静态资源遮蔽」只在一次性变异实验中验证，未常驻测试（向被跟踪的 `public/` 写入文件会污染工作区，见 [FIXES.md](FIXES.md)（R-002 条））。

## 归档后补充：负责人确认（2026-12-12，归档与 `v1.12.7` 发布之后追加）

- **实例侧外部确认已完成**：负责人本轮确认上文「待确认（负责人）」①② 与本记录「发布后确认边界」所述实例侧信息已核实完毕。本节据此关闭该项；上文与第 3、69、82、87 行的历史表述以本节为准，**原文保留不改写**（它们描述的是发布当时的真实状态）。
- **根因范围修正**：负责人明确指出，Search Console 呈现的问题**不止**由 `robots.txt` 缺少 sitemap 声明造成。本任务只修复「部署实例未向爬虫声明 sitemap 位置」这一条通道，其余原因未在本任务调查、也未验证，故：
  - 本次 `v1.12.7` 发布**不得**被表述为该 GSC 症状的完整修复；
  - 本任务记录的「根因」一节只对发现通道成立，不外推到整个 Search Console 现象。
- **后续归属**：负责人表示由下一步开发计划继续优化。因此本任务维持 `ACCEPTED / RELEASED` 与归档状态，**不重开**、不新增 `R` 编号、不在本目录追加新实施报告；若后续需要来源契约、索引或 robots/sitemap 相关代码变更，应由负责人分配新任务编号（[索引](../INDEX.md)记录的下一待协调编号为 T-0020）。
- **③④ 归档不实施（负责人 2026-12-12 指示「那两项也归档」）**：
  - ③ `dev/checks/loopback-start.test.mjs` **不**接入 CI；`.github/workflows` 保持原样。该测试保留在仓库中，按需手工执行（`node --test dev/checks/loopback-start.test.mjs`）。
  - ④ O-001（Apache 443 vhost `ProxyPass ... https://127.0.0.1:3000/` 与纯 HTTP 上游不符）与 O-002（`Redirect permanent / https://127.0.0.1:3000/` 指向回环上游）**保持原样**，不在本任务修正。
  - 两项均记为 `DEFERRED`，依据、授权与解除条件见 [FIXES.md](FIXES.md)「归档决定（负责人，2026-12-12）」。
- **证据边界**：本节记录的是负责人口头确认与范围修正，**没有**附加主开发新增的独立验证证据（例如 Search Console 的具体错误文案、真实反代 + TLS 的实测输出）。它们仍是内部记录之外的负责人侧信息。
- **未复跑门禁**：本轮只改本记录，未改任何代码或测试；且工作区同时存在其他任务的未提交改动（`public/`、`dev/checks/` 等 9 个文件），为避免把他人进行中的改动计入本任务证据，未复跑 `npm run check` / `test:check`。
