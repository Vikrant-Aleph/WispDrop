# T-0006 / PROGRESS

- 类型：轻量任务（brand + UI）。工作区：`D:\project\WispDrop` / `master`。HEAD：`172f18dae66921d2c7f04580fba3ae79c24034c7`（领先 `origin/master` 7 个提交），无暂存。
- 当前阶段：`DONE`（原地归档）——REVIEW-002 复审通过，用户 2026-12-06 以“归档吧”指示归档；未提交、未推送、未合并、未发布。
- 原始审查：[REVIEW-001](REVIEW-001.md)（保持原文，不修改）。修复台账：[FIXES](FIXES.md)。独立复审：[REVIEW-002](REVIEW-002.md)（通过）。任务入口：[TASK](TASK.md)。索引：[INDEX](../INDEX.md)。

## 历史与当前候选

1. 初次实施：完成 `public/index.html`、`public/scripts/ui.js`、`server/index.js` 的作者链接清理，新增专项测试与轻量记录；当时未改缓存版本，并在 TASK 中列为需授权项。
2. REVIEW-001 第 1 轮：有条件通过；发现 R-001（旧缓存客户端 `/config` 兼容异常，P2）、R-002（Service Worker 缓存版本未变，P2）、R-003（索引过早 `DONE`，P3）、R-004（专项测试未入门禁，P3）。
3. 本轮修复：R-001 已修（旧配置空占位 + 客户端缺配置防御）；R-002 在用户 2026-12-06 明确授权后递增 `cacheVersion`，先 `.8`、用户追加范围后最终 `.9`，并验证 `.7` → `.8`、已缓存 `.8` → `.9`；R-003 已将 INDEX/TASK 改为 `IN_REVIEW`；R-004 按 P3 可选改进暂缓并记录依据。
4. 用户追加范围：49 个语言包 `about.github_title` 改为 WispDrop；`docs/faq.md` 删除捐赠条目；当前文档/元数据中的上游仓库统一为 `https://github.com/schlagmichdoch/PairDrop`；README/THIRD-PARTY-NOTICES/Dockerfile 的本仓库旧标识校正为 `Vikrant-Aleph/WispDrop`。
5. 用户再次追加：删除 README Support 捐赠徽章与 `.github/FUNDING.yml`；README 顶部/报告/功能请求改为本仓库 WispDrop，明确二开关系；CONTRIBUTING/FAQ/issue template 区分 WispDrop 与上游；继承的 host-your-own/how-to/technical 文档加“上游继承”标注，本仓库克隆/自建部署指引修正。专项测试增至 8 项。

## 当前变更范围（未提交）

- 已跟踪修改：`CONTRIBUTING.md`、`Dockerfile`、`README.md`、`THIRD-PARTY-NOTICES.md`、`.github/ISSUE_TEMPLATE/bug-report.md`、`dev/checks/opfs-download-worker.test.mjs`、`docs/faq.md`、`docs/host-your-own.md`、`docs/how-to.md`、`docs/technical-documentation.md`、`docs/tasks/INDEX.md`、`public/index.html`、`public/scripts/ui.js`、`public/service-worker.js`、`server/index.js` 及 49 个 `public/lang/*.json`。
- 已删除：`.github/FUNDING.yml`（上游捐赠配置）。
- 未跟踪：`docs/tasks/T-0006-about-links/TASK.md`、`REVIEW-001.md`、`FIXES.md`、`PROGRESS.md`、`tests/about-links.test.mjs`、`evidence/legacy-config-probe.mjs`、`evidence/sw-upgrade-verification.md`、`evidence/candidate-manifest.txt`。
- 候选代码/文档/测试指纹以 [candidate-manifest.txt](evidence/candidate-manifest.txt) 聚合，SHA-256 为 `a6715ac77dc5a47a174a8485ffd5ac61368e0c0eb70f8356530660268469a79f`（66 个路径，排除记录/审查/证据说明，删除文件以 `DELETED` 行表示）。

## 验证记录

| 时间/顺序 | 命令 / 入口 | 结果 |
| --- | --- | --- |
| 本轮 | `node --test docs/tasks/T-0006-about-links/tests/about-links.test.mjs` | 8/8 通过（含语言包、当前文档 URL、身份/支持声明与 FUNDING 移除覆盖） |
| 本轮 | `node docs/tasks/T-0006-about-links/evidence/legacy-config-probe.mjs` | 通过；旧 HEAD `ui.js` + 新空占位配置无 `TypeError`，custom/privacy 生效 |
| 本轮 | `node --test dev/checks/opfs-download-worker.test.mjs` | 12/12 通过（缓存名 `.9`） |
| 本轮 | `npm run check` | 通过；29 JS、56 JSON、177 资源引用、0 问题 |
| 本轮 | `npm run test:check` | 24/24 通过 |
| 本轮 | `node --test dev/checks/loopback-start.test.mjs` | 1/1 通过 |
| 本轮 | `git diff --check` | 无输出 |
| 本轮 | 实际回环 `GET /config`（31876） | `donation/twitter/mastodon/bluesky` 均为 `{}`，custom/privacy 保留 |
| 本轮 | 新鲜 Chrome `/#about` | 仅新 GitHub 与 FAQ 两个外部链接；GitHub tooltip 为 WispDrop；无旧按钮/旧仓库 |
| 本轮 | 同 profile 旧 `.7` → `.8`、已缓存 `.8` → `.9` CDP 升级 | 旧缓存被清理；刷新后仅新链接、tooltip WispDrop；见 [evidence/sw-upgrade-verification.md](evidence/sw-upgrade-verification.md) |
| 本轮 | 当前文档扫描 | 无小写上游 URL；FAQ 无捐赠；README 无 Support/捐赠且 FUNDING 不存在；README/CONTRIBUTING/FAQ/issue template 正确区分 WispDrop 与上游；继承文档有上游标注 |

## 未决、阻塞与边界

- 无代码/验证阻塞。R-002 的发布决策已由用户授权并实施；R-004 暂缓，若要做常设门禁需另列改动。
- 归档记录未单独确认用户入口视觉（审查者的 Chrome 检查不代替用户确认）；远程 URL 与真实 PWA 边界见文末归档。
- 继承的 `docs/host-your-own.md`、`docs/how-to.md`、`docs/technical-documentation.md` 保留上游 PairDrop 术语/CLI/镜像名，已加“上游继承”标注；上游镜像不包含本仓库修改，自建部署指引已指向本仓库源码。
- 远程仓库 `https://github.com/Vikrant-Aleph/WispDrop`、默认分支与 `docs/faq.md` 未联网核验；本地 `origin` 仍为 `.../Vikrant-Aleph/PairDrop.git`。
- 首次加载的旧页面在 SW 激活后仍需刷新/下次访问才显示新 DOM；未新增强制刷新。真实已安装 PWA 的 UI 升级提示未验证。
- 历史任务/审查/证据中的旧 URL 未改写；T-0003 历史专项测试仍会因旧断言失败，不是当前门禁。
- 未提交、未推送、未合并、未发布；记录不跨 worktree 自动共享。

## 归档

- 2026-12-06（Asia/Shanghai），用户以“归档吧”指示归档。独立复审 [REVIEW-002](REVIEW-002.md) 通过：R-001～R-003、U-001～U-005 `VERIFIED`，R-004 维持 `DEFERRED`。
- 已按稳定路径原地归档：目录与任务 ID 不变；[INDEX](../INDEX.md) 将 T-0006 移入历史任务；[TASK](TASK.md) 状态 `DONE`；未提交、未合并、未发布。
- 保留限制：用户入口视觉确认未单独记录为已完成；远程 `https://github.com/Vikrant-Aleph/WispDrop`、默认分支与 FAQ 路径未联网核验；真实已安装 PWA 的升级提示、其他浏览器、Docker/CI/发布产物未验证；R-004 暂缓；T-0003 历史测试仍因旧断言失败且不是门禁。归档不消除这些限制。
- 后续：R-004 如需常设门禁，另列后续任务/Issue；不自动合并或发布。