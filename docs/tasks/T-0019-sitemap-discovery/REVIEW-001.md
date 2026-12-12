# REVIEW-001｜T-0019 生成 sitemap 的发现通道修复

- 任务：T-0019（轻量；单一 `TASK.md` 记录，无 `SPEC`/`PLAN`/`IMPLEMENTATION`，符合 [PROTOCOL](../PROTOCOL.md#选择记录规模) 的轻量记录规模，不构成实施报告缺口）。
- 审查轮次：第 1 轮独立只读审查（本任务首份 `REVIEW`）。
- 日期：2026-12-12（Asia/Singapore）。
- 审查对象：[TASK.md](TASK.md) 及其声明的未提交候选代码。
- 结论：**有条件通过**（代码、回归与文档在本轮可验证范围内通过；无 P0/P1/P2，3 项 P3；任务级验收待下列条件满足）。

## 1. 基准与候选状态

| 项 | 值 |
| --- | --- |
| 工作区 | `D:\project\WispDrop`（唯一 worktree；无其他 worktree） |
| 分支 / 基准 | `master`，跟踪 `origin/master`，无 ahead/behind；HEAD `e4c12e01bbc06a0d122747b18da1493236fb72a9` |
| 候选 | **未提交**工作区改动：9 个跟踪文件（8 改 1 删）+ 1 个未跟踪任务记录；无暂存、无提交 |
| 跟踪差异标识 | `git --no-pager diff --no-color` 原始输出 19736 字节，sha256 `3bdc56e18415fd18bd03de4c37a76068759579bc08312390f612e054e36022f2`，`git hash-object --stdin` = `01818d14a353686985e5f352a1c6bc3f2437b3a0` |
| 未跟踪记录 | `docs/tasks/T-0019-sitemap-discovery/TASK.md`（9819 字节，sha256 `6869ce427c2616b237e05c412d98054c68ec0a3cc54c08c840dcb5ee8df856b1`） |
| 本报告 | `REVIEW-001.md` 为本次审查新增的未跟踪文件，**不计入**上述摘要；审查期间未修改任何业务源码或既有记录 |

跟踪差异（`git status --short --untracked-files=all`，逐字核对）：

```
 M dev/checks/loopback-start.test.mjs
 M dev/checks/sitemap.test.mjs
 M docs/architecture.md
 M docs/development.md
 M docs/host-your-own.md
 M docs/tasks/INDEX.md
 D public/robots.txt
 M server/server.js
 M server/sitemap.js
?? docs/tasks/T-0019-sitemap-discovery/TASK.md
```

**记录与实物一致性**：`TASK.md`「实际修改与影响范围」（第 31–35 行）与回归测试（第 39–53 行）列出的文件，与上述真实差异逐项吻合；`docs/tasks/INDEX.md:12` 的登记亦在差异内。任务记录未把计划写成已完成：其状态保持 `IMPLEMENTED / SELF-CHECKED`，未宣称审查、验收、合并或发布，也未宣称真实爬虫验证，与事实一致。未发现把更高编号未批准草案或失效实施报告当作生效基准的情况（本任务无此类文件）。

## 2. 实际验证记录（均在本机独立执行）

环境：Node `v24.18.0`、npm `11.16.0`、Windows、仅回环、未访问外网、未调用生产服务；`node_modules` 已存在（依赖身份仅由 `npm run check` 的锁文件检查覆盖，未重装）。

| # | 操作 | 结果 | 退出码 |
| --- | --- | --- | --- |
| 1 | `npm run check` | `Checked 31 JS files, 56 JSON files, 170 asset references and 114 i18n bindings; 0 problem(s).` | 0 |
| 2 | `npm run test:check` | `tests 151 / pass 151 / fail 0` | 0 |
| 3 | `npm run test:security` | `tests 10 / pass 10 / fail 0` | 0 |
| 4 | `node --test dev/checks/loopback-start.test.mjs` | `tests 3 / pass 3 / fail 0` | 0 |
| 5 | 基线复跑：`git archive HEAD` 临时副本（不改工作区）+ HEAD 测试文件 | 14 文件套件 `tests 149 / pass 149 / fail 0`；`loopback-start` `3 / 3 pass`（临时副本因 tar 导出把 README 转成 CRLF，曾出现 1 个与本次无关的 EOL 断言失败；把两个 README 换回工作区 LF 版本后 149/149） | 0 |
| 6 | 新测试在 **HEAD 代码**上运行（临时副本：新测试文件 + HEAD 源码） | `sitemap.test.mjs`：`SyntaxError: ... does not provide an export named 'buildRobotsTxt'`，`0 pass / 1 fail`；`loopback-start.test.mjs`：3 个用例全部因缺少绝对 `Sitemap:` 行失败，`0 pass / 3 fail` | 1 |
| 7 | 独立 HTTP 探针 A（默认配置，`RATE_LIMIT=false`、`TRUST_PROXY=false`、`--localhost-only`） | 见 §3 关键结果 | 0 |
| 8 | 独立 HTTP 探针 B（`TRUST_PROXY=1`） | 见 §3 关键结果 | 0 |
| 9 | 条件请求复验（原始 socket，绕过 `fetch`） | `/robots.txt` 与 `/sitemap.xml` 均返回 `304 Not Modified`、空 body；`If-None-Match: *` 亦 304 | 0 |

`TASK.md` 第 14、44–47 行声明的基线（149、`0 problem(s)`、10、3）与改动后结果（151、10、3）均被独立复现；**基线数值属实**。第 40–41 行的「先红后绿」声明亦被复现（第 6 行）。

> 方法注记：Node `fetch` 会自动附加 `cache-control: no-cache`（实测其发出的请求头含 `pragma: no-cache` / `cache-control: no-cache`），因此用 `fetch` 带 `If-None-Match` 永远得到 200；304 能力需用原始 socket 或 curl 复验。本报告不将此记为缺陷，但后续复审应沿用原始 HTTP 客户端。

## 3. 独立 HTTP 探针关键结果

探针为临时脚本（`%TEMP%`，不进入仓库），每个实例用随机空闲端口、临时 `RTC_CONFIG={"iceServers":[]}` 启动真实 `server/index.js`，并用原始 socket 控制 `Host` 与转发头。

| 探针 | 观测 |
| --- | --- |
| `GET /robots.txt`（默认） | `200`；`text/plain; charset=utf-8`；`Cache-Control: public, max-age=0`；弱 ETag；`Content-Length` 与 UTF-8 字节一致；正文 `User-agent: *\nDisallow:\nSitemap: http://127.0.0.1:<port>/sitemap.xml\n` |
| `/robots.txt` ↔ `/sitemap.xml` 同源 | robots 的 `Sitemap:` 恰为 sitemap 的 `<loc>` + `sitemap.xml`（同端口、同协议） |
| `HEAD /robots.txt` | `200`、`Content-Length` 与 GET 一致（本实例 68）、空 body |
| `Host: bad host` / `Host: //evil.example` / 无 `Host`(HTTP/1.0) | `/robots.txt` 均 `200`，正文仅 `User-agent: *` / `Disallow:`（无 `Sitemap:`）；`/sitemap.xml` 仍 `400 Invalid Host header`（保持原行为） |
| `X-Forwarded-Proto: https` 且 `TRUST_PROXY=false` | robots 仍写 `http://`（未放宽可信代理门禁） |
| `TRUST_PROXY=1` + `X-Forwarded-Proto: https` + 公开 Host | robots 与 sitemap 同为 `https://wispdrop.example.com`；`X-Forwarded-Proto: https, http` 在 N=1 时取最右值 `http`（与既有单测一致） |
| `Host: pairdrop:3000`（`proxy_pass` 未覆盖 Host 的典型误配） | robots 写 `http://pairdrop:3000/sitemap.xml`（配合 `TRUST_PROXY=1` 与 XFP 时为 `https://pairdrop:3000/...`）——即记录第 20 行与第 59 行描述的残余风险，实测成立 |
| 既有入口 | `/` 200、`/config` 200、`/ice-probe.html` 200、`/manifest.json` 200、未知路径 301 → `/`；`/robots.txt?x=1` 200；Express 默认大小写/尾斜杠不敏感使 `/ROBOTS.TXT`、`/robots.txt/` 也命中生成路由（200，正文含 `Sitemap:` 行） |

## 4. 实现、需求与架构审查

- **需求落点正确**：`GET /sitemap.xml` 原本是可生成但无人引用的孤立资源；新增 `GET /robots.txt` 在实例自身提供唯一的 sitemap 发现入口（Search Console 与 API 在仓库之外），这正是 T-0015 记录中留下的未决项，属于最小充分修复，未扩大范围。
- **来源单一事实来源**：[server/sitemap.js:101](../../../server/sitemap.js) 的 `buildRobotsTxt` 只接收 `resolveSitemapOrigin` 的结果，与 [server/sitemap.js:66](../../../server/sitemap.js) 和 [server/server.js:86-96](../../../server/server.js) 共用同一来源推导；协议、`TRUST_PROXY` 跳数、Host 归一化规则没有第二份实现。抽象收益真实，未引入多余模块。
- **路由顺序**：[server/server.js:47-54](../../../server/server.js) 在 [`express.static`](../../../server/server.js:56) 之前注册，注释说明了「防止未来同名静态资源静默遮蔽」的理由；该顺序同时使旧的 `public/robots.txt` 若被重新加入也不会覆盖生成内容。
- **错误路径边界**：[server/server.js:47-54](../../../server/server.js) 在来源不可用时仍返回 200 与策略行；这与 `/sitemap.xml` 的 400 有意不同（robots.txt 的 4xx/5xx 会改变整站抓取语义），代码注释与 [docs/architecture.md:14](../../architecture.md)、[docs/host-your-own.md:387-394](../../host-your-own.md) 一致。
- **安全/稳定性**：`origin` 仅可能来自 `parseRequestHost`（ASCII 主机字符 + URL 归一化），无法注入空白、换行或额外指令；未新增全局状态、定时器、异步、外部依赖或凭据处理；`Host` 每次请求独立解析，无服务端跨请求缓存。
- **兼容性**：`/sitemap.xml`、静态资源、`/config`、`/ip`、未知路径 301 与 WS 信令均未改动（实测与代码均确认）；robots 策略语义由 `User-agent: *` / `Disallow:` 保持，只新增一行声明；删除 `public/robots.txt` 后全仓库无其他引用（`git grep -i robots` 仅命中本次代码/测试/文档与 T-0005 历史证据 JSON），`check-project` 的 170 个资源引用无悬空。
- **未发现**职责错位、重复业务规则、依赖方向问题或资源生命周期问题。

## 5. 测试审查

- 新单测 [dev/checks/sitemap.test.mjs:86-99](../../../dev/checks/sitemap.test.mjs) 断言精确全文（含绝对 URL），[dev/checks/sitemap.test.mjs:101-105](../../../dev/checks/sitemap.test.mjs) 覆盖 `origin = null` 的降级策略；HTTP 级断言 [dev/checks/loopback-start.test.mjs:62-70](../../../dev/checks/loopback-start.test.mjs) 走真实产品入口、真实端口，断言状态、`Content-Type`、策略行与「与实例端口一致的绝对 Sitemap URL」，能捕获路由缺失/来源错误（路由缺失时 301 会被 `redirect: 'error'` 变成失败）。
- **未削弱旧断言**：两处测试差异均为纯新增（`sitemap.test.mjs` 7→9 个用例，`loopback-start.test.mjs` 仅在既有用例内追加断言），基线 149→151 与差异增量一致；无删除、无放宽、无 skip。
- **先红后绿可信**：在 HEAD 代码上复现了新单测的导入失败与 3 个 loopback 用例的 `Sitemap:` 断言失败（§2 第 6 行），不是「写了必过测试」。
- **CI 覆盖**：[.github/workflows/engineering-checks.yml:32-33](../../../.github/workflows/engineering-checks.yml) 运行 `test:check` 与 `check`，新增单测会进入 CI；`loopback-start.test.mjs` 不在任何 npm 脚本/CI 工作流中（既有状态，本次沿用手工执行），这也放大了 R-002 的覆盖缺口。
- 缺口见 **R-002**：HTTP 级的「非法 Host 仍 200 + 策略」与「生成路由优先于静态资源」没有自动回归，只有手工探针（本报告已复现）。

## 6. 文档与记录审查

| 文档 | 结论 |
| --- | --- |
| [docs/architecture.md:14](../../architecture.md) | 与实现一致：同一来源、绝对 `Sitemap:`、不可用来源仍 200 策略行 |
| [docs/development.md:12](../../development.md) | `test:check` 描述已加入 robots 广告；与实际测试内容一致 |
| [docs/development.md:34](../../development.md) | 本地验证清单加入 `/robots.txt`；与可执行入口一致 |
| [docs/host-your-own.md:387-394](../../host-your-own.md) | 发现与可抓取同受两条代理头影响、来源不可用时不产生抓取错误的表述准确；「下面的 nginx 示例都含这两行」经核对属实（[403-436](../../host-your-own.md)、[451-467](../../host-your-own.md)） |
| [docs/tasks/INDEX.md:12](../../tasks/INDEX.md) | 生命周期、集成/发布状态与真实候选一致（未提交、未审查、未验收）；本报告存在后该行的「未走独立审查」会过时，见 §10 |
| TASK.md | 记录准确、可核对；唯一缺口为候选差异标识，见 **R-001** |

记录核对中逐项复现了 `TASK.md` 的可验证声明：机器人正文与缓存头（第 50 行）、`TRUST_PROXY=1` 下 robots/sitemap 同源（第 51 行）、非法 Host 与 sitemap 400（第 52 行）、伪造 XFP 不放宽门禁（第 53 行）、304（第 50 行，需原始 socket）、测试计数（第 40、44–47 行）。未发现报告与代码不一致或把预期写成已完成。

## 7. 验收矩阵（本报告审查项，非 SPEC 编号）

| # | 审查项 | 期望 | 实际 | 结论 |
| --- | --- | --- | --- | --- |
| 1 | 爬虫能在实例内发现 sitemap | `/robots.txt` 含绝对 `Sitemap:` | 单元 + 真实 HTTP 均成立 | 通过（本地） |
| 2 | 发现地址与 sitemap 同源 | 同一 `resolveSitemapOrigin` | 单元断言与探针一致 | 通过 |
| 3 | 抓取策略语义不变 | `User-agent: *` / `Disallow:` | 未变，仅新增一行 | 通过 |
| 4 | 非法 Host 不制造整站抓取错误 | 200 + 策略行 | 原始 socket 实测成立 | 通过（自动回归缺口 R-002） |
| 5 | 可信代理门禁未放宽 | 无 `TRUST_PROXY` 不读 XFP | 实测仍为 `http://` | 通过 |
| 6 | 既有端点/静态/301 无回归 | 行为不变 | 实测与差异均确认 | 通过 |
| 7 | 删除静态 robots 无悬空引用 | 无引用、门禁通过 | `grep` + `check` 确认 | 通过 |
| 8 | 测试不削弱、先红后绿 | 仅新增、旧断言保留 | 149→151，HEAD 上复现失败 | 通过 |
| 9 | 文档与接口一致 | 架构/开发/部署同步 | 一致（Apache 示例见 R-003） | 通过 |
| 10 | 候选可被独立复核 | 可重算的差异标识 | 记录无哈希；本报告补算 | 部分（R-001） |
| 11 | 真实 Googlebot / GSC / 反代+TLS / Docker | 端到端抓取 | 未执行（无环境/授权） | 未验证 |
| 12 | 用户报告症状的根因已确认 | 与 GSC 现象对应 | 记录列为待确认 | 待确认 |

## 8. 发现清单

### R-001｜TASK.md 未记录可重算的候选差异标识（P3）

- 位置：[docs/tasks/T-0019-sitemap-discovery/TASK.md:5](TASK.md#L5)（现场段）。
- 触发条件：候选未提交，需要交接、暂停或跨轮复审。
- 实际情况：记录只写了 HEAD `e4c12e0`、「改动未提交」和散文式变更说明，没有内容哈希或等价的可重算差异标识；[PROTOCOL](../PROTOCOL.md#恢复与交接核对) 第 45 行要求未提交候选记录「HEAD 加变更路径、文件状态及可重算的内容哈希或等价的差异标识」。
- 预期：任何复审者都能确认自己审的文件与被记录/被自检的候选完全一致。
- 影响：若交接后工作区再被编辑，现有记录无法证明旧验证是否仍适用；本轮已按真实差异独立复核，但后续轮次仍有歧义风险。
- 证据：TASK.md 全文无哈希；`git status` 显示 9 改 1 删 1 未跟踪；本报告 §1 的 diff sha256 与 TASK.md sha256 可直接补入。
- 根因线索：轻量任务用单文件记录，写法沿用了 T-0015 的散文格式，未纳入 PROTOCOL 的候选标识要求。
- 最小修复建议：在 TASK.md 现场段补「跟踪差异 sha256 `3bdc56e1…`（19736 字节）+ 未跟踪 TASK.md sha256 `6869ce42…`；排除 REVIEW 等报告文件」，后续任何改动重算并更新。
- 复验方法：`git --no-pager diff --no-color` 原始字节 sha256 与记录一致，且 `git status` 文件集合与记录一致。

### R-002｜robots.txt 的 HTTP 级负边界缺少自动化回归（P3）

- 位置：[dev/checks/loopback-start.test.mjs:62-70](../../../dev/checks/loopback-start.test.mjs)；实现见 [server/server.js:47-54](../../../server/server.js)。
- 触发条件：未来改动将 `/robots.txt` 路由移到 `express.static` 之后，或对不可用 `Host` 返回 400/空 body。
- 实际情况：自动测试只覆盖正常 Host 的成功路径；`buildRobotsTxt(null)` 只在单元层验证，没有任何用例断言 HTTP 层「非法 Host → 200 + 仅策略行」或「生成路由优先于静态资源」。本轮只有手工原始 socket 探针覆盖。
- 预期：代码注释明确承诺的抓取语义（「never becomes a crawl error」）应有回归测试锁定。
- 影响：该类回归不会让现有测试失败，却会改变整站抓取语义；发生概率低，语义影响大。
- 证据：测试文件差异仅含正常路径断言；探针 A 的 `Host: bad host` 结果为 200 + 策略行。
- 根因线索：改动聚焦正向发现链路，负边界以手工验证代替自动化。
- 最小修复建议：在 `loopback-start.test.mjs` 用 `net` 发原始请求（`Host: bad host`）断言 200、正文无 `Sitemap:`；如成本允许，再用临时静态同名文件验证路由优先（可在临时副本中做，避免污染 `public/`）。
- 复验方法：把路由改为对非法 Host 返回 400 或移到 static 之后，新增用例应失败。

### R-003｜部署文档的 Apache 示例不转交公开 Host/协议，会使新 `Sitemap:` 行指向上游地址（P3，部分为既有问题）

- 位置：[docs/host-your-own.md:493-500](../../host-your-own.md)（Apache 示例）与 [docs/host-your-own.md:387-394](../../host-your-own.md)（本次新增说明）。
- 触发条件：按文档的 Apache 示例部署并暴露到公网。
- 实际情况：Apache `mod_proxy` 的 `ProxyPreserveHost` 默认为 `Off`，`ProxyPass` 会把上游 `127.0.0.1:3000` 作为 Host 送往应用，且示例未设置 `X-Forwarded-Proto`；因此 `GET /robots.txt` 会写出 `Sitemap: http://127.0.0.1:3000/sitemap.xml`（`/sitemap.xml` 的 `<loc>` 同样错误）。本次新增的发现行让该错误来源第一次对爬虫可见。
- 预期：文档要么在该示例补 `ProxyPreserveHost On` / `RequestHeader set X-Forwarded-Proto`（并保持与本仓库 `TRUST_PROXY` 约定一致），要么明确标注该示例不满足上方「转交公开 Host 与协议」的要求。
- 影响：该部署路径下爬虫会抓向不可达地址，GSC 可能报「无法抓取」——正是本任务要消除的症状；但主推的 nginx/Docker 路径已正确，且新增段落已给出通用警告。
- 证据：官方文档确认 `ProxyPreserveHost` 默认 `Off`、Host 取自 `ProxyPass` 主机（[Apache mod_proxy](https://httpd.apache.org/docs/2.4/mod/mod_proxy.html)）；本机探针 `Host: pairdrop:3000` 得到 `http://pairdrop:3000/sitemap.xml`。
- 根因线索：Apache 示例继承自上游，未随 T-0015/T-0019 的来源契约更新；本次只承诺了 nginx 示例。
- 最小修复建议：在 Apache 小节加一行说明（或补两个 header 指令），不改变代码行为。
- 复验方法：文档审阅；如具备 Apache 环境，用真实反代请求 `/robots.txt` 核对来源。

## 9. 未验证事项与剩余风险

**未验证（本轮无环境或授权，未访问外网、未构建 Docker、未调用生产服务）**

1. 真实 Googlebot / Google Search Console 的抓取与收录结果；第三方 sitemap 校验器。
2. 真实反向代理 + TLS 端到端（仅以转发头和 `TRUST_PROXY` 模拟了 nginx 行为）。
3. Docker 镜像构建/运行与发布归档产物。
4. 浏览器端到端与 PWA 升级（本次改动不涉及浏览器路径，未执行）。
5. 共享缓存（CDN）按主机分键的真实行为；仅核对了响应头语义。
6. 用户实例是否已在 GSC 提交 sitemap、当时的具体错误文案，以及真实代理是否转交公开 Host / `X-Forwarded-Proto` / 正确的 `TRUST_PROXY`。

**剩余风险**

1. **错误来源被放大**：来源推导只做语法校验，不判断是否公网可达；`proxy_pass` 不覆盖 Host 的部署会写出 `http://pairdrop:3000/...`（实测），爬虫会被引向不可达地址。文档已给整改手段，代码不猜测公网域名——这是有意的设计取舍，但需要负责人在其真实部署上确认。
2. **静态单独托管**：只把 `public/` 交给静态空间而不跑 Node 时，不再有 robots.txt；本仓库未记录这种部署方式（Docker/Node/nginx 都经过服务端）。
3. **按 Host 变化的可缓存响应**：robots 声明 `public, max-age=0`，sitemap 仍为 `max-age=3600`（既有）；共享缓存必须按主机分键。
4. **抓取/收录外部延迟**：sitemap 只声明站点根；即使发现通道修好，收录也不是即时结果。
5. **任务级根因不完全确认**：本候选只解决「未被发现」；若用户实例的 GSC 报错属于「已发现但 `<loc>` 不可达」，还需修正代理头，本候选不构成完整修复。

## 10. 结论与条件

**有条件通过。** 依据：

- 代码实现正确、最小、来源单一，未发现 P0/P1/P2 缺陷；安全边界（Host 注入、可信代理门禁）未被放松。
- 所有可本地复现的声明均被独立证实（基线 149、现状 151/10/3、先红后绿、304、非法 Host、`TRUST_PROXY=1` 同源）；未发现测试削弱或文档与实现不一致。
- 轻量任务的记录规模合规，`TASK.md` 内容与真实差异一致；唯一记录缺口是 R-001（P3）。

**尚未满足的条件（任务级验收前需负责人确认/执行）**

1. 确认实测实例在 Search Console 的提交状态与错误文案，并核对真实反代是否转交公开 `Host`、`X-Forwarded-Proto` 且 `TRUST_PROXY` 与实际跳数一致。若症状属于「已发现但 `<loc>` 不可达」，则本候选只修好发现，必须同时修正代理配置，不能据此宣称问题已解决。
2. 在真实（或等价模拟的）反向代理 + TLS 环境核对 `/robots.txt` 与 `/sitemap.xml` 的绝对来源一致；有条件时用 GSC/Googlebot 复验抓取结果。

P3 项（R-001/R-002/R-003）不阻断，可在交接或同批小修中处理。本审查**不授权**提交、合并、发布或部署；`docs/tasks/INDEX.md:12` 仍写「未走独立审查」，本报告落盘后应由索引维护者按协调方式同步，审查者未擅自改写共享索引。

## 11. 复审范围建议

若候选代码发生任何变化，或条件 1/2 完成后需要收尾，复审只需覆盖：

- [server/server.js:43-56](../../../server/server.js)、[server/sitemap.js:92-107](../../../server/sitemap.js)；
- [dev/checks/sitemap.test.mjs:86-105](../../../dev/checks/sitemap.test.mjs)、[dev/checks/loopback-start.test.mjs:62-70](../../../dev/checks/loopback-start.test.mjs)；
- [docs/host-your-own.md:373-394](../../host-your-own.md)、[docs/architecture.md:14](../../architecture.md)、[docs/development.md:12](../../development.md)、[docs/development.md:34](../../development.md)；
- 重跑：`npm run check`、`npm run test:check`、`npm run test:security`、`node --test dev/checks/loopback-start.test.mjs`，以及非法 Host/`TRUST_PROXY` 原始 socket 探针（注意 `fetch` 会附加 `no-cache`，不要用它验证 304）。
