# FIXES｜T-0019 问题台账

- 任务：[T-0019](TASK.md)（轻量缺陷修复；按 [PROTOCOL](../PROTOCOL.md#选择记录规模) 采用轻量记录规模，没有 `SPEC`/`PLAN`/`IMPLEMENTATION`/`PROGRESS`。动态执行状态维护在 `TASK.md`，本文件只记问题生命周期；`REVIEW-001.md` 是审查者产物，主开发不改写）。
- 原始审查：[REVIEW-001.md](REVIEW-001.md)（第 1 轮独立只读审查，2026-12-12，结论「有条件通过」，无 P0/P1/P2，3 项 P3）。原文保留、未修改、未覆盖。
- 处理轮次：2026-12-12（Asia/Singapore），主开发 Agent。
- 候选标识（本轮修复后）：HEAD `e4c12e01bbc06a0d122747b18da1493236fb72a9` + 未提交工作区差异；`git --no-pager diff --no-color` **24097 字节**，sha256 `d0139167130f3f45292bb341d14a0617877fc5952c2094b430afe1b158036cd1`，`git hash-object` blob `9e1e459cac69757e51cc4089d74731a3ddcf8311`。覆盖 9 个跟踪文件（8 改 1 删）；**排除**会随状态变化的记录文件 `TASK.md`、`FIXES.md`、`REVIEW-001.md`、`REVIEW-002.md`（均为未跟踪，不属于代码候选）。重算命令见下文 R-001。
- 状态说明：本台账中 `FIXED_PENDING_REVIEW` 表示主开发已修复并自检，**尚未**经独立复审；主开发 Agent 不将任何一项标为 `VERIFIED`。
- 复审状态（2026-12-12）：[REVIEW-002.md](REVIEW-002.md) 逐项复核后，R-001～R-003 均标 `VERIFIED`；复审证据与残余见各条末尾「复审结论」及文末「复审记录」。

## 处理矩阵

| ID | 原严重程度 | 核实结论 | 实际优先级 | 状态 | 修改位置 |
| --- | --- | --- | --- | --- | --- |
| R-001 | P3 | 属实（记录要求缺口，非代码缺陷） | P3 | `VERIFIED` | `TASK.md` 现场段、本文件 |
| R-002 | P3 | 属实（自动化覆盖缺口） | P3 | `VERIFIED` | [dev/checks/loopback-start.test.mjs](../../../dev/checks/loopback-start.test.mjs) |
| R-003 | P3 | 属实（文档示例与来源契约冲突，部分为既有问题） | P3 | `VERIFIED` | [docs/host-your-own.md](../../host-your-own.md) |

---

## R-001｜TASK.md 未记录可重算的候选差异标识（P3）

- **首次发现轮次**：REVIEW-001（第 1 轮独立审查）。
- **核实**：属实。[PROTOCOL](../PROTOCOL.md)「恢复与交接核对」要求未提交候选记录「HEAD 加变更路径、文件状态及可重算的内容哈希或等价的差异标识，包含相关未跟踪文件；明示是否排除会变化的进度、报告等记录文件」。审查时 `TASK.md` 只写了 HEAD、`改动未提交` 与散文式变更说明，无哈希。用 `git --no-pager diff --no-color` 复算，审查给出的 19736 字节 / sha256 `3bdc56e1…` 与当时工作区**完全一致**，说明审查基准未过时、该缺口真实存在于记录而非代码。
- **影响**：只能靠散文核对候选，交接或跨轮复审后无法证明旧验证是否仍适用。
- **根因**：轻量任务沿用 T-0015 的散文式记录写法，未纳入 PROTOCOL 的候选标识要求。
- **修复**：[TASK.md](TASK.md)「现场」段补入 HEAD、文件集合、差异字节数、sha256 与 `git hash-object` blob，并声明排除的记录文件；本文件头部同步同一组标识。
- **复验方法**：

  ```bash
  # 跨平台：字节数 + sha256（在仓库根目录执行）
  node -e "const{createHash}=require('crypto');const{execFileSync}=require('child_process');const b=execFileSync('git',['--no-pager','diff','--no-color'],{maxBuffer:4e7});console.log(b.length, createHash('sha256').update(b).digest('hex'))"
  # POSIX 等价
  git --no-pager diff --no-color | sha256sum
  git --no-pager diff --no-color | git hash-object --stdin
  git status --short --untracked-files=all
  ```

  期望：`24097 d0139167130f3f45292bb341d14a0617877fc5952c2094b430afe1b158036cd1`、blob `9e1e459c…`、跟踪文件集合为 8 改 1 删。

  逐文件 `git --no-pager diff --numstat`（确定性，可逐项比对）：

  ```
  38	1	dev/checks/loopback-start.test.mjs
  22	1	dev/checks/sitemap.test.mjs
  1	1	docs/architecture.md
  2	2	docs/development.md
  26	0	docs/host-your-own.md
  4	3	docs/tasks/INDEX.md
  0	2	public/robots.txt
  15	1	server/server.js
  17	0	server/sitemap.js
  ```
- **验证证据**：本机 Node `24.18.0` 上对 `git diff` 原始字节直接计算（`crypto.createHash`），得 24097 字节 / `d0139167…`；`git hash-object`（blob 语义，非过滤）得 `9e1e459c…`。
- **说明**：本轮修改 `TASK.md`、`FIXES.md` 不会改变上述哈希，因为两者均为未跟踪记录文件，不进入 `git diff`；只要再改动任何跟踪文件，该哈希必须重算并更新。
- **复审结论（REVIEW-002）**：`VERIFIED`。按本节命令重算得 24097 字节 / sha256 `d0139167…` / blob `9e1e459c…`，与 `TASK.md`、本文件及 `git diff --numstat` 9 行逐项一致；排除声明与 `git status` 相符。记录与真实候选一致，缺口关闭。

## R-002｜robots.txt 的 HTTP 级负边界缺少自动化回归（P3）

- **首次发现轮次**：REVIEW-001。
- **核实**：属实。修复前 [dev/checks/loopback-start.test.mjs](../../../dev/checks/loopback-start.test.mjs) 只有正常 Host 的成功路径断言；`buildRobotsTxt(null)` 仅在单元层覆盖；「非法 Host → 200 + 仅策略行」与「生成路由优先于同名静态资源」两条代码注释承诺的性质都没有自动回归。审查指出的「`loopback-start.test.mjs` 不在任何 npm 脚本/CI 中」亦经核对属实（[engineering-checks.yml](../../../.github/workflows/engineering-checks.yml) 跑 `test:check`/`check`，[security-integration.yml](../../../.github/workflows/security-integration.yml) 跑 `test:security`）。
- **影响**：该类回归不会让既有测试失败，却会改变整站抓取语义（robots.txt 的 4xx/5xx 会影响整站抓取）。
- **根因**：首轮把负边界留给了手工探针。
- **修复**：新增 `rawRequest(port, requestText)`（`node:net` 原始 socket，因为 Node HTTP 客户端拒绝发送畸形 `Host`），并在既有真实入口用例中追加断言：
  1. `GET /robots.txt` + `Host: bad host` → `HTTP/1.1 200`，正文含 `User-agent: *` 与 `Disallow:`，且**不含** `Sitemap:` 行；
  2. 同一请求下的 `GET /sitemap.xml` → `HTTP/1.1 400`（保持 sitemap 自身更严格的契约，防止两处语义被无意合并）。
- **验证证据（旧行为失败、新行为通过）**：在临时副本中做变异实验（`%TEMP%`，不改工作区，用目录联接复用 `node_modules`；实验后已删除）：

  | 变异 | 期望 | 实测 |
  | --- | --- | --- |
  | A：`/robots.txt` 对不可用 Host 返回 400 | 新断言失败 | `tests 3 / pass 0 / fail 3`，失败于 `^HTTP/1\.1 200 ` |
  | B：路由移到 `express.static` 之后并加入同名 `public/robots.txt` | 既有断言失败 | `tests 3 / pass 0 / fail 3`，失败于 `^User-agent: \*$` |
  | 对照：未改代码 + 同名 `public/robots.txt` | 全部通过（生成路由优先） | `tests 3 / pass 3 / fail 0` |

  对照实验同时证明 [server/server.js](../../../server/server.js) 中「路由注册在静态中间件之前，所以同名静态资源不会静默遮蔽」的注释承诺成立。
- **未纳入自动回归的部分**：变异 B 那样的「同名静态资源遮蔽」需要向被跟踪的 `public/` 写入文件才能常驻测试。测试若中途崩溃会留下未跟踪文件、改变后续运行与 `check` 的输入，故只作为一次性变异实验留证，不写入仓库。是否接受这一取舍由复审者判断。
- **剩余缺口（需授权）**：`loopback-start.test.mjs` 仍未接入 CI。把它加到 `security-integration` 作业只需一行，但 CI/对外验证变更属[项目规则](../../../AGENTS.md)「单列授权」范围，本轮**未改** `.github/workflows`，请负责人决定是否授权。
- **复审结论（REVIEW-002）**：`VERIFIED`。独立变异实验（临时副本，已删除）：未变异与「同名静态文件存在、路由不动」均 3/3 通过；不可用 Host 改返回 400 → 0/3 失败于 `^HTTP/1.1 200 `；删除生成路由并保留静态文件 → 0/3 失败于 `^Sitemap:`（实际 body `'User-agent: *\nDisallow:'`）。原始 socket 助手有 2 s 超时与关闭清理，未发现挂起或泄漏。残余保持：静态遮蔽无常态测试（P3 取舍）、CI 接入待授权、未在真实代理环境跑该测试。

## R-003｜部署文档的 Apache 示例不转交公开 Host/协议（P3，部分为既有问题）

- **首次发现轮次**：REVIEW-001。
- **核实**：属实，且根因得到官方文档确认。Apache `mod_proxy` 的 `ProxyPreserveHost` 默认 `Off`，`ProxyPass` 会把 `ProxyPass` 行里的主机名作为 `Host` 送给上游（[mod_proxy 文档](https://httpd.apache.org/docs/2.4/mod/mod_proxy.html#proxypreservehost)、[指令速查](https://httpd.apache.org/docs/2.4/mod/quickreference.html)）。示例的 `ProxyPass / http://127.0.0.1:3000/` 未设该指令、也未设 `X-Forwarded-Proto`，所以应用看到 `Host: 127.0.0.1:3000`。用 round 1 的原始 socket 探针（`Host: pairdrop:3000`）实测得到 `http://pairdrop:3000/sitemap.xml`，与本机代码路径一致；nginx 示例则已含 `proxy_set_header Host $http_host` 与 `X-Forwarded-Proto $scheme`，文档对 nginx 的承诺属实。
- **影响**：按 Apache 示例部署并暴露公网时，新增的 `Sitemap:` 行会把爬虫指向不可达地址——正是本任务要消除的症状。
- **根因**：Apache 示例继承自上游，未随 T-0015/T-0019 的来源契约更新；首轮文档修订只覆盖了 nginx。
- **修复**：[docs/host-your-own.md](../../host-your-own.md) 的两个 Apache 示例（「Allow HTTP and HTTPS requests」与「Automatic HTTP to HTTPS redirect」）在 80/443 vhost 加入 `ProxyPreserveHost On`，443 另加 `RequestHeader set X-Forwarded-Proto "https"`，并补一段说明：该指令默认 `Off`、`RequestHeader` 需要 `mod_headers`、应用须以 `TRUST_PROXY` 声明可信跳数。既有的 `ProxyPass` 行保持原样未改。
- **验证证据**：文档人工核对（缩进为 tab，与既有代码块一致）；`npm run check` 不覆盖 Markdown，本轮无自动化文档校验。**未在真实 Apache 环境验证**（无环境/授权），故此项只能确认「文档不再指导错误配置」，不能确认真实反代行为。
- **复验方法**：审阅两个 Apache 代码块与紧随其后的说明段；若具备 Apache 环境，按示例启动后请求 `/robots.txt`，第三行应为公开域名与 `https`。
- **复审结论（REVIEW-002）**：`VERIFIED`（文档层面）。两个示例的 `ProxyPreserveHost On`、443 vhost 的 `RequestHeader set X-Forwarded-Proto "https"`、`mod_headers` 与 `TRUST_PROXY` 说明均核对正确；`ProxyPass` 行未被改动，未借修复扩张范围。真实 Apache 行为仍未验证；O-001/O-002 维持原状交负责人决定。

---

## 审查范围外的观察（本轮未修改，需负责人决定）

以下为处理 R-003 时在 [docs/host-your-own.md](../../host-your-own.md) 同一小节发现的问题。它们**不属于** REVIEW-001 的任何发现，本轮刻意不修改，以免借修复审查项扩张文档语义。

| 编号 | 位置 | 观察 | 为何未改 |
| --- | --- | --- | --- |
| O-001 | `docs/host-your-own.md` Apache 示例 443 vhost | `ProxyPass / https://127.0.0.1:3000/` 让 Apache 以 TLS 连接上游，而应用是纯 HTTP（[server/server.js](../../../server/server.js) 用 `http.createServer`，Docker 仅 `EXPOSE 3000`，nginx 示例亦为 `http://`），该目标地址按字面无法握手。 | 属既有文档缺陷，与 Host/协议转交无关；修正会改变上游示例语义，需负责人确认目标拓扑。 |
| O-002 | 同上「Automatic HTTP to HTTPS redirect」§ `*:80` vhost | `Redirect permanent / https://127.0.0.1:3000/` 把公网客户端重定向到回环上游地址，而不是公开域名。 | 同上；正确写法需要一个域名占位符，属文档设计决策。 |

## 与审查结论的对应

REVIEW-001 §10 指出索引会因本报告落盘而过时。已同步 [docs/tasks/INDEX.md](../INDEX.md)：T-0019 生命周期改为 `FIXED_PENDING_REVIEW`，并链接本台账；未宣称 `VERIFIED`、未合并、未发布。REVIEW-001 §11 建议的复审范围与命令已在本文件各条复验方法中给出。

## 复审记录（REVIEW-002）

- 轮次/日期：2026-12-12（Asia/Singapore），第 2 轮独立只读复审；原始审查 [REVIEW-001.md](REVIEW-001.md) 未修改。
- 候选：HEAD `e4c12e01bbc06a0d122747b18da1493236fb72a9` + 未提交跟踪差异 **24097 字节 / sha256 `d0139167…` / blob `9e1e459c…`**（复审实测，与本文件记录一致）；记录文件均为未跟踪，不进入候选标识。
- 结果：R-001～R-003 全部 `VERIFIED`，无新增发现（无 R-004）。门禁复跑：`npm run check` 0 问题、`npm run test:check` 151/151、`npm run test:security` 10/10、`node --test dev/checks/loopback-start.test.mjs` 3/3。
- 审查循环：发现项循环结束，无待修复 ID；任务级仍为有条件通过，待负责人确认 REVIEW-001 §10 的 GSC/代理条件并完成真实环境验证后进入验收。
- 残余与待授权：静态遮蔽无常驻自动回归（P3 取舍）、`loopback-start.test.mjs` 接入 CI、真实 Apache/GSC/反代/TLS/Docker 未验证；`docs/tasks/INDEX.md` 的 T-0019 状态行需由索引维护方按本报告同步。
- 记录边界：本轮只由审查者更新本文件与 `TASK.md` 的状态/复审字段，未改动主开发原始证据、业务源码或历史审查。

## 归档决定（负责人，2026-12-12）

- **授权来源**：负责人 2026-12-12 直接指示「那两项也归档，然后提交」。此处「那两项」指本文件中仍标为待授权/待决定的两项残余：`loopback-start.test.mjs` 接入 CI，以及观察 O-001/O-002。
- **实例侧外部确认**：负责人同轮确认 REVIEW-001 §10 的 GSC/真实代理条件已核实完毕（仅负责人侧陈述，本文件不附加独立证据）。详见 [TASK.md](TASK.md)「归档后补充：负责人确认」。
- **根因范围**：负责人指出 Search Console 问题**不止**由本任务的发现缺口造成；本任务的修复与 `VERIFIED` 结论只对「实例未向爬虫声明 sitemap 位置」这一条通道成立，不构成对该症状的完整修复。

| 项 | 原状态 | 归档后状态 | 依据 | 解除条件 |
| --- | --- | --- | --- | --- |
| `loopback-start.test.mjs` 接入 CI | 待授权（R-002 残余） | `DEFERRED` | 负责人指示归档、不实施；回归测试本身保留在仓库并按需手工执行（`node --test dev/checks/loopback-start.test.mjs`），`.github/workflows` 保持原样 | 负责人另行立任务并授权修改对外验证工作流 |
| O-001（Apache 443 `ProxyPass ... https://127.0.0.1:3000/` 与纯 HTTP 上游不符） | 待负责人决定 | `DEFERRED` | 同上；属审查范围外的既有文档缺陷，未修改 | 负责人另行立任务（需先确认目标拓扑写法的期望值） |
| O-002（`Redirect permanent / https://127.0.0.1:3000/` 指向回环上游） | 待负责人决定 | `DEFERRED` | 同上 | 同上（正确写法需域名占位符，属文档设计决策） |
| 真实 Apache / 真实反代 + TLS / Docker 运行时 / Googlebot 抓取结果 | 未验证 | 维持未验证 | 本轮无环境、无外网、未部署；不因归档而变成已验证 | 负责人日后在真实环境复验 |

- **未改动**：本节只记录决定，未修改任何代码、测试、工作流或 `docs/host-your-own.md` 内容；O-001/O-002 的文档缺陷仍在文件中。
- **不变的部分**：R-001～R-003 的 `VERIFIED` 结论、修复提交 `b0f4615` 与发布 `v1.12.7` 均不因本节改变。
