# 实施记录 002｜第 1 轮审查修复后的当前候选

主开发 Agent；2026-12-07（Asia/Shanghai）。基准仍为 HEAD `172f18dae66921d2c7f04580fba3ae79c24034c7` 加未提交工作。本文绑定 **第 1 轮审查（R-001～R-005）修复后的候选**，取代 [IMPLEMENTATION-001](IMPLEMENTATION-001.md) 作为当前证据来源；001 保留为修复前的历史快照，不覆盖。不是独立审查或验收报告。

## 与 001 的关系

- 001 记录图标接入、双语 README 之外的第 1 轮候选自检（121 路径；`test:check` 24/24、五个专项 34/34、关于页 6/6）。这些是当轮事实，已被 [REVIEW-001](REVIEW-001.md) 引用并复算。
- 本轮按 REVIEW-001 修复 R-001～R-005，并归并记录目录；候选变为 **117 个未提交路径**（17 删除、86 修改、14 未跟踪），清单 SHA-256 见 [TASK](TASK.md)。路径数下降来自记录文件移入被排除的 T-0007 目录，不是产品文件减少。
- 本文不重复 R-001～R-005 的逐项细节（见 [FIXES](FIXES.md)），只绑定当前候选、说明改动范围与最新验证。

## 实际修改（修复轮累计）

- [T-0006 历史测试](../T-0006-about-links/tests/about-links.test.mjs#L50-L81)：英文上游行与 `_Send it_` 标题改读 `README.en.md`；fork 身份分别断言中英文。原断言主题保留。
- [CLI](../../../pairdrop-cli/pairdrop#L67-L115)：新增 `isUpstreamDomain` 与 `DOMAIN_EXPLICIT=true` 标记；未显式确认的旧 `pairdrop.net` 配置在无参、`-t`、文件发送前退出 1，`-d` 记录显式选择并提示上游身份。旧配置不迁移、不改写。
- [图标资产门禁](../../../dev/checks/icon-assets.test.mjs)：新增纯 Node 测试（PNG IHDR/IDAT 解码、尺寸/四角 alpha/通知点、清单与 `screenshots`、页面引用、SW install/activate），并加入 [package.json](../../../package.json#L11) 的 `test:check`。
- [页面图标库](../../../public/index.html)：删除 4 个无引用 symbol（`x-twitter`、`donation`、`mastodon`、`bluesky`）；7 个自绘 symbol 由单行展开为多行，脚本断言去除空白后与旧标记完全一致（纯格式）。
- 文档：[开发说明](../../development.md#环境与命令)更新 `test:check` 组成；[操作说明](../../how-to.md#send-directly-via-command-line-interface)说明旧上游配置会被拦截。
- 记录：七个未编号 `wispdrop-*` 目录与根级逐轮记录归并为 T-0007（[history/](history/README.md)）；[INDEX](../INDEX.md) 登记活动任务；新增 [FIXES](FIXES.md)、[PROGRESS](PROGRESS.md)、本报告。候选另含 `AGENTS.md` +62 行长期规则（环境/负责人追加，非产品改动）；负责人 2026-12-07 已确认随候选提交（REVIEW-002 U-008 解决），提交范围包含该文件。

## 验证（当前候选，2026-12-07 实跑）

| 命令／入口 | 结果 |
| --- | --- |
| TASK 清单复核命令 | `117 candidate paths matched`；HEAD、分支、清单 SHA-256、逐文件哈希与删除项一致 |
| `npm run check` | 退出 0；28 JS、56 JSON、170 资源引用，0 问题 |
| `npm run test:check` | 退出 0；28/28（检查器 14、安全单测 10、图标资产 4） |
| `node --test docs/tasks/T-0006-about-links/tests/about-links.test.mjs` | 退出 0；8/8（修复前 6/8） |
| 五个专项（readme-locales、transfer-flow、opfs-download-worker、loopback-start、cli-instance，Git Bash） | 退出 0；35/35（修复前 34/34） |
| `node --test dev/checks/icon-assets.test.mjs` | 退出 0；4/4；三处变异（尺寸、通知点、activate 清理）均被捕获后恢复 |
| `npm run test:security` | 退出 0；10/10（本机回环） |
| `git diff --check` / `git diff --exit-code 372814c -- LICENSE` | 均退出 0（仅既存换行提示）；根许可证与分叉基线一致 |

独立审查对上述结果的复算见 [REVIEW-002](REVIEW-002.md)：R-001～R-005 均 `VERIFIED`，R-006 记录一致性在本报告生成前仍未满足，已由本轮改正。

## 未完成与风险

- 真实已安装 PWA 升级、Android/iOS/Safari/Firefox、社交抓取、远程仓库/FAQ、Docker/CLI 产物、托管 CI、生产 HTTPS/TURN 未验证（REVIEW-001/002 U-001/U-002/U-004）。
- 完整首发 `372814c..HEAD` 的 7 个已提交差异未逐行重审（U-005）；本报告只覆盖当前未提交候选。
- R-003 仅覆盖旧 CLI 自动生成的规范 `http(s)://pairdrop.net/` 配置；大小写、无尾斜杠或带端口的手改变体未拦截，属可选 P3 加固，未获授权不改已复审行为。
- R-004 的变异实验由主开发在本工作区执行并恢复；独立审查未逐次重放（U-010）。
- `AGENTS.md` 随候选提交已获负责人确认（U-008），但该确认不包含推送、发布、部署或标签授权。
- 未提交、未合并、未推送、未发布；记录不跨 worktree 自动共享。