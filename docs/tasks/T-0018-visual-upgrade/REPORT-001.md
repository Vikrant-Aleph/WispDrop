# REPORT-001 — T-0018 验收、归档与 v1.12.6 发布

- **任务 ID**：T-0018
- **日期**：2026-12-11（Asia/Singapore）
- **依据**：负责人在 2026-12-11 明确指示「验收通过，归档+push」「顺便发新版」；授权范围为本任务验收、原地归档、推送 `origin/master` 并发布新版本。**未授权**部署、上游合并、修改旧标签或创建预发布。
- **审查**：[REVIEW-003.md](REVIEW-003.md)（第三轮独立审查）通过；R-001～R-007 全部 `VERIFIED`；无 P0/P1/P2。前轮 [REVIEW-001.md](REVIEW-001.md)、[REVIEW-002.md](REVIEW-002.md) 保留。
- **候选**：审查时的代码候选 `e6e4741`（完整差异指纹 `46e0b71e…8c80`；`public dev/checks` 指纹 `ecd14aaf…f412`）；发布提交 `0c5e4e0`（`chore(release): 1.12.6`）。annotated 标签 `v1.12.6`（对象 `8d43237f7db0131e601931af382b6e6705e52ca3`）指向 `0c5e4e0`。
- **集成**：`master` 与 `origin/master` 在推送后均为 `0c5e4e0`；远端 `refs/tags/v1.12.6` = 标签对象 `8d43237`。归档/发布记录为本次提交。未合并上游。

## 1. 验收结论

- 负责人确认验收通过。REVIEW-003 的逐项结论：AC-006/AC-008 已实施并由静态测试、浏览器几何断言与真实流程复核；AC-002～AC-005、AC-007、AC-009 维持达成；AC-001 的结构/令牌部分达成，**渲染对比度仍为发布后人工确认项**（见第 4 节）。
- 本次验收不把 REVIEW-003 的未验证边界宣称为已验证；负责人接受在发布后按第 4 节继续确认真机、跨浏览器与对比度。

## 2. 发布前门禁

| 检查 | 实际结果 |
| --- | --- |
| `npm run check` | 0 问题（31 JS、56 JSON、170 资源引用、114 i18n 绑定） |
| `npm run test:check` | 149/149（版本提交前后各一次） |
| `git diff --check` | 无空白错误 |
| `browser-loopback --ui` | 退出 0（24.4 s；雷达 `0.93 style recalc/s`，预算 10/s；计算样式、分享/剪贴板、320 RTL 房间、配对/房间/文件/文字/键盘通过） |
| `browser-loopback --ui --ui-screenshots` | 退出 0（38.3 s；`0.00 style recalc/s`） |
| `pwa-shell-upgrade --old-ref 724683e` | 退出 0（353 次夹具请求；`.1 → .3` 升级、离线壳、私有查询回退） |
| 本机预览 | HTTP 200，`data-shell-generation="1.12.4-wispdrop.3"` |

## 3. 发布结果（v1.12.6）

- **版本**：`package.json` / `package-lock.json` = `1.12.6`；应用壳缓存世代保持 `1.12.4-wispdrop.3`（不透明缓存令牌，不是发行版本；相对 v1.12.5 的 `.1` 已更新，客户端会升级）。未改 SW 路由、预缓存分层或缓存键规则。
- **GitHub Release**：<https://github.com/Vikrant-Aleph/WispDrop/releases/tag/v1.12.6>；非草稿、非预发布；资产 `wispdrop-cli.zip`（26,442 B）。
- **产物溯源**：下载资产并读取 `pairdrop-cli/SOURCE`：`Release tag: v1.12.6`、`Commit: 0c5e4e08135f8ce70da76ce705385f71ea7cb17a`，与发布提交一致。
- **GitHub Actions**（发布提交 `0c5e4e0`）：Engineering checks、Security integration checks、Zip Release、GHCR Image CI、Docker Image CI 均 `completed/success`。
- **GHCR**：`v1.12.6` 与 `latest` 匿名 manifest 均 HTTP 200，digest `sha256:788b3f2e7c141590243f50573d0b28e0f179d5c1772cc1b1a418d018bbc495ae`。镜像内运行时、架构清单细节与容器启动未验证。
- **发布范围**：包含 T-0017 未发布的 UI/性能/README 改动与 T-0018 的视觉/对话框/双语 README 改动；未部署公网服务。

## 4. 剩余风险与未验证边界

- 真机触屏/iOS 安全区、Safari/Firefox 的 `backdrop-filter`/`color-mix`/`:has()`/`background-clip: text`、屏幕阅读器未验证；AC-001 的渲染对比度未量化。
- Mermaid README 图未在 GitHub/本地渲染器实际渲染；320px 阿语房间操作区需滚动；`.2 → .3` 升级路径未单独夹具；`[removing]`+hover 组合仍只有探针证据。
- GHCR 镜像未运行验证；Docker 容器内传输/启动未验证；未部署。
- 上述项目不改变本次验收与发布决定，保留为发布后确认/后续待办；若发现需修复的问题，按新问题记录并重新评估是否补发版本。

## 5. 回滚与兼容

- 上一正式版本：`v1.12.5`（提交 `2f72c39`）；如需回退，回退发布提交/标签并重新发布，不自动清理用户本地缓存或数据。
- 旧 PWA 客户端：`v1.12.5` 的 `.1` 缓存世代升级到 `.3`；升级夹具已验证旧窗口保留、升级等待、离线壳与门控回退。
- 版本提交只改 `package.json`/`package-lock.json`，不改运行时代码；代码候选的审查指纹（`46e0…`）对应 `e6e4741`。

## 6. 记录与状态

- 已更新：`TASK.md`（阶段 `ARCHIVED`、集成/发布、发布依据）、`PROGRESS.md`（验收/发布状态与外部操作）、`docs/tasks/INDEX.md`（T-0018 移至历史并标 `RELEASED`；T-0017 发布状态同步）、`FIXES.md`（R-001～R-007 维持 `VERIFIED`）、`REVIEW-003.md`（已存在）。
- 本报告为验收与发布记录，不替代实施报告；未新增预发布标签，未修改旧标签，未部署。
