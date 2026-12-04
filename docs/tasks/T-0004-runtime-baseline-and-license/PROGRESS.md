# T-0004 PROGRESS

- 2026-12-05 恢复：`D:\project\WispDrop` / `dev-custom` @ `372814c`，唯一 worktree，暂存区空；工作区含 T-0001/T-0002 既有未提交成果与 T-0003 `C02`。本任务不改写这些记录。
- 初始复现：`npm run check` 退出 1，报告 `lang/pt.json` 未预缓存、OG/Twitter 指向缺失的 `logo_transparent_512x512.png`、通知图标指向缺失的 `logo_transparent_128x128.png`；`npm run test:check` 24/24 通过；`git diff --check` 退出 0。
- 环境：Node `v24.18.0`、npm `11.16.0`、Chrome `158.0.8127.108`；`npm ci --ignore-scripts --no-audit --no-fund` 从本机缓存安装 72 包，退出 0；Docker 未安装。
- W-001 `DONE`：OG/Twitter 改用现有 `android-chrome-512x512.png`，通知图标改用现有 `favicon-96x96-notification.png`，SW 预缓存补 `lang/pt.json`；`npm run check` 0 problem / 退出 0，`test:check` 24/24，`git diff --check` 0。
- W-002 `DONE`：`package.json` 与锁根记录改 `GPL-3.0-only`，作者恢复上游署名；根 `LICENSE` 未改（`git diff --quiet -- LICENSE` 退出 0）；改后 `npm ci` 仍退出 0。
- W-003 `DONE`：新增 `THIRD-PARTY-NOTICES.md`、`licenses/MIT-qrcode-svg`；README 增许可/溯源小节；Dockerfile 增 OCI 许可与源码标签；`.dockerignore` 保留通知与 `licenses/`；`zip-release.yml` 固定 checkout 并注入许可文件。`github-image.yml` 的同类标签改动因该文件 CRLF 存储 + 既有行尾空格会使 `git diff --check` 失败而回退，改由 Dockerfile 标签覆盖。未产出任何镜像或 ZIP。
- W-004 `DONE`：回环启动（127.0.0.1:3210，隔离 `{"iceServers":[]}`）后实测 `/` 200、`/config` 200、原生 WS `ws-config`/`display-name`/`ping`→`pong`；两个独立 Chrome profile 互相发现并建立 DataChannel，Unicode 多行文本往返一致，65,536 B 文件落盘 SHA-256 一致；SW `activated` 且 `lang/pt.json` 与两个图标进入 `pairdrop-cache-v1.11.3`，负对照不命中。详见 [IMPLEMENTATION-001](IMPLEMENTATION-001.md#21-http-与-websocket仅回环)。
- W-005 `DONE`：实施记录、本进度、索引登记；同步 [docs/development.md](../../development.md) 的门禁与验证描述。未提交、未推送、未合并、未发布。
- 并发说明：本任务运行期间另一会话于 00:53–00:55 写入 T-0003 的 `REPORT-001`/`PROGRESS`/`TASK` 并更新索引；本任务未改写这些文件，只在索引追加 T-0004。前序任务的候选哈希是快照时点，当前工作区已被本任务改动（`public/index.html` 的 T-0003 记录哈希 `e933c0d4…` 现为 `418bcc24…`），不可再用旧哈希识别当前字节。
- 未决/风险：无实际分发产物，发布候选 commit/tag **待确认**；Font Awesome Pro 图标、heic2any 捆绑 libheif 的许可**待确认**；Docker/托管 CI/浏览器矩阵/TLS/代理/`npm audit` 未验证；`GPL-3.0-only` 为保守标读，待负责人确认。可访问范围仅本工作区 `D:\project\WispDrop` / `dev-custom`。

## 2026-12-05（Asia/Shanghai）｜REVIEW-001 问题核实与修复

- 输入：[REVIEW-001](REVIEW-001.md)（首轮独立审查，结论通过；无 P0/P1）。逐项核实后 R-001 由“待验证”升级为**成立**：以固定 SHA 的 action 源码证实 `metadata-action` 默认输出 `org.opencontainers.image.licenses`（仓库 SPDX 或空串）、`build-push-action` 按行序传 `--label`、buildx `listToMap` 后值覆盖前值，故可能覆盖 Dockerfile 标签。R-002–R-004 均为事实性成立；审查 §3 的措辞备注（无原编号，记为 N-001）亦成立。台账见 [FIXES](FIXES.md)。
- 修复（全部 `FIXED_PENDING_REVIEW`，主开发不自行 `VERIFIED`）：
  - R-001：`github-image.yml` 的 metadata 步骤显式追加 `org.opencontainers.image.licenses=GPL-3.0-only`；同文件从索引的 CRLF 规范为 LF 并清除一处既有行尾空格，使 `git diff --check` 保持 0（`git diff -w` 仅 7 行新增）。未改 `Dockerfile` 的 `LABEL`。
  - R-002：`zip-release.yml` 在归档前生成 `pairdrop-cli/SOURCE`（仓库、标签、commit、许可与第三方源码指引）；本地用虚构值复演真实 `run` 块，归档 14 条目含 `SOURCE`，演练物已删。
  - R-003：通知不再链接未分发的 `docs/`，改为纯文本指引；脚本核对 6 个链接中 5 个本地目标全部存在、无 `docs/` 链接。
  - R-004：`AGENTS.md` 的旧 `ISC` 表述改为已对齐 `GPL-3.0-only` 并保留原约束。
  - N-001：通知中“or later”位置更正为“第 14 条正文与附录模板两处”；历史 `IMPLEMENTATION-001` 原文未改，由台账补充。
- 验证：`npm run check` 0 problem / 退出 0；`npm run test:check` 24/24；`git diff --check` 0；T-0003 品牌专项 5 通过/0 失败/1 跳过；`js-yaml` 解析两个工作流通过；归档与链接检查见 [FIXES §2](FIXES.md#2-全量验证本轮实际执行)。
- 交付判定：局部修复，未新增 `IMPLEMENTATION`；原始审查与历史实施报告全文未改。当前候选为未提交工作区，T-0004 修复涉及 6 个文件，哈希与受影响声明见 [FIXES §1](FIXES.md#1-修复后候选与受影响文件)。未提交、未推送、未合并、未发布。
- 未验证/剩余风险：Docker/GHCR 未执行（R-001 运行时标签、R-002 `${{ }}` 展开）；无 P0/P1 新发现；任务级许可待确认项沿用上节，未关闭。

## 2026-12-05（Asia/Shanghai）｜复审结束与原地归档

- 独立复审 [REVIEW-002](REVIEW-002.md) 通过：R-001–R-004、N-001 均 `VERIFIED`；无新 P0/P1/P2。修复文件哈希与复审证据见 [FIXES §1](FIXES.md#1-修复后候选与受影响文件)、[REVIEW-002 §4](REVIEW-002.md#4-验证记录真实环境与结果)。
- 负责人 2026-12-05 指示“结束审查循环，归档”；按稳定路径、原地归档策略生成 [REPORT-001](REPORT-001.md)，[TASK](TASK.md) 生命周期置 `DONE（原地归档）`，任务从 [索引](../INDEX.md) 活动区移入历史区；目录、任务 ID 与未提交候选不变。
- 边界：未提交、未推送、未合并、未发布（`NOT_MERGED` / `NOT_RELEASED`）；分发产物未构建，Docker/GHCR、runner 展开、许可待确认项与浏览器矩阵等开放项保留在 [REPORT-001 §剩余限制](REPORT-001.md#剩余限制与开放项)。归档不自动重开；后续处理开放项需获授权或新任务。