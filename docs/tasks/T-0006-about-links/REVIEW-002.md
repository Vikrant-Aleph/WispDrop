# T-0006 / REVIEW-002：审查修复与用户追加范围复审（第 2 轮）

- 任务：T-0006｜审查轮次：第 2 轮｜日期：2026-12-06（Asia/Shanghai）｜审查者：独立审查 Agent。只读复审业务实现；除本报告外，本轮只同步 [FIXES](FIXES.md) 的复审状态与 [TASK](TASK.md) 的最新审查/状态，不修改业务源码、原始 [REVIEW-001](REVIEW-001.md) 或历史记录。
- 复审对象：`D:\project\WispDrop` / `master`；HEAD `172f18dae66921d2c7f04580fba3ae79c24034c7`（领先 `origin/master` 7 个提交），无暂存；当前候选为 HEAD 加 66 个候选路径（63 个已跟踪修改、1 个已跟踪删除、2 个未跟踪候选文件），候选清单与聚合指纹见 [candidate-manifest.txt](evidence/candidate-manifest.txt)（`a6715ac77dc5a47a174a8485ffd5ac61368e0c0eb70f8356530660268469a79f`）。
- 历史依据：[REVIEW-001](REVIEW-001.md) 保持只读；[FIXES](FIXES.md) 记录 R-001～R-004、U-001～U-005；[TASK](TASK.md) 记录追加授权、REQ-004/AC-004、REQ-005/AC-005 与当前候选；[PROGRESS](PROGRESS.md) 记录修复过程。T-0006 为轻量任务，没有独立 `SPEC`/`PLAN`/`IMPLEMENTATION`/`REPORT`；本轮是局部修复复审，FIXES 已有修复与验证证据，按协议不机械要求新增 `IMPLEMENTATION`，不把缺少该报告判为缺陷。
- 授权边界：TASK/FIXES 记录用户 2026-12-06 的原始要求、追加语言包/FAQ/上游链接范围、README/FUNDING/身份声明范围，以及在问答中授权递增 `cacheVersion` 并验证。审查者未独立核验会话原文，也未联网核验远程仓库；未获提交、推送、合并、发布、部署或真实生产环境授权。
- 结论：**通过（限当前未提交候选、本机回环与本轮已验证的旧缓存升级范围；审查循环结束）。** R-001、R-002、R-003 及 U-001～U-005 均 `VERIFIED`；R-004 维持 `DEFERRED`（P3 可选门禁改进）；未发现新的 P0/P1/P2 实际缺陷。用户入口确认、远程仓库/FAQ 可达性、真实已安装 PWA 的浏览器升级提示仍待负责人/用户，属最终验收/发布边界，不是本轮代码审查阻断项。本结论不是正式验收、合并或发布授权。

## 1. 候选、历史证据与一致性

### 1.1 Git 与候选范围

| 项目 | 实测 |
| --- | --- |
| 分支 / HEAD | `master` / `172f18dae66921d2c7f04580fba3ae79c24034c7`；领先 `origin/master` 7 个提交 |
| 基准 | 同上 HEAD；父提交 `da917fc`（T-0005 本地集成） |
| worktree / 暂存 | 唯一 `D:\project\WispDrop` / 无暂存 / 无其他 worktree |
| 已跟踪修改 | 63 个文件（含 49 个 `public/lang/*.json`、代码、文档、README、Dockerfile、issue template、dev test） |
| 已跟踪删除 | `.github/FUNDING.yml` |
| 未跟踪候选 | [tests/about-links.test.mjs](tests/about-links.test.mjs)、[evidence/legacy-config-probe.mjs](evidence/legacy-config-probe.mjs) |
| 记录/证据（不计入候选指纹） | `TASK.md`、`FIXES.md`、`PROGRESS.md`、`REVIEW-001.md`、`evidence/sw-upgrade-verification.md`、`evidence/candidate-manifest.txt`、`docs/tasks/INDEX.md` |
| 候选完整性 | 清单 66 行 = 65 个哈希条目 + 1 个 `DELETED .github/FUNDING.yml`；65 个现存文件逐字节 SHA-256 全部匹配；`git status` 的 66 个非记录路径与清单集合一致；清单文件自身 SHA-256 为 `a6715ac…8469a79f` |

候选清单的删除行写作两个空格（`DELETED  .github/FUNDING.yml`），人工可读；不影响哈希与集合匹配。本报告不纳入候选指纹。

### 1.2 原始审查与修复记录

- `REVIEW-001` 仍是原 225 行报告，包含 R-001～R-004 与“有条件通过”结论；本轮未改写。FIXES 对原问题的映射与实际代码一致。
- `FIXES` 明确把 R-004 作为可选测试工程项暂缓，并记录未获门禁/CI 改动授权；这不是伪造完成。
- 修复是局部补丁：R-001 为兼容旧 `/config` 与服务端空占位、客户端缺配置防御；R-002 为 `cacheVersion .7 → .9` 与受影响的 dev test 同步；R-003 为 INDEX/TASK 状态；U-001～U-005 为本轮用户追加范围。没有新增 `IMPLEMENTATION` 的实质重交，FIXES 已保存修改与验证，符合协议对局部修复的例外。
- `TASK` 的 AC-003 文字仍写“保留 `docs/faq.md` 本地内容”，而 U-002/U-005 明确删除 FAQ 捐赠条目并改写安装/支持/服务器表述。本轮按后追加范围理解：FAQ 文件、许可、署名与必要本地链接保留，捐赠条目属明确授权删除；这不是代码缺陷，但 TASK 现有 AC 文字与追加范围存在字面张力，建议维护者在 TASK 中以“U-002/U-005 局部取代”一句消除歧义（见 §6 记录注记）。

### 1.3 修复与用户追加范围的实际改动

| 范围 | 实际改动 | 与记录一致性 |
| --- | --- | --- |
| R-001 | [server/index.js](../../../server/index.js#L86-L103) 为四个旧字段保留 `{}`，不再读取旧环境变量；[ui.js](../../../public/scripts/ui.js#L2647-L2649) 加 `!config` 防御 | 一致；旧客户端不再因 `Object.keys(undefined)` 拒绝 |
| R-002 | [service-worker.js](../../../public/service-worker.js#L3) `cacheVersion = 'v1.11.3-wispdrop.9'`；[opfs-download-worker.test.mjs](../../../dev/checks/opfs-download-worker.test.mjs#L207) 期望同步 `.9` | 一致；旧 `.7` 缓存可被 `.9` 激活清理 |
| R-003 | [INDEX.md](../INDEX.md#L12) 活动任务 `IN_REVIEW`；[TASK.md](TASK.md#L3) 同步；未生成正式验收 | 一致；未伪造 `REPORT` |
| U-001 | 49 个语言包只改 `about.github_title` 为 WispDrop | 语言差异逐值核对：49 文件各 1 处差异，0 处其他差异 |
| U-002 | [faq.md](../../faq.md#L262-L268) 删除捐赠条目，保留必要上游 issue/协议引用 | 一致 |
| U-003 | 当前文档上游仓库统一为 `schlagmichdoch/PairDrop`，旧本仓库标识校正为 `Vikrant-Aleph/WispDrop`；继承文档保留上游镜像/CLI 名 | 一致；未发现当前非历史文件的旧本仓库 URL |
| U-004 | README 删除 Support 捐赠段/徽章；`.github/FUNDING.yml` 删除 | 一致；文件不存在 |
| U-005 | README 顶部/Logo/报告/功能请求、CONTRIBUTING、FAQ、issue template、继承文档标注与自建指引 | 一致；见 §2.3 |

## 2. 逐项复验

### 2.1 原审查问题

| ID | 级别 | 本轮结论 | 独立证据 |
| --- | --- | --- | --- |
| R-001 | P2 | **VERIFIED** | [legacy-config-probe.mjs](evidence/legacy-config-probe.mjs) 通过；专项测试“missing config fields are ignored instead of rejecting”通过；实际旧 `.7` 页面在新服务端配置下加载（旧 HTML/JS + 四个空占位 + custom/privacy），未出现拒绝；当前 `/config` 实响应含四个空对象。真实旧 PWA 的 console 未单独采集，但代码级拒绝路径已被探针直接覆盖。 |
| R-002 | P2 | **VERIFIED** | `cacheVersion` 为 `.9`；`opfs-download-worker.test.mjs` 12/12；本轮在临时 Chrome profile 内以 HEAD 旧 `public/`（`.7`）→ 当前候选 `.9` 同 origin 直接复现：初始 `keys=['pairdrop-cache-v1.11.3-wispdrop.7']`，更新后 `keys=['…9']`、`.7` 被删除，刷新后仅新 GitHub/FAQ 链接、tooltip 为 WispDrop、无旧按钮。比 FIXES 记录的 `.7`→`.8`、`.8`→`.9` 两段更强，直接覆盖最终候选单跳。 |
| R-003 | P3 | **VERIFIED** | INDEX 活动任务与 TASK 均为 `IN_REVIEW`；没有 `REPORT`/`ACCEPTED`/`DONE` 伪造。用户入口确认仍未发生，这是状态本身未到 `ACCEPTED` 的原因，不是 R-003 记录缺陷复现。 |
| R-004 | P3 | **DEFERRED（复审维持）** | 专项测试仍是任务证据、未注册进 npm/CI；当前功能与 AC 不依赖常设门禁，任务测试通过；本轮没有门禁/CI 改动授权。按“P3 非阻断优化可进入后续待办”维持暂缓，不阻断审查。 |

### 2.2 R-001 / R-002 的直接重现

R-001 探针载入真实 HEAD `ui.js`，喂入与当前 `/config` 同形的四个空占位及 custom/privacy 配置：

```text
PASS: old HEAD ui.js + new empty-placeholder config; no rejection; custom/privacy applied
```

R-002 同 profile 直接升级（本轮独立执行，不是照抄 FIXES）：

```text
before: keys=["pairdrop-cache-v1.11.3-wispdrop.7"], controller=true
after update: keys=["pairdrop-cache-v1.11.3-wispdrop.9"]
after reload: links=["https://github.com/Vikrant-Aleph/WispDrop",
                     "https://github.com/Vikrant-Aleph/WispDrop/blob/master/docs/faq.md",
                     "" , "", ""]
             github title="WispDrop 在 GitHub 上开源"
             oldRepo=false, donation=false, controller=true
```

升级后的 `/config` 实响应：

```json
{"signalingServer":false,"buttons":{
  "donation_button":{},"twitter_button":{},"mastodon_button":{},"bluesky_button":{},
  "custom_button":{},"privacypolicy_button":{}}}
```

首个已打开旧页面在 `registration.update()` 后仍需刷新才渲染新 DOM；这是 FIXES/TASK 已记录的浏览器升级边界，不是未修复的缓存内容缺陷。真实已安装 PWA 的浏览器 UI 升级提示仍未验证。

### 2.3 用户追加范围

| ID | 结论 | 独立证据 |
| --- | --- | --- |
| U-001 | **VERIFIED** | 52 个语言包逐一解析：49 个有 `about.github_title`，本轮 49 个文件各有且仅有 1 个差异，均为 `PairDrop` → `WispDrop`；其余 3 个语言包没有该键。浏览器升级后 tooltip 实显 `WispDrop 在 GitHub 上开源`。 |
| U-002 | **VERIFIED** | `docs/faq.md` 无 `buymeacoffee`；当前非历史文档扫描无捐赠目标；FAQ 仍保留必要的上游 issue #180 与协议/谱系引用。 |
| U-003 | **VERIFIED** | 当前 README/CONTRIBUTING/FAQ/host-your-own/how-to/技术文档/THIRD-PARTY/Dockerfile 未发现小写 `github.com/schlagmichdoch/pairdrop` 或 `Vikrant-Aleph/PairDrop`；上游规范链接为 `https://github.com/schlagmichdoch/PairDrop`，本仓库为 `https://github.com/Vikrant-Aleph/WispDrop`。`ghcr.io/schlagmichdoch/pairdrop`、上游 CLI/镜像名和 `pairdrop.net` 仍出现在继承文档中，但已加“上游继承”标注，符合 U-005 的“保留必要内部命令/镜像名”。 |
| U-004 | **VERIFIED** | `.github/FUNDING.yml` 不存在；README 无 Support 段、无 `buymeacoffee`；专项测试通过。 |
| U-005 | **VERIFIED** | README 顶部 Logo、报告/功能请求、二次开发关系、LICENSE/上游 provenance；CONTRIBUTING 指本仓库；issue template 区分 upstream PairDrop 与 self-hosted WispDrop；host-your-own/how-to/technical 均有 inherited-from-upstream 标注。专项测试 8 项通过；README logo、`docs/faq.md`、`server/ws-server.js`、`host-your-own.md` anchors 与 `.github/dependabot.yml` 目标存在。 |

## 3. 新增回归与风险审查

- **兼容性**：旧客户端 + 新 `/config` 空占位不拒绝；新客户端 + 空配置不拒绝；新 SW 与旧 `.7`/`.8` 缓存的激活清理路径由 `.9` 版本和直接单跳复现覆盖。旧页面首次打开仍需刷新，已记录。
- **功能回归**：About 静态/运行时仅两个外部链接；GitHub tooltip 已随语言包改为 WispDrop；custom/privacy 仍 hidden 且配置逻辑保留；删除的四个旧按钮不再有 DOM 引用或环境变量读取。无发现新的功能退化。
- **安全/稳定性**：`/config` 仅增加空占位，不增加输入、认证或数据访问；没有新增外部脚本、CDN、凭据或日志；旧客户端防御性早退降低异常传播。`npm run test:security` 10/10 通过（本机回环），未发现信令/限流回归。
- **文档/维护性**：U-001 仅改语言标题，未改键结构/占位符；U-002/U-003/U-004/U-005 的文档修改范围明确，继承文档保留上游内部名并加标注，没有把源码/内部资源机械改名。未发现无必要的重构或新抽象。
- **新问题**：未发现 P0/P1/P2 实际缺陷，未新增稳定问题 ID。以下为不阻断的记录注记：
  1. FIXES R-001 行与 R-001 修复段原写“专项测试 7/7”，最终实测为 8/8；本轮已在台账同步为最终计数（该差异是早期快照，不是代码回归）。
  2. `INDEX`/`PROGRESS` 仍写“待独立复审”；TASK/FIXES 已由本轮同步为 REVIEW-002 结果，`INDEX`/`PROGRESS` 的父状态建议维护方按协作约定同步；审查者不擅自改共享索引。
  3. README 顶部“in your web browser”现指向本仓库而不是运行中的 WispDrop 实例；仓库内没有可核验的 WispDrop 部署 URL，按用户追加范围这是移除上游域名后的合理选择，若需要在线演示地址应由用户确认，不判缺陷。
  4. 候选清单 `DELETED` 行有两个空格，人工核验无影响；若后续自动化解析清单，需按“DELETED”后忽略空白处理。

## 4. 实测记录

环境：Windows、Node `24.18.0`、npm `11.16.0`、Chrome `158.0.8127.108`；`node_modules` 已存在；HTTP/WS/CDP 仅回环，临时 RTC 配置 `{"iceServers":[]}`，未访问外网或生产数据。

| 验证 | 命令 / 入口 | 结果 |
| --- | --- | --- |
| 任务专项 | `node --test docs/tasks/T-0006-about-links/tests/about-links.test.mjs` | 退出 0；8/8 通过 |
| 旧客户端探针 | `node docs/tasks/T-0006-about-links/evidence/legacy-config-probe.mjs` | 退出 0；旧 HEAD `ui.js` + 新空占位无拒绝，custom/privacy 生效 |
| 旧 SW 升级对照 | `node --test dev/checks/opfs-download-worker.test.mjs` | 退出 0；12/12，缓存名 `.9` |
| 静态门禁 | `npm run check` | 退出 0；29 JS / 56 JSON / 177 资源引用，0 问题 |
| 检查器测试 | `npm run test:check` | 退出 0；24/24 |
| 安全集成 | `npm run test:security` | 退出 0；10/10（本机回环） |
| 启动/配置 | `node --test dev/checks/loopback-start.test.mjs` | 退出 0；1/1（HTTP、`/config`、WS 心跳） |
| 空白 | `git diff --check` | 退出 0，无输出 |
| 实际 `/config` | 端口 31880 候选服务 + Chrome | 200；四个旧字段 `{}`，custom/privacy 保留 |
| 旧 profile 升级 | HEAD 旧 `public/`（`.7`）同 origin → 当前候选（`.9`） | `.7` 缓存被 `.9` 替换/清理；刷新后仅新 GitHub/FAQ、WispDrop tooltip、无旧按钮 |
| 新鲜/升级后关于页 | Chrome 158 `/#about` | DOM 仅两个外部链接；GitHub/FAQ 图标；custom/privacy hidden；无 donation/X/Mastodon/Bluesky |
| 语言包差异 | Node 解析 HEAD 与工作区全部 52 个 JSON | 49 个文件各 1 个差异，均为 `about.github_title`；0 个其他差异；3 个文件无该键 |
| 候选清单 | 逐文件 SHA-256 + 集合比对 | 65 个哈希全部匹配；1 个删除文件存在性正确；清单文件 SHA-256 `a6715ac…8469a79f` |
| 当前文档扫描 | Node/PowerShell grep | 非历史当前文档无 `Vikrant-Aleph/PairDrop`、无 `buymeacoffee`、无 `FUNDING.yml`、无 `official PairDrop instance`；上游镜像/CLI 引用保留且有继承标注 |

## 5. 验收矩阵

| 需求 / 验收标准 | 本轮结论 | 依据 |
| --- | --- | --- |
| `REQ-001` / `AC-001`：关于页与元数据 GitHub 链接为指定仓库；仅用户仓库与 FAQ 链接 | **通过** | 静态 HTML、运行时 DOM、实际 `/config` 均已核对 |
| `REQ-002` / `AC-002`：移除原作者其他链接/按钮；门禁与回环入口通过 | **通过** | 关于区两个链接；旧按钮不存在；`check`、`test:check`、专项 8/8、回环 Chrome、安全 10/10 |
| `REQ-003` / `AC-003`：保留 GPL 署名、版权注释、根许可证与本地 FAQ | **通过（按追加范围解释）** | 中英署名、`meta name="author"`、Font Awesome 注释、`LICENSE` 未删除；FAQ 文件保留，捐赠条目删除属 U-002/U-005 授权。TASK 可补一句“U-002/U-005 局部取代 AC-003 的 FAQ 内容保留”以消除字面歧义。 |
| `REQ-004` / `AC-004`：语言包 GitHub 文案、FAQ 捐赠、当前文档 URL、历史快照不改 | **通过** | 49 个语言包仅 `github_title`；FAQ 无捐赠；当前文档 URL 扫描通过；历史 `docs/tasks/T-0003`/`T-0005` 未改 |
| `REQ-005` / `AC-005`：README Support/FUNDING 删除、身份/支持/贡献声明改正、继承文档标注 | **通过** | README/CONTRIBUTING/FAQ/issue template + 继承文档；FUNDING 不存在；专项测试 8 项覆盖 |
| 用户入口视觉确认 | **待用户确认** | 本轮独立 Chrome 目视两图标、tooltip WispDrop；但 TASK 仍把用户确认列为待办，审查者不能代替用户作正式确认 |
| 远程仓库/FAQ 可达性 | **待确认** | `https://github.com/Vikrant-Aleph/WispDrop` 未联网核验；本机 `origin` 仍为 `Vikrant-Aleph/PairDrop.git`。若仓库名/分支/FAQ 路径不同，外链会 404；这是用户指定的外部依赖，不是本轮本地实现缺陷 |

## 6. 未验证事项、剩余风险与记录处理

- **未验证**：真实已安装 PWA 的浏览器更新提示/安装升级、其他浏览器（Firefox/Safari/iOS/Android）、真实外链点击、声音/字体等完整应用回归、Docker 构建/运行、托管 CI、远程仓库及 FAQ 的在线可达性、浏览器 console 完整日志。
- **边界**：首次已打开的旧页面在 SW 更新后仍需刷新/下次访问；真实 PWA 升级提示未测；继承文档仍保留上游 CLI/镜像名与 `pairdrop.net`/`ghcr.io/schlagmichdoch/pairdrop` 等上游资源，已明确标注。
- **剩余风险**：R-004 作为 P3 可选门禁改进维持 `DEFERRED`；远程 URL 与用户入口确认属最终验收边界；README 顶部“in your web browser”指向仓库而非在线实例（无 WispDrop 部署 URL 可核验）。
- **记录处理**：本轮将 FIXES 的 R-001/R-002/R-003、U-001～U-005 状态同步为 `VERIFIED`，R-004 维持 `DEFERRED`；TASK 同步 REVIEW-002 与最新状态。`INDEX`/`PROGRESS` 的“待独立复审”父状态不由审查者擅自改写，建议维护方在验收收尾时同步。FIXES 的早期 `7/7` 计数已在台账按最终 `8/8` 更正；不构成代码/测试缺陷。

## 7. 结论、复审范围与下一步

**结论：通过（限当前未提交候选、本机回环与本轮旧缓存升级验证范围）。** 原审查 R-001/R-002/R-003 已真正修复并独立复验；R-004 维持 P3 暂缓且有充分依据；U-001～U-005 均已独立核对；未发现新的 P0/P1/P2 缺陷。审查循环可以结束。

本结论不等于正式验收、合并或发布：用户入口确认、远程仓库/FAQ 可达性、真实已安装 PWA 的浏览器升级提示仍未完成或未验证；R-004 不提供常设回归保护。建议负责人请用户实际确认关于页入口后，按当前候选与 REVIEW-002 办理最终验收记录；不自动归档、合并或发布。

**复审范围（若后续仍有改动）：**

- 若只同步 INDEX/PROGRESS/TASK 记录或用户确认：无需重跑源码门禁；核对状态一致性与用户确认记录即可。
- 若再改源码/文档/语言包：重跑 `node --test docs/tasks/T-0006-about-links/tests/about-links.test.mjs`、`node docs/tasks/T-0006-about-links/evidence/legacy-config-probe.mjs`、`node --test dev/checks/opfs-download-worker.test.mjs`、`npm run check`、`npm run test:check`、`npm run test:security`、`node --test dev/checks/loopback-start.test.mjs`、`git diff --check`，并重算 [candidate-manifest.txt](evidence/candidate-manifest.txt) 的逐文件哈希/聚合指纹。
- 若再改 `cacheVersion` 或 SW 预缓存：额外验证旧 profile 的缓存清理/刷新 DOM；不能用新 profile 通过替代旧缓存升级证据。
- 若改 `docs/faq.md`/README/语言包：额外用 headless Chrome 核对关于区两个链接、tooltip、旧按钮不存在，并扫描当前文档无旧仓库/捐赠路径；U-002/U-005 的范围变化应同步到 TASK 的 AC 文字。

**下一步：** 请负责人请用户确认关于页入口，并按 REVIEW-002 办理最终验收；R-004 若要做常设门禁，另列后续任务/Issue，不在本任务内顺带修改 CI。审查者不代为合并、发布、归档或修改业务源码。