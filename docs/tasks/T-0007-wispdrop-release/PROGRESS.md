# PROGRESS｜T-0007 图标接入、双语 README 与公开发布清理

- 2026-12-07（Asia/Shanghai）｜阶段：`DONE`（原地归档；第 3 轮复审 REVIEW-003 通过；主提交 `f1394d623e761a4ee4151d75e01b1f619c0eb21f` 已推送到 fork `origin/master`）。记录目录已按用户要求由七个未编号目录归并为 `docs/tasks/T-0007-wispdrop-release/`；逐轮笔记见 [history/](history/README.md)，原目录删除。
- 工作区：`D:\project\WispDrop`，分支 `master`，HEAD `172f18dae66921d2c7f04580fba3ae79c24034c7`；相对本地已知分叉基线 `372814cf19d13dcc77300b23f4ff9f638458bb42` 领先 7 个已提交差异，未推送；无暂存差异；单一 worktree。
- 候选：117 个已提交路径（提交 `f1394d623e761a4ee4151d75e01b1f619c0eb21f`；17 删除、86 修改、14 未跟踪），[candidate-manifest.json](candidate-manifest.json) 原始字节 SHA-256 `97f67fe8662d77eeaedd0f1989cac36424a1d9cb5557d9356737edf795a07b9b`。清单排除本记录目录；七个逐轮记录已并入该目录，故路径数较归并前的 123 少。修复前 121 路径清单 `7707efcb…` 只对应第 1 轮送审候选。
- 候选含 `AGENTS.md` 的 +62 行长期工程规则（环境/负责人追加，非本轮产品改动）。负责人 2026-12-07 已确认**随候选提交**（REVIEW-002 U-008 解决）；提交范围含该文件，但不含推送/发布授权。
- 审查：[REVIEW-001](REVIEW-001.md) 列出 R-001～R-005；[REVIEW-002](REVIEW-002.md) 独立复验并标 R-001～R-005 `VERIFIED`，新发现 R-006（记录一致性）由主开发修正；[REVIEW-003](REVIEW-003.md) 复验 R-006 并判 `VERIFIED`。处理状态见 [FIXES](FIXES.md)；`VERIFIED` 均转录审查者结论。
- 本轮（2026-12-07）只改记录：修正 TASK 的 117 路径、为 001 加历史边界、新增 [IMPLEMENTATION-002](IMPLEMENTATION-002.md)、更新 FIXES/PROGRESS/INDEX。产品代码未变，故未重跑产品门禁；复跑清单校验与记录链接校验。

## 工作项

| 项 | 状态 | 说明 |
| --- | --- | --- |
| W-01 R-001 历史测试修复 | DONE | T-0006 完整测试 8/8；见 FIXES/R-001 |
| W-02 R-002 记录与索引 | DONE | T-0007 已入 INDEX；新增本 PROGRESS；TASK 已更新 |
| W-03 R-003 CLI 上游拦截 | DONE | 未显式确认的 `pairdrop.net` 配置在发送前退出；CLI 3/3 |
| W-04 R-004 持久图标门禁 | DONE | 新增 icon-assets 测试并纳入 `test:check`；4/4 且变异校验可失败 |
| W-05 R-005 死符号清理 | DONE | 4 个 symbol 删除；7 个自绘 symbol 仅格式化为多行 |
| W-06 全量回归 | DONE | 见下方命令记录 |
| W-07 独立复审（第 2 轮） | DONE | [REVIEW-002](REVIEW-002.md)：R-001～R-005 `VERIFIED`；新发现 R-006 |
| W-08 R-006 记录一致性修复 | DONE（待复审） | TASK 117、001 历史边界、新增 IMPLEMENTATION-002；`FIXED_PENDING_REVIEW` |
| W-09 U-008 提交范围 | DONE | 负责人 2026-12-07 确认 `AGENTS.md` 随候选提交；范围不含推送/发布 |
| W-10 第 3 轮独立复审 | DONE | [REVIEW-003](REVIEW-003.md)：R-006 `VERIFIED`；U-008 记录确认；产品代码未变 |
| W-11 原地归档 | DONE | 用户 2026-12-07“归档吧”；INDEX 移入历史并标 `DONE`；目录/ID 不变 |
| W-12 正式提交与推送 | DONE | 主提交 `f1394d6` 推送到 fork `origin/master`（`372814c..f1394d6`）；未合并上游、未发布 |

## 命令与结果（修复后）

| 命令 | 结果 |
| --- | --- |
| `npm run check` | 退出 0；28 JS、56 JSON、170 资源引用，0 问题 |
| `npm run test:check` | 退出 0；28/28（检查器、安全单测与新增图标资产测试合计） |
| `node --test docs/tasks/T-0006-about-links/tests/about-links.test.mjs` | 退出 0；8/8（修复前 6/8） |
| `node --test dev/checks/cli-instance.test.mjs`（`WISPDROP_BASH`=Git Bash） | 退出 0；3/3 |
| `node --test dev/checks/icon-assets.test.mjs` | 退出 0；4/4；变异校验三处均被捕获 |
| `node --test dev/checks/readme-locales.test.mjs dev/checks/transfer-flow.test.mjs dev/checks/opfs-download-worker.test.mjs dev/checks/loopback-start.test.mjs dev/checks/cli-instance.test.mjs` | 退出 0；35/35 |
| `npm run test:security` | 退出 0；10/10（本机回环） |
| `git diff --check` | 退出 0（仅既存 LF/CRLF 提示） |
| `git diff --exit-code 372814c -- LICENSE` | 退出 0 |

## 未决/风险

- 真实已安装 PWA 的系统级图标刷新、Android/iOS 桌面、社交抓取、远程仓库/FAQ 可达性、Docker/CLI 产物、托管 CI、生产 HTTPS/TURN 仍未验证（沿用 REVIEW-001 U-001/U-002/U-004）。
- 完整首发范围 `372814c..HEAD` 未逐行重审（U-005）；T-0007 结论只覆盖当前未提交候选。
- R-003 为行为收紧：有意使用上游 PairDrop 的用户需用 `-d` 显式确认一次；旧配置不会被自动迁移；大小写/无尾斜杠/带端口的手改变体未拦截（P3 可选，需授权）。
- `AGENTS.md` +62 行随候选提交已由负责人确认（2026-12-07，REVIEW-002 U-008）；仍未授权提交以外的推送/发布操作。
- 未提交、未合并、未推送、未发布；跨 worktree 不会自动共享本候选或记录。
- 已按用户指令完成：2026-12-07 原地归档；同日“正式推送”授权后，主提交 `f1394d6` 已推送到 fork `origin/master`。未合并上游、未打标签、未发布；真实 PWA/远程/Docker/CI 与完整首发仍须在发布前补验。