# REPORT-001｜T-0004 运行基线与许可/产物核对：归档记录

- 任务：T-0004｜日期：2026-12-05（Asia/Shanghai）｜对应 [SPEC-001](SPEC-001.md) / [PLAN-001](PLAN-001.md)（`APPROVED`，无替代版本）｜**审查循环结束，按负责人指示原地归档**。
- 候选：`D:\project\WispDrop` / `dev-custom` @ `372814cf19d13dcc77300b23f4ff9f638458bb42` 加**未提交工作区**（暂存区空，唯一 worktree）。修复轮 6 个文件与首轮交付文件的哈希见 [FIXES §1](FIXES.md#1-修复后候选与受影响文件)、[IMPLEMENTATION-001 §6](IMPLEMENTATION-001.md#6-本任务改动的当前文件哈希sha-256小写)；`REVIEW-002` `84a85721a401aad81ab19776be836b93e00b07223ca016484ee3739d5e573e81`，`REVIEW-001` `8b82de12…27ad`，`IMPLEMENTATION-001` `a83cd2e3…85f22d`。
- 集成 / 发布：`NOT_MERGED` / `NOT_RELEASED`。归档不是发布状态，也不授权提交、推送、合并、打标签或部署。
- 记录整理：独立审查 Agent，依据负责人 2026-12-05 的“结束审查循环，归档”指示、[REVIEW-002](REVIEW-002.md) 结论与 [FIXES](FIXES.md) 台账；未重写历史审查/实施报告。

## 负责人决定（归档依据）

| 决定 | 记录与范围 |
| --- | --- |
| 结束审查循环并原地归档 T-0004 | 负责人 2026-12-05（Asia/Shanghai）指示“结束审查循环，归档”；以当前未提交工作区为归档候选，目录与任务 ID 保持不变。 |
| 接受审查结论 | 接受 [REVIEW-002](REVIEW-002.md)：R-001–R-004 与 N-001 全部 `VERIFIED`，无新 P0/P1/P2。 |
| 未授权发布/合并 | 不提交、不推送、不合并、不打标签、不部署；Docker/GHCR、托管 CI、浏览器矩阵等未验证项保持开放。 |

## 验收结论

| 标准 | 结论与证据 |
| --- | --- |
| REQ-001 / AC-001（静态与 PWA 门禁） | **通过。** 四条既有诊断（`lang/pt.json` 预缓存、OG/Twitter 图、通知图标）在首轮修复前以真实字节复现为 4 problem/退出 1；修复后 `npm run check` 0 problem/退出 0、`npm run test:check` 24/24、`git diff --check` 退出 0；检查器与自测哈希未变（`b66efb0e…` / `6f29d81a…`）。修复轮未改门禁输入；沙箱内无法复跑已如实记录（见 §验证证据）。 |
| REQ-002 / AC-002（回环 HTTP/WS 与双浏览器） | **通过（证据分级）。** 首轮回环实测 `/`、`/config` 200，原生 WS `ws-config`/`display-name`/`ping`→`pong`，两个独立 Chrome 158 互相发现并建立 WebRTC DataChannel，SW `activated` 且 `lang/pt.json` 与图标进入 `pairdrop-cache-v1.11.3`、负对照不命中；文本往返与 65,536 B 文件的接收/SHA-256 一致来自 [IMPLEMENTATION-001](IMPLEMENTATION-001.md#22-双浏览器发现文本与文件互传) 记录，未在复审轮独立复跑。 |
| REQ-003 / AC-003（许可元数据与署名） | **通过。** 根 `LICENSE` 字节不变（`230184f6…f4809`）；`package.json`/锁根为 `GPL-3.0-only`，作者为上游署名；README/About 保留 PairDrop 链接、GPL 声明与版权注释。`GPL-3.0-only` 仍为保守标读，负责人确认属发布前事项。 |
| REQ-004 / AC-004（分发内容与来源） | **通过（静态）。** 本轮未产出镜像/ZIP/Release；工作流 action 均为 SHA 固定；CLI 归档注入 `LICENSE`、通知、`licenses/*` 与记录仓库/标签/commit 的 `SOURCE`；Dockerfile 与 GHCR metadata 的 `org.opencontainers.image.licenses=GPL-3.0-only` 一致；Font Awesome Pro（6 图标）与 heic2any/libheif 单列为待确认。 |
| 复审项 R-001–R-004、N-001 | **全部 `VERIFIED`。** R-001 静态标签接线与行尾规范化核实；R-002 `SOURCE`/归档复演；R-003 通知死链消除；R-004 指令一致性；N-001 措辞更正。运行时镜像标签与 runner `${{ }}` 展开列为发布前验证。 |

## 验证证据

| 命令或方式 | 结果 |
| --- | --- |
| 修复前复现（首轮，临时副本精确 HEAD 字节） | `npm run check` 退出 1，恰好 4 条既有诊断。 |
| 首轮门禁 | `npm run check` 0 problem/退出 0；`npm run test:check` 24/24；`git diff --check` 0。 |
| 修复轮复审（[REVIEW-002 §4](REVIEW-002.md#4-验证记录真实环境与结果)） | 沙箱内 `npm run check`/`test:check` 因 `spawnSync … EPERM` 失败（非代码诊断），Git Bash 阻断；替代复验 23 个 JS 语法 0 失败、56 个 JSON 解析 0 失败、`git diff --check` 0。 |
| 修复文件一致性 | 6 个文件哈希与 FIXES §1 相符；未改文件与 IMPLEMENTATION §6 一致。 |
| 工作流与归档 | `github-image.yml` `git diff -w` 仅 7 行新增，旧 62 个 CRLF/第 33 行 8 个行尾空格已消除；`zip-release.yml` 的 SOURCE 生成块静态断言通过，复演归档 13 条目含 `SOURCE`。 |
| 通知与指令 | 通知 6 链接中 5 个本地目标存在、无 `docs/` 链接；AGENTS 旧 `ISC` 表述消失、原约束保留。 |
| 独立审查 | [REVIEW-001](REVIEW-001.md) 首轮通过；[REVIEW-002](REVIEW-002.md) 复审通过，无新缺陷。 |
| 未执行 | Docker/GHCR 构建、托管 CI、标签发布、真实 `zip`/runner 展开、浏览器矩阵、TLS/代理、`npm audit`、提交/推送/合并/发布。 |

## 剩余限制与开放项

- **发布前验证**：R-001 的镜像 `org.opencontainers.image.licenses` 实际标签；R-002 的 runner `${{ }}` 展开与真实 `zip`；Docker/GHCR 与托管 CI。
- **许可/权利待确认（发布阻断）**：Font Awesome Pro 6 个图标的再分发权利；heic2any 捆绑 libheif 的 LGPL-3.0 义务与源码提供方式；`GPL-3.0-only` 标读需负责人/法务确认；发布候选 commit/tag 未指定。
- **运行验证边界**：浏览器仅 Chrome 158 headless 两个隔离 profile；Firefox/Safari/iOS/Android、真实手势、已安装 PWA 升级、弱网、多标签同源、TLS/反向代理/TURN 未验证；文本/文件互传为实施记录级证据，复审未独立复跑。
- **其他**：`og:image`/`twitter:image` 仍为相对 URL（既有风险，未验证抓取器）；若将来发布 npm 包，`npm pack` 会包含内部资料（无 npm 发布工作流）；候选仍未提交，无实际镜像/CLI 产物。
- **修复轮环境**：复审会话受沙箱限制，无法复跑全量门禁/Git Bash/Chrome；已以未变门禁输入、首轮结果及替代检查交叉验证，未冒充复跑。

## 集成、发布与回滚

- 集成：`NOT_MERGED`；发布：`NOT_RELEASED`。本归档不授权任何 Git 提交、推送、合并、标签、发布或部署。
- 回滚：修复轮可按 [FIXES §1](FIXES.md#1-修复后候选与受影响文件) 的 6 个文件逐字节恢复；回滚整个 T-0004 另需恢复 [IMPLEMENTATION-001 §6](IMPLEMENTATION-001.md#6-本任务改动的当前文件哈希sha-256小写) 的初始文件。均不涉及存储格式、协议、依赖或数据迁移，无需清理用户数据；未授权自动回滚。
- 跨分支/worktree：记录与未提交候选仅对 `D:\project\WispDrop` / `dev-custom` 可访问；其他工作区不会自动收到。

## 记录

- [TASK.md](TASK.md)｜[SPEC-001.md](SPEC-001.md)｜[PLAN-001.md](PLAN-001.md)
- [IMPLEMENTATION-001.md](IMPLEMENTATION-001.md)（初始交付）｜[FIXES.md](FIXES.md)（审查后修复与复审状态）
- [REVIEW-001.md](REVIEW-001.md)｜[REVIEW-002.md](REVIEW-002.md)｜[PROGRESS.md](PROGRESS.md)｜[任务索引](../INDEX.md)
- 关键产物/对象：`public/index.html` `418bcc24…1704b`、`public/scripts/ui.js` `fc2dbfcd…3100d`、`public/service-worker.js` `4ea529b9…8251`、`LICENSE` `230184f6…f4809`、`THIRD-PARTY-NOTICES.md` `a9c793c5…8201f9`。

**归档结论：T-0004 在已批准的运行基线、许可元数据与分发内容核对范围内完成，REVIEW-002 通过并原地归档；无未关闭 P0/P1，R-001–R-004 与 N-001 均 `VERIFIED`。剩余项（Docker/CI 运行时验证、许可权利确认、发布候选绑定）属发布前限制，不因归档而关闭；本结论不等于合并、发布或部署。**