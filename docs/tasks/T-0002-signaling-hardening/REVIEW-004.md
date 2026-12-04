# REVIEW-004｜T-0002 C04 聚焦复审

任务：T-0002｜轮次：004（C04 聚焦复审）｜日期：2026-12-04 Asia/Shanghai｜审查者：`security-review`，独立只读审查 Agent，未参与实施或修复。关联 [SPEC-001](SPEC-001.md)、[PLAN-001](PLAN-001.md)、[IMPLEMENTATION-004](IMPLEMENTATION-004.md)、[FIXES](FIXES.md)；前卷 [REVIEW-001](REVIEW-001.md)、[REVIEW-002](REVIEW-002.md)、[REVIEW-003](REVIEW-003.md)。基准 `372814cf19d13dcc77300b23f4ff9f638458bb42`；当前候选 `C04`，工作区 `D:\project\WispDrop` / `dev-custom`，未提交。

**结论：`PASS`（仅限 C04 的 CI/授权/候选范围）。** C04 相对 C03 只新增/修改了三个候选文件：`security-integration.yml` 新工作流、`docs/development.md`、`DECISIONS.md`；服务端安全代码、客户端、依赖、锁、现有 `engineering-checks.yml` 均未变。24/24 逐文件哈希与聚合 `b882238cb688a54c17190011a9c0807c80b3a5ddf737f3e4cbc2200371137865` 精确命中。新工作流与现有离线工作流同构、只读权限、固定 SHA、无 secrets/写权限/产物上传，安装步骤与 `test:security` 均符合负责人 D-007 授权；`offline-checks` 保持无依赖且仍受 4 个既有 `public/` 问题影响，托管 CI 未执行。R-009 可在“静态配置/负责人授权”范围内标 `VERIFIED`，但不能记为托管 CI 已通过。D-005 接受与 D-007 授权记录一致；D-006 的内容/负责人确认一致，但其 `REPORT-001.md` 链接是尚未生成的前向引用（R-015）；`FIXES` 表头和 R-007 仍留有 C03 旧口径（R-016）。二者是记录收尾，不是 CI/安全候选阻断项。C04 可作为负责人正式验收的输入；正式验收时生成 `REPORT-001.md` 会使 D-006 引用生效。**PASS 不等于正式验收、合并、发布或部署，也不代表托管 CI、真实代理/浏览器/DataChannel、SEC-05–07/EXT 已验证。**

## 1. 候选身份与差异

- `git status --short --branch --untracked-files=all`：仅 `dev-custom`，无暂存差异；9 个已跟踪修改路径未变；新增 `security-integration.yml` 为未跟踪文件。`public/`、`package-lock.json`、`LICENSE`、`.npmrc`、`Dockerfile`、常规 Compose 和现有 `engineering-checks.yml` 无差异；依赖未改。
- 按 [IMPLEMENTATION-004 的候选表](IMPLEMENTATION-004.md#L21-L50) 重新计算 24 个逐文件 SHA-256：**24/24 与表一致**；严格路径排序（这些路径全为 ASCII，与 UTF-16 码点序一致）拼接 `path + TAB + lowercaseSha256 + LF` 的 UTF-8 清单聚合为 **`b882238cb688a54c17190011a9c0807c80b3a5ddf737f3e4cbc2200371137865`**，与记录一致。
- 以 C03 的 [IMPLEMENTATION-003 表](IMPLEMENTATION-003.md#L16-L40) 逐项对照：**只有三个候选变化**，无新增/移除其他路径。变化为新增 `.github/workflows/security-integration.yml`（`30c540c1…`）、`docs/development.md`（`1f153c44…`）、`DECISIONS.md`（`73ea736b…`）；其余 20 个路径哈希不变。特别是 `server/ws-server.js`、`server/client-ip.js`、`server/peer.js`、`server/server.js`、`server/index.js`、`server/helper.js`、`server/pair-key-store.js`、`server/rate-limiter.js`、`server/room-registry.js`、`dev/checks/security.integration.test.mjs`、`dev/checks/security-unit.test.mjs`、`package.json`、`docs/host-your-own.md`、`docs/architecture.md`、`dev/nginx/default.conf`、`docker-compose-dev.yml` 和现有 `engineering-checks.yml`（`1bd9b41c…`）均与 C03 相同。`SPEC-001.md` 保持 `e8c315bd…`。
- 现有 `engineering-checks.yml` 未改，仍只有 `offline-checks`：`NPM_CONFIG_OFFLINE: 'true'`、`npm run test:check`、`npm run check`；新工作流独立。T-0001 验证依赖哈希仍与 T-0001 IMPLEMENTATION-004 一致；`TASK.md`、`INDEX.md`、`PROGRESS.md`、`FIXES.md`、`IMPLEMENTATION-004.md` 及审查/验收记录按记录不纳入聚合，指针另核。
- 本审查只读取、复跑命令和创建本文件；未修改源码、记录、依赖或锁，未安装依赖，未提交、推送、切换分支、stash、reset 或 clean。

## 2. 独立运行与证据

环境：Windows NT `10.0.26300.0`，PowerShell `5.1.26100.9818`，Node `v24.18.0`，npm `11.16.0`，Git `2.51.1.windows.1`。依赖为工作区既有安装；本审查**未重复 `npm ci`**，未改 `package-lock.json`。

| 命令 / 方法 | 独立结果 |
| --- | --- |
| `npm run test:security` | **9 通过 / 0 失败**；与 C02/C03 相同的合成 `ws` 集成覆盖。 |
| `npm run test:check` | **24 通过 / 0 失败**；既有检查器 14 + 安全单测 10。 |
| `npm run check` | 退出 1；**23 JS、56 JSON、165 资源引用，4 个问题**：`lang/pt.json` 未预缓存；OG/Twitter 512 图缺失（各一条）；通知 128 图缺失。均为既有 `public/` 问题，无新增。 |
| `node --check` / `git diff --check` | 候选 11 个 JS 全部退出 0；`git diff --check` 退出 0，仅 LF→CRLF 提示。新 YAML 无制表符/尾随空白；`git diff --check` 不覆盖未跟踪文件，故另做文本检查。 |
| 新工作流结构/安全核对 | 自写只读结构检查：顶层键 `name/on/permissions/jobs`、2 空格缩进、无 tab/尾随空白、`branches: [dev-custom, master]`、`permissions: contents: read`、固定 SHA checkout/setup、`persist-credentials: false`、Node `24.18.0`、`timeout-minutes: 10`、`npm ci --ignore-scripts --no-audit --no-fund`、`npm run test:security`；无 secrets/写权限/上传/发布/部署/`pull_request_target`/`continue-on-error` 步骤。仅注释出现 “no publish credentials”。本机无 YAML 解析器/actionlint，未做 schema 解析。 |
| 未独立复跑 | 托管 GitHub Actions、真实 Ubuntu runner/registry 可达性、YAML schema/actionlint、`npm ci` 的 72 包本地复跑（本轮未重复，依据既有工作区）、真实 Nginx/Cloudflare、浏览器/PWA/Android、DataChannel、Docker/Compose、公网 STUN/ICE、生产配置。 |

## 3. 新 CI 工作流与 R-009

### 结构与安全

- [security-integration.yml](../../../.github/workflows/security-integration.yml) 与 [engineering-checks.yml](../../../.github/workflows/engineering-checks.yml) 同构：`pull_request`/`push` 均限 `dev-custom`、`master`；顶层 `permissions: contents: read`；`actions/checkout@b4ffde65…`、`actions/setup-node@49933ea5…` 与 T-0001 工作流相同 SHA；`persist-credentials: false`；Node `24.18.0`；`timeout-minutes: 10`。
- 步骤仅 `npm ci --ignore-scripts --no-audit --no-fund` 和 `npm run test:security`；`--ignore-scripts` 避免安装生命周期脚本，`--no-audit/--no-fund` 减少附加网络/输出。没有 `secrets`、`write` 权限、`upload-artifact`、发布/部署步骤或 `pull_request_target`；PR 代码在此作业中以只读 token 运行，测试代码本身可执行但无可泄露的 secrets/写权限。
- **独立性：** 现有 `offline-checks` 哈希和内容未变，仍保持 `NPM_CONFIG_OFFLINE=true` 与无依赖命令；新作业不修改它。新作业安装依赖是负责人授权的新增 CI 策略（D-007），不是对离线门禁的替换。
- **整体 CI 仍可能红：** `offline-checks` 仍会因 4 个既有 `public/` 资源问题退出 1；新作业即使通过，整体 workflow 集合也不保证全绿。文档、D-007、IMPLEMENTATION-004 和 PROGRESS 均明确这一点。
- **未验证：** 托管 runner 未执行；YAML 结构为自写只读检查而非 YAML schema/actionlint；registry 网络、安装耗时、runner 环境未验证。不得记为 CI 已通过。

### R-009 状态

- **可标 `VERIFIED`（静态配置/负责人授权范围）。** 新作业实现了 R-009 所需的“安装锁定依赖后运行 `test:security`”，并保持 `offline-checks` 不变；负责人 D-007 授权记录与工作流字段一致。`FIXES` 当前为 `FIXED_PENDING_REVIEW`，复审后可更新。
- **不能标为托管 CI 已验证/通过。** 托管运行未执行；YAML schema 未机器解析；真实 registry/runner 未验证。若托管运行失败，R-009 应重新打开。

## 4. D-005 / D-006 / D-007 与台账

### D-005（负责人接受）

- [DECISIONS D-005](DECISIONS.md#L32-L38) 标题与正文记录负责人 2026-12-04 明确接受残余猜测/共享预算 DoS，并明确“仅覆盖本轮 SEC-02 范围”；[TASK](TASK.md#L6-L9)、[PROGRESS](PROGRESS.md#L7-L9)、[FIXES R-004](FIXES.md#L10)、[IMPLEMENTATION-004](IMPLEMENTATION-004.md#L7) 与之一致。
- 没有把接受扩大为 SEC-05–07、真实代理/浏览器、容量或正式验收已完成；D-005 明确“不覆盖”这些范围。**内容一致，可确认。**

### D-006（AC-003 解释）

- [DECISIONS D-006](DECISIONS.md#L40-L45) 记录负责人确认“同一来源/解析函数”的解释，`/ip` 完整地址、IPv6 限额键 /64、不要求字符串相等；未修改已批准 `SPEC-001.md`（哈希保持原值）。[TASK](TASK.md#L6)、[PROGRESS](PROGRESS.md#L9)、[FIXES R-014](FIXES.md#L20) 与 `IMPLEMENTATION-004` 与之一致。
- **记录收尾问题 R-015：** D-006 第 44 行写“正式验收记录为 `REPORT-001.md`”，但 `REPORT-001.md` 当前不存在；[TASK](TASK.md#L3-L9) 与 [PROGRESS](PROGRESS.md#L5) 均明确正式验收记录“随后生成”。这是前向引用/尚未生效的链接，不是安全或 CI 失败，但当前记录与实物不一致。正式验收生成 `REPORT-001.md` 后链接自然生效；如不生成，应改为“待 REPORT-001 记录”。

### D-007（CI 授权）

- [DECISIONS D-007](DECISIONS.md#L47-L52) 明确授权新增独立 `security-integration` 作业，限定 `dev-custom`/`master` 的 PR/Push、`npm ci --ignore-scripts --no-audit --no-fund` + `npm run test:security`、只读 `contents`、固定 SHA、`persist-credentials: false`、10 分钟超时、无 secrets/发布/产物；与工作流逐项一致。D-007 并明确 `offline-checks` 不改、托管未运行、整体 CI 不一定绿。
- **未发现授权扩大**：没有据此修改服务端安全代码、客户端、依赖声明/锁或现有离线门禁；没有把 CI 通过写成真实浏览器/代理/DataChannel 验收。
- **台账收尾问题 R-016：** `FIXES` 表头仍写“聚合待记录”，R-007 仍写“23 文件”，与 C04 的 24 文件/`b882…` 不一致；这是复审后的台账更新项，不影响候选代码或新 CI 作业。台账不在候选聚合内，更新不会改变 C04 的 24 文件哈希。

## 5. 新发现（R-015 起）

### R-015 / P2 / CONFIRMED — D-006 引用尚未生成的 REPORT-001

- 位置：[DECISIONS D-006](DECISIONS.md#L40-L45)；关联 [TASK](TASK.md#L3-L9)、[PROGRESS](PROGRESS.md#L5)。
- 证据：`D-006` 写“正式验收记录为 REPORT-001”，Markdown 链接目标 `REPORT-001.md` 当前不存在；TASK/PROGRESS 说明 C04 通过 REVIEW-004 后才生成正式验收 `REPORT-001`。链接/时态与当前实物不一致。
- 影响：正式验收前读者可能误以为验收记录已存在；不影响 C03/C04 代码、CI 工作流或负责人对 D-006 内容的确认。P2 记录收尾。
- 建议：在生成 `REPORT-001` 后保留链接；若不能立即生成，把 D-006 改为“拟/待记录于 REPORT-001”，正式验收时再补链接。不要在验收记录未生成时把 D-006 写成已存在的正式记录。

### R-016 / P2 / CONFIRMED — FIXES 表头/R-007 仍为 C03 旧口径

- 位置：[FIXES](FIXES.md#L3-L13)；关联 [IMPLEMENTATION-004](IMPLEMENTATION-004.md#L23)、[PROGRESS](PROGRESS.md#L16)。
- 证据：FIXES 表头写当前 C04“聚合待记录”，而 IMPLEMENTATION-004/PROGRESS 已记录 `b882238c…`；FIXES R-007 仍写“严格路径排序 23 文件”，C04 候选已是 24 文件（新增安全 CI 工作流）。R-009 仍为 `FIXED_PENDING_REVIEW`，符合复审前状态，复审后可改 `VERIFIED`。
- 影响：台账与候选实物不同步，正式验收前可能引用旧哈希/旧文件数；不改变 C04 候选哈希（FIXES 不在聚合内），不影响 CI 安全结论。P2。
- 建议：复审后更新 FIXES 表头为 C04 聚合、R-007 为 24 文件、R-009 为 `VERIFIED`（静态/授权；托管未验证），并在正式验收记录中引用。

**未发现 R-017 起的新代码、CI 安全或权限问题。** 新工作流没有 secrets/写权限/上传/发布路径；`offline-checks` 未改变；服务端/客户端/依赖/锁未变。

## 6. 未验证与范围外

- **托管 CI：** 未执行；YAML schema/actionlint 未做；runner 网络、registry 可达性、`npm ci` 实际耗时/结果未验证。R-009 只在静态配置/授权范围内 `VERIFIED`。
- **整体 CI：** `offline-checks` 仍受 4 个既有 `public/` 问题影响而退出 1；新作业不会修复它；不能把“任一 workflow 绿”当作整体绿。
- **真实环境：** 真实 Nginx/Cloudflare、浏览器 Chromium/Firefox/Safari/iOS、旧 PWA/Android、DataChannel、Docker/Compose、公网 STUN/ICE、生产配置均未验证。
- **本地复跑：** 本轮未重复 `npm ci`（72 包/退出 0 只依据既有记录）；未安装/改锁。`test:security` 9/0 使用工作区现有依赖。
- **范围外：** R-012（SEC-06 数组增长）仍 `OPEN`；R-003 >1000 秘密截断；SEC-05–07/EXT；D-005 接受不关闭这些范围，也不代表正式验收或发布。

## 7. 结论与下一步

- **结论：`PASS`（C04 的 CI/授权/候选范围）。** 24/24 哈希与聚合精确，差异严格限于新增 CI 工作流、开发文档和 DECISIONS；新工作流与现有工作流同构、只读/固定 SHA/无 secrets/无写权限/无产物，`npm ci` 安装与 `test:security` 符合 D-007 授权；`offline-checks` 保持不变。R-009 可在静态配置/负责人授权范围内标 `VERIFIED`；D-005 接受、D-006 解释、D-007 授权内容一致。C04 可作为负责人正式验收的输入。
- **正式验收门槛：** 生成 `REPORT-001.md` 使 D-006 引用生效，并更新 FIXES 表头/R-007/R-009；完成 R-015/R-016 记录收尾。它们不是 CI/安全代码阻断项。托管 CI、真实代理/浏览器/DataChannel、SEC-05–07/EXT 和 R-012 仍未验证/未关闭，PASS 不等于正式验收、合并、发布或部署。
- **下一步：** 主开发更新 `FIXES`/`TASK`/`INDEX` 并生成 `REPORT-001`；负责人在正式验收中确认 D-005/D-006/D-007 和 R-009 的静态/托管边界；若托管 CI 未运行即要求发布，应先获得额外授权并实际执行，不把本轮 PASS 当作 CI 通过。