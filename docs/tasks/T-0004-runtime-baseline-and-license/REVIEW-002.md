# T-0004 / REVIEW-002：审查问题修复复审（第 2 轮）

- 任务：T-0004｜审查轮次：第 2 轮独立复审｜日期：2026-12-05（Asia/Shanghai）｜审查者：独立审查 Agent（只读业务源码与运行环境；仅更新 FIXES/TASK 记录）。
- 复审对象：审查后修复台账 [FIXES](FIXES.md) 中全部 `FIXED_PENDING_REVIEW`（R-001–R-004、N-001），及其实际改动；关联首轮审查 [REVIEW-001](REVIEW-001.md) 与 [IMPLEMENTATION-001](IMPLEMENTATION-001.md)（历史报告未改）。
- 候选范围：`D:\project\WispDrop` / `dev-custom` @ `372814cf19d13dcc77300b23f4ff9f638458bb42` 加**未提交工作区**；暂存区空，唯一 worktree。本轮修复涉及 6 个文件（SHA-256 与 FIXES §1 逐一相符）：
  - `.github/workflows/github-image.yml` `b959b696…a84d051`、`.github/workflows/zip-release.yml` `7036025d…3991e6`、`THIRD-PARTY-NOTICES.md` `a9c793c5…8201f9`、`README.md` `46a77eb5…4a4a84`、`docs/development.md` `2b8fc048…e5e138`、`AGENTS.md` `13c610fc…f0e5b`。
  - 未改的关键文件仍与 IMPLEMENTATION-001 §6 一致：`Dockerfile` `9898ae5f…482ee3`、`.dockerignore` `0220a915…9462ec`、`package.json` `485d9fe1…b855f`、`package-lock.json` `19137baa…4e313`、`public/index.html` `418bcc24…1704b`、`public/scripts/ui.js` `fc2dbfcd…3100d`、`public/service-worker.js` `4ea529b9…8251`、`licenses/MIT-qrcode-svg` `86c6943c…3ad882`。
- 历史完整性：REVIEW-001 `8b82de12…27ad`（01:46:10）、IMPLEMENTATION-001 `a83cd2e3…85f22d`（01:16:55）、SPEC-001 `eec26e10…a69e8c`、PLAN-001 `9bd777d8…868b4b` 均未被修复轮改动；`git status` 中修复相关 mtime 为 01:51–01:52，其余记录 01:54–01:55 更新。

## 1. 复验结论总览

| ID | 原级别 | 修复后独立复验 | 结论 | 残余（不阻断审查） |
| --- | --- | --- | --- | --- |
| R-001 | P2（待验证） | 静态接线、标签一致性、行尾规范化均核实 | `VERIFIED`（静态） | 镜像标签需首次标签构建后 `docker inspect`；action 默认值/顺序的外部源码未独立重取 |
| R-002 | P3 | 真实 `run` 块提取、变量/heredoc 断言、归档复演 | `VERIFIED`（静态+复演） | runner `${{ }}` 展开与真实 `zip` 未执行 |
| R-003 | P3 | 通知链接枚举与目标存在性 | `VERIFIED` | 未在真实镜像/归档内打开（静态等价） |
| R-004 | P3 | 指令文字与项目元数据一致性 | `VERIFIED` | 无 |
| N-001 | P3（记录准确性） | `LICENSE` 行号与通知表述对照 | `VERIFIED` | 无 |

未发现新的实际缺陷；未沿用新 ID。所有原 ID 均保持原编号，无重开。

## 2. 逐项复验证据

### R-001 / P2：GHCR 许可证标签

- 修复位置：[github-image.yml](../../../.github/workflows/github-image.yml#L49-L69)、[Dockerfile](../../../Dockerfile#L8)。
- 静态接线核实：`metadata-action` 步骤的 `with` 含 `labels: |` 与 `org.opencontainers.image.licenses=GPL-3.0-only`（第 57–58 行，值缩进 2 级）；`build-push-action` 使用 `labels: ${{ steps.meta.outputs.labels }}`（第 69 行）；`Dockerfile` 保留同值 `LABEL`，两处一致，无其他标签来源。
- 行尾规范化核实：HEAD 版本实测 2,049 B、62 个 CRLF、0 个纯 LF，第 33 行有 8 个行尾空格；当前文件 0 个 CRLF、无行尾空格；`git diff -w` 仅 7 行新增（注释 + `labels`），`git diff --summary` 无模式变化，`git diff --check` 退出 0。固定 SHA、`on` 触发、权限、tags 引用均未变。
- 结论：原缺陷（工作流仅传 metadata-action 自动标签、可能覆盖 Dockerfile）在静态层面已补上显式值：目标标签随 `labels` 传给构建，且与 Dockerfile 同值。最终标签仍取决于 metadata-action/buildx 的实际合并顺序（实施记录以固定 SHA 外部源码核实，本轮未重取）；**运行时镜像标签仍属发布前验证项**：本机无 Docker、未执行 GHCR。

### R-002 / P3：CLI 归档来源版本

- 修复位置：[zip-release.yml](../../../.github/workflows/zip-release.yml#L29-L48)。
- 真实 `run` 块（按 YAML 块标量缩进 10 提取，14 行）逐行核实：`SOURCE_REPOSITORY/SOURCE_REF/SOURCE_COMMIT` 三个 `env` 均有定义（第 31–33 行）；脚本使用的同名变量全部有定义；heredoc `<<EOF` 的终止符在剥离缩进后位于列 0；无制表符；`cat pairdrop-cli/SOURCE` 只输出仓库/标签/commit/许可以及指引，不含凭据。
- 归档复演：以仓库 URL、`v0.0.0-rehearsal`、40 个零的 SHA 为虚构值生成 `SOURCE`（356 B，字段与顺序正确），应用工作流的 `exclusions: '*.git*'` 后打包，得到 **13 个条目**：`SOURCE`、`LICENSE`（35,823 B）、`THIRD-PARTY-NOTICES.md`（4,909 B）、4 份 `licenses/*`、6 个 CLI 脚本；`SOURCE` 含 `Repository`/`Release tag`/`Commit`/`License` 与对应源码指引。
- 与台账差异：FIXES 记录演练为 14 条目/`SOURCE|357`。复审复演为 13 条目/356 B；条目差来自演练似未应用 `*.git*`（会排除 `.gitignore`），字节差来自虚构值/行尾。两者不影响“归档含 SOURCE 且可定位 commit”的结论，建议后续引用注明复演条件。
- 结论：修复成立；未执行 GitHub runner，故 `${{ }}` 实际展开与 Info-ZIP 行为仍列入发布前验证。

### R-003 / P3：产物内通知链接

- 修复位置：[THIRD-PARTY-NOTICES.md](../../../THIRD-PARTY-NOTICES.md#L15)。
- 核实：通知共 6 个 Markdown 链接（1 个绝对 URL + 5 个本地相对链接）；5 个本地目标 `LICENSE`、4 份 `licenses/*` 全部存在；不再出现任何 `docs/` 链接。第 15 行明确说明 `docs/development.md` 不随镜像或 CLI 归档分发，改为仓库内核对指引。
- 结论：`VERIFIED`。镜像/归档内未实际打开（未构建产物），但链接与目标关系在静态与归档复演中等价。

### R-004 / P3：`AGENTS.md` 许可表述

- 修复位置：[AGENTS.md](../../../AGENTS.md#L15)。
- 核实：旧句“当前 npm `ISC` 元数据与 GPL v3 许可证不一致，另案核实”已不存在；新句明确“已由 T-0004 对齐为 `GPL-3.0-only`（另案由负责人确认该标读），后续变更须与根许可证保持一致”。根许可证/原作者版权/上游溯源、品牌内部标识等原约束逐项保留；文件其余内容与首轮读取一致。
- 结论：`VERIFIED`。`package.json`/锁根字段未变且一致（`npm run check` 本轮无法复跑，见 §4）。

### N-001 / P3：`or any later version` 措辞准确性

- 修复位置：[THIRD-PARTY-NOTICES.md](../../../THIRD-PARTY-NOTICES.md#L7)。
- 核实：通知现表述为同时出现在“第 14 条正文与附录 How to Apply These Terms 模板”，两处均属 GPL 文本自身、项目未作 or-later 授权声明。`LICENSE` 实测：“14. Revised Versions of this License.” 标题在 556 行附近，第 572–574 行含该措辞；第 639–640 行为附录模板。历史 IMPLEMENTATION-001 原文未改，由 FIXES 更正记录。
- 结论：`VERIFIED`。

## 3. 新增回归审查

- 改动仅涉及工作流、许可/通知文档与项目指令，**未改任何运行时代码、依赖、公共接口或数据**；`package.json`/`package-lock.json`/`public/`/`server/` 字节未变，无新增依赖或安装副作用。
- 工作流：所有 action 仍为 SHA 固定；`github-image.yml` 仅新增 `labels` 与注释（`git diff -w` 7 行），`zip-release.yml` 新增 `env`/`SOURCE` 生成；权限、触发条件、checkout 固定、上传路径未变；未引入浮动引用。
- 安全：`SOURCE` 由 GitHub 上下文写入环境变量后在 heredoc 中展开，不参与命令求值；仅打印仓库/标签/commit 等公开信息，无凭据。`SOURCE` 字段不含换行注入（ref/sha 来自 GitHub 受控上下文）。
- 文档一致性：通知、README、`docs/development.md`、Dockerfile 与工作流对“镜像标签/CLI SOURCE”的描述相互一致；R-003 的死链已消除，本地链接目标存在。
- 资源与清洁：工作区无演练遗留 `SOURCE`、ZIP/TGZ 或临时解析产物；`pairdrop-cli/SOURCE` 当前不存在（仅 CI 生成）；无新增后台进程/端口。
- 复审备注（非缺陷）：README 第 141–142 行称发布镜像带 `licenses` 标签，该声明依赖 R-001 的运行时效果；首次标签构建时应一并核对。正文未发现需要新编号的问题。

## 4. 验证记录（真实环境与结果）

> 环境：本轮会话为 workspace-write + 启用的审批沙箱。`npm run check` 与 `npm run test:check` 在当前环境因 `spawnSync … EPERM` 失败（23 条 EPERM 诊断、测试进程无法 spawn），Git Bash 因信号管道 `Win32 error 5` 无法启动；这是审查环境限制，不是候选代码失败。

| 验证 | 实际执行/方式 | 结果 |
| --- | --- | --- |
| 全量门禁 | `npm run check` | 退出 1；输出均为 `spawnSync … EPERM`（23 个 JS 文件），非语法/资源诊断 |
| 门禁自测 | `npm run test:check` | 退出 1；`node:test` 子进程 `EPERM` |
| 空白/行尾 | `git diff --check` | **退出 0**（仅有 LF→CRLF 提示） |
| JS 语法（替代） | 逐个 `node --check`，23 个文件 | **23/23 通过，0 失败** |
| JSON 解析（替代） | 单进程解析 56 个检查器口径 JSON | **56/56 通过，0 失败** |
| 工作流静态断言 | 按 YAML 规则提取 `run` 块、标签缩进与引用 | heredoc 终止符列 0；3 个 env 变量均定义；`labels` 值与 `build-push` 引用正确 |
| 归档复演 | PowerShell 等价步骤 + `Compress-Archive` + 条目枚举 | 13 条目（应用 `*.git*` 排除），含 `SOURCE`、`LICENSE`、通知、4 份许可 |
| 通知链接 | 枚举 6 个 Markdown 链接并检查目标 | 5 个本地目标全部存在；无 `docs/` 链接 |
| 哈希核对 | 6 个修复文件 + 8 个未改文件 + 历史报告 | 与 FIXES §1、IMPLEMENTATION §6 一致；历史报告未改 |
| Gate 输入不变性 | mtime + 哈希 + 检查器/测试哈希 | 01:51 后仅 6 个非门禁文件变化；`check-project.mjs` `b66efb0e…`、测试 `6f29d81a…` 未变 |

**门禁结论的取得方式（不冒充本轮执行）**：T-0004 初始候选在首轮已实测 `npm run check` 0 problem、`npm run test:check` 24/24；本轮修复既未改检查器/测试，也未改任何被检查的 `server/`、`public/`、`package*.json` 字节（mtime 均在 01:10 之前，修复在 01:51 之后），因此上述结果对当前候选仍然适用。本轮未重新执行成功这两条命令，不能声称“本轮复跑 0 problem/24-24”。T-0003 品牌专项（5 通过/1 跳过）本轮未复跑（环境阻断子进程/Chrome）；其输入 `public/index.html` 未变。

## 5. 未验证事项与剩余风险

- **发布前验证（非本轮缺陷）**：R-001 的 GHCR/本地镜像 `org.opencontainers.image.licenses` 实际标签；R-002 的 GitHub runner `${{ }}` 展开与 Info-ZIP 行为；托管 CI 未执行。
- **外部依据**：FIXES 引用的 metadata-action/build-push-action/buildx 源码结论未在本环境独立重取（未获外网验证授权）；修复本身已显式传入目标标签，影响面限于镜像 OCI 元数据。
- **任务级待确认项（沿用未关闭）**：Font Awesome Pro 图标再分发权利、heic2any 捆绑 libheif 的 LGPL 义务、`GPL-3.0-only` 标读、发布候选 commit/tag；Docker/浏览器矩阵/TLS/代理/`npm audit` 仍未验证。
- **记录性差异**：FIXES 的 R-002 演练计数/字节与复审复演不同（§2），属演练条件差异；不改变结论，已在 FIXES 复审记录中注明。
- **其他既有风险**：社交抓取器是否接受相对 `og:image`；若将来启用 npm 发布，`npm pack` 会包含内部资料；已安装 PWA 的升级行为未实测。

## 6. 结论

**通过（第 2 轮修复复审）；审查循环结束。** 理由：

1. R-001–R-004 与 N-001 均有真实改动、独立静态/复演证据和一致记录，全部可标记 `VERIFIED`；未发现新 P0/P1/P2 缺陷。
2. 首轮硬性验收（AC-001–AC-004）结论保持不变；本轮改动未触及产品运行路径或门禁输入，既有绿色门禁对当前候选仍然适用（本轮未能在沙箱内重跑，已用替代检查补证并如实记录）。
3. 剩余项均为已登记的发布前验证/任务级许可确认，不是本轮修复缺陷，也没有需要重开的历史 ID。

**本结论不构成最终验收、合并或发布授权。** 建议负责人按当前候选办理最终验收；对外分发前须完成 §5 的发布前验证与许可确认。

## 7. 记录同步与复审范围

- 已在本轮将 [FIXES](FIXES.md) 各条状态更新为 `VERIFIED` 并追加复审记录；[TASK](TASK.md) 生命周期/审查状态已同步。历史 REVIEW-001、IMPLEMENTATION-001 全文未改，不覆盖历史结论。
- 共享 [INDEX](../INDEX.md) 由索引唯一写入者同步（本轮审查者未改写）；其 T-0004 行仍为“修复待独立复审”的旧状态，需维护方更新。
- 若后续再改 R-001/R-002 相关文件，复审仅需覆盖：`github-image.yml` 标签接线与 `git diff -w`、`zip-release.yml` 的 `SOURCE`/归档条目、通知链接、`AGENTS.md` 一致性，并运行 `npm run check`、`npm run test:check`、`git diff --check`。

## 8. 下一步建议

由项目负责人依据当前未提交候选、本 `REVIEW-002` 与已更新状态的 [FIXES](FIXES.md)/[TASK](TASK.md) 办理最终验收；如计划对外分发，先在获授权的构建环境完成 R-001 镜像标签与 R-002 runner 展开的验证，并关闭 §5 的许可待确认项。审查者不代为验收、合并或发布。