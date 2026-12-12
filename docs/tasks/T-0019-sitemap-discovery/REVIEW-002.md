# REVIEW-002｜T-0019 审查后修复轮独立复审

- 任务：T-0019（轻量；记录规模依 [PROTOCOL](../PROTOCOL.md#选择记录规模)，无 `SPEC`/`PLAN`/`IMPLEMENTATION`）。
- 审查轮次：第 2 轮独立只读复审（复审 `FIXES.md` 中 3 项 `FIXED_PENDING_REVIEW`）。
- 日期：2026-12-12（Asia/Singapore）。
- 复审对象：[FIXES.md](FIXES.md)（主开发处理记录）与当前候选代码；原始审查 [REVIEW-001.md](REVIEW-001.md) 保持原样、未修改。
- 结论：**有条件通过（复审发现项全部关闭，审查循环可结束）**。R-001～R-003 全部 `VERIFIED`，无新增问题；无 P0/P1。任务级最终验收仍待 REVIEW-001 §10 的两项外部确认（GSC 状态 / 真实反代来源），属负责人侧动作，不需要主开发继续改代码。

## 1. 候选与基准核对

| 项 | 值 |
| --- | --- |
| 工作区 / 基准 | `D:\project\WispDrop`；`master` 跟踪 `origin/master`，无 ahead/behind；HEAD `e4c12e01bbc06a0d122747b18da1493236fb72a9`；唯一 worktree |
| 候选 | 未提交工作区：9 个跟踪文件（8 改 1 删）+ 未跟踪记录（复审开始时 `TASK.md`、`FIXES.md`、`REVIEW-001.md`；本轮另新增 `REVIEW-002.md`） |
| 跟踪差异标识（复审实测） | `git --no-pager diff --no-color` **24097 字节**，sha256 `d0139167130f3f45292bb341d14a0617877fc5952c2094b430afe1b158036cd1`，blob `9e1e459cac69757e51cc4089d74731a3ddcf8311` |
| 与记录核对 | 与 [TASK.md:6](TASK.md#L6)、[FIXES.md:6](FIXES.md#L6) 记录的字节数、sha256、blob **逐字一致**；`git diff --numstat` 与 FIXES 列出的 9 行逐项一致 |
| 记录文件（复审时） | `TASK.md` 13322 B / sha256 `d6f64e9a…f3e04a`；`FIXES.md` 11064 B / sha256 `5607c240…0682a7`；`REVIEW-001.md` 22321 B / sha256 `efded2ea…c55be5`（与第 1 轮落盘一致，未被改写） |
| 差异范围 | 与 REVIEW-001 相比，服务端代码**逐字未变**：`server/server.js` 仍为 15+/1−、`server/sitemap.js` 仍为 17+/0；新增变化仅在 `dev/checks/loopback-start.test.mjs`（删除 1 行、插入 38 行；原为 9 行插入）、`docs/host-your-own.md`（插入 26 行；原为 9 行）与 `docs/tasks/INDEX.md` 状态文字。第 1 轮对服务端与 nginx 路径的 HTTP 探针证据因此仍适用 |

复查确认（复审时）没有把计划写成已完成：TASK.md 状态为 `FIXED_PENDING_REVIEW`、FIXES 每项均标 `FIXED_PENDING_REVIEW` 且明确「主开发不标 `VERIFIED`」，与审查前事实一致；复审后的状态更新见 §7。

## 2. 复审方法与复验环境

- 只读：未修改业务源码、测试或文档；仅新增本报告，并按协作约定在复审后更新 FIXES/TASK 的状态与复审依据。
- 环境：Node `v24.18.0`、Windows、仅回环、未访问外网、未调用生产服务；依赖沿用工作区 `node_modules`（未重装）。
- R-002 的回归有效性用**独立变异实验**验证：把工作区复制到 `%TEMP%`（排除 `.git`、`node_modules` 以目录联接复用），在副本内改代码后运行真实 `loopback-start.test.mjs`，实验后删除、未触碰工作区。

## 3. 门禁实测（本轮）

| 命令 / 实验 | 结果 | 退出码 |
| --- | --- | --- |
| `npm run check` | `0 problem(s)`（31 JS / 56 JSON / 170 资源引用 / 114 i18n） | 0 |
| `npm run test:check` | `tests 151 / pass 151 / fail 0` | 0 |
| `npm run test:security` | `tests 10 / pass 10 / fail 0` | 0 |
| `node --test dev/checks/loopback-start.test.mjs` | `tests 3 / pass 3 / fail 0` | 0 |
| 副本对照（未变异） | `3 / 3 pass` | 0 |
| 副本对照：放入同名 `public/robots.txt`、路由不动 | `3 / 3 pass`（生成路由优先，静态文件未遮蔽） | 0 |
| 变异 A：不可用 Host 时 `/robots.txt` 改返回 400 | `0 / 3 fail`，失败于 `^HTTP/1\.1 200 ` | 1 |
| 变异 B'：删除生成路由并保留同名静态文件 | `0 / 3 fail`，失败于 `^Sitemap: …$`，实际 body `'User-agent: *\nDisallow:'` | 1 |

第 1 轮已独立复现的 `check/test:check/test:security/loopback` 计数与本次完全一致（151/10/3）。服务端代码未变，故第 1 轮针对 `/robots.txt`、非法 Host、`TRUST_PROXY`、304 的原始 socket 探针结论继续有效，本轮未重复全部探针。

## 4. 逐项复验

### R-001｜候选差异标识（P3，记录）→ **VERIFIED**

- 复验：按 FIXES 给出的命令重算 `git diff` 原始字节，得 **24097 字节 / sha256 `d0139167…` / blob `9e1e459c…`**，与 TASK.md、FIXES.md 记录完全一致；`git diff --numstat` 的 9 行（38/1、22/1、1/1、2/2、26/0、4/3、0/2、15/1、17/0）与记录逐项一致。
- 记录声明「排除未跟踪的 TASK/FIXES/REVIEW」与 `git status` 实际一致；任何跟踪文件再变动都会改变该哈希，这一点已写明。
- 结论：满足 PROTOCOL「HEAD + 变更路径/状态 + 可重算差异标识」的要求，缺口关闭。

### R-002｜HTTP 级负边界自动化回归（P3，测试）→ **VERIFIED**

- 代码审查：新增 `rawRequest(port, requestText)`（`node:net` 原始 socket，2 s 超时、错误/关闭清理，`latin1` 拼接收包）避免 Node HTTP 客户端拒发畸形 `Host`；在既有真实产品入口用例中新增：
  1. `GET /robots.txt` + `Host: bad host` → `HTTP/1.1 200`，正文含 `User-agent: *` / `Disallow:` 且不含 `Sitemap:`；
  2. 同一请求 `/sitemap.xml` → `HTTP/1.1 400`。
- 断言面向可观察 HTTP 行为，不依赖内部实现；超时与 socket 关闭路径无泄漏（实验后无残留连接/进程）。
- 独立验证：未变异时 3/3 通过；变异 A（对不可用 Host 返回 400）使 3 个用例全部失败于 `^HTTP/1.1 200 `；放入同名静态文件而路由不动时 3/3 通过（证明路由优先）；删除生成路由并保留静态文件时 3/3 失败（证明「静态遮蔽」回归会被捕获）。与 FIXES 记录的变异结论方向一致（首次失败断言因副本静态文件行尾不同而略有差异，不影响结论）。
- 结论：原缺口（非法 Host 语义无回归）已关闭。**已接受的残余**：①「生成路由优先于静态资源」只在一次性变异实验中验证，未常驻测试，理由是常驻测试须向被跟踪的 `public/` 写入文件、会污染工作区；该取舍合理，按 P3 记录；②`loopback-start.test.mjs` 仍未接入 CI，属项目规则要求单列授权的「对外验证」范围，主开发未擅自修改工作流，留待负责人决定。

### R-003｜Apache 示例不转交公开 Host/协议（P3，文档）→ **VERIFIED（文档层面）**

- 复查 [docs/host-your-own.md:493-528](../../host-your-own.md)：两个 Apache 示例的代理 vhost 均补 `ProxyPreserveHost On`；443 vhost 另补 `RequestHeader set X-Forwarded-Proto "https"` 并注明需要 `mod_headers`、应用只在设置 `TRUST_PROXY` 时读取该头；`ProxyPass` 行未改，越界未扩张。
- 正确性：`ProxyPreserveHost` 默认确为 `Off`（[Apache mod_proxy](https://httpd.apache.org/docs/2.4/mod/mod_proxy.html)），开启后把客户端 Host 送上游；`RequestHeader ... "https"` 属于 `mod_headers`、`set` 会覆盖客户端伪造值。说明段对「缺失时 `GET /sitemap.xml` 与 `GET /robots.txt` 会写成 `http://127.0.0.1:3000/`」的描述与第 1 轮实测一致。
- 限制：未在真实 Apache 环境验证（无环境/授权），只能确认文档不再指导错误配置；`*:80` 重定向示例无需该指令，处理正确。
- 结论：文档缺陷关闭。既有 O-001（443 vhost `ProxyPass ... https://127.0.0.1:3000/` 与纯 HTTP 上游不符）与 O-002（`Redirect permanent` 指向回环上游）由主开发主动列出、明确未改并交负责人决定；经核对属实且与本轮修复无依赖，不阻断。

## 5. 新增回归审查

- 服务端实现与第 1 轮逐字一致（`server/server.js`、`server/sitemap.js` 差异未变），无新行为、无新依赖、无新增状态或异步路径。
- 新测试仅增加 `node:net` 原始请求与断言，未放宽、未删除旧断言；`sitemap.test.mjs` 与文档/架构/开发说明与第 1 轮一致；`check-project` 通过（31 JS 文件不变）。
- 新测试的 socket 生命周期、超时与清理已审阅并通过实际多次运行验证，无挂起或端口泄漏。
- 文档新增内容与上方 nginx 段落、`docs/architecture.md` 的来源契约一致，未产生自相矛盾；`docs/tasks/INDEX.md` 状态文字与处理轮记录一致（复审后需由索引维护方再同步，见 §7）。
- **未发现新的实际缺陷**，因此不分配 R-004。

## 6. 终止判断

- 原始硬性需求（部署实例可向爬虫声明 sitemap 位置）已在本地 HTTP 层实现并回归覆盖；必要门禁全部通过；P0 无、P1 无；历史发现 R-001～R-003 均已 `VERIFIED` 且无非阻断缺口遗留未决项（R-002 的两点残余已明确为 P3 取舍/待授权）。
- 因此**针对发现项的审查循环可以结束**，不需要主开发再返工；若跟踪文件再次变动，候选差异标识必须重算并按 §9 范围复验。
- 任务级结论仍为**有条件通过**：REVIEW-001 §10 的两项条件（确认 GSC 提交状态/错误文案；在真实或等价代理 + TLS 环境核对 robots 与 sitemap 同源）尚未满足，须由负责人补齐后才能进入最终验收；本复审不授权提交、合并、发布或部署。

## 7. 记录状态更新（本轮由审查者执行，未改历史报告）

- [FIXES.md](FIXES.md)：处理矩阵与各条状态更新为 `VERIFIED`，追加本轮复审证据与残余说明；主开发原始证据与“未标 VERIFIED”的声明保留。
- [TASK.md](TASK.md)：状态由 `FIXED_PENDING_REVIEW` 更新为 `IN_REVIEW`（复审通过、待负责人确认外部条件后验收），并新增本轮复审指针；历史段落保留。
- `docs/tasks/INDEX.md`：当前仍写「R-001～R-003 处理后待复审」，复审后已过时；按项目约定共享索引由索引维护方统一同步，本轮审查者未擅自改写。
- 附注：`TASK.md`/`FIXES.md` 的状态文字在复审后由审查者更新，其文件哈希会变化；这不影响候选代码标识（仅覆盖跟踪差异），被复审的实质内容与证据未被改写。

## 8. 未验证事项与剩余风险

**未验证**

1. 真实 Googlebot / Search Console 抓取与收录；第三方 sitemap 校验器。
2. 真实反向代理 + TLS 端到端（本轮仅以第 1 轮的转发头/`TRUST_PROXY` 模拟与代码审查覆盖）。
3. 真实 Apache 环境下的示例行为。
4. Docker 镜像构建/运行与发布产物。
5. `loopback-start.test.mjs` 接入 CI（需负责人授权）。

**剩余风险**

1. 来源推导只做语法校验；`proxy_pass` 不覆盖 Host 的部署仍会写出内部地址（第 1 轮实测），文档已给整改手段，需负责人核对其真实部署。
2. 只把 `public/` 单独静态托管时不再有 robots.txt（本仓库未记录这种部署方式）。
3. robots 按 Host 变化且声明 `public, max-age=0`，共享缓存须按主机分键；sitemap 仍为 `max-age=3600`（既有）。
4. 「生成路由优先于静态资源」无常驻自动回归（P3 取舍，见 R-002 残余）。
5. INDEX 的 T-0019 状态行在维护方同步前会落后于 TASK/FIXES。
6. 用户报告症状的根因仍待负责人以 GSC 现象确认（可能属于「已发现但 `<loc>` 不可达」，届时需另修代理头）。

## 9. 复审范围（若候选再次变化）

- 跟踪差异重算：`git --no-pager diff --no-color` 的字节数/sha256 必须更新到 TASK/FIXES 后再送审。
- 文件：[server/server.js:43-56](../../../server/server.js)、[server/sitemap.js:92-107](../../../server/sitemap.js)、[dev/checks/loopback-start.test.mjs:15-26](../../../dev/checks/loopback-start.test.mjs)、[dev/checks/loopback-start.test.mjs:75-98](../../../dev/checks/loopback-start.test.mjs)、[docs/host-your-own.md:493-528](../../host-your-own.md)。
- 命令：§3 的 4 条门禁 + 非法 Host 变异实验（原始 socket；注意 `fetch` 会附加 `no-cache`，不能用于 304 验证）。
