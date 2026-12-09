# T-0009｜RELEASE-001：1.12.0 发布记录

日期：2026-12-09（Asia/Shanghai）｜任务：[T-0009](TASK.md)｜实施：[IMPLEMENTATION-004](IMPLEMENTATION-004.md)｜独立审查：[REVIEW-004](REVIEW-004.md)｜授权：任务发起人 2026-12-09 明确要求「推一个新版本，1.12.0」。

本文件记录本轮发布的版本准备、验证和实际远端结果。**状态：已推送 `master` 与 `v1.12.0`，远端引用已回读。** 发布不等于平台验收：移动真机、Safari/Firefox、已安装 PWA 的 OS 级升级与原生系统窗口仍未验收。

## 发布内容

从 `763ee8f`（`master`，`origin/master` 同步）继续，包含 T-0009 的 UI 现代化、近全屏装饰性雷达波纹、对话框无障碍与标题、PWA 应用壳代次隔离，以及双语 README 的对比说明。

| 项 | 值 |
| --- | --- |
| 版本 | `1.12.0`（`package.json` 与 `package-lock.json` 根记录） |
| 应用壳缓存 | `v1.12.0-wispdrop.1`（`public/service-worker.js`） |
| 壳代次标记 | `1.12.0-wispdrop.1`（`public/index.html` 的 `data-shell-generation` 与 7 个 `?g=` 资源地址） |
| 旧缓存处置 | 沿用既有 activate 清理；静态测试覆盖 `.21`～`.24` 旧世代被删除 |
| 协议/存储 | 未改信令、WebRTC/DataChannel、IndexedDB/OPFS、分享目标、清单身份或安全策略 |

## 本地验证

- `npm run check`：30 JS / 56 JSON / 169 资源 / 108 i18n 绑定，0 问题。
- `npm run test:check`：**102/102**。
- `node dev/checks/pwa-shell-upgrade.mjs`：以真实 `v1.11.5-wispdrop.23` 基准树和当前 `1.12.0` 候选在同一回环源切换，验证首装、等待升级、私有查询同代、离线、受门控回退；缓存命名与代次由夹具从源码读取，不硬编码。
- `node dev/checks/browser-loopback.mjs --sw-log-privacy`：真实同源 Service Worker 检查当前缓存世代、隐私链接不落缓存与离线壳。

## 发布步骤与实际结果

1. 发布提交 `15b59b5396ef85730cb4ddc9cb8069f569989507`（`release: WispDrop 1.12.0`），父提交 `763ee8f`。
2. annotated 标签 `v1.12.0`（标签对象 `c5ce6c4749841e5e7ad941771918a5a9a69efbbf`）指向该发布提交。
3. 已推送 `master`（`763ee8f..15b59b5`）与标签；`git ls-remote` 回读：`refs/heads/master` = `15b59b5…`，`refs/tags/v1.12.0` = `c5ce6c4…` 且 peel 后 = `15b59b5…`。
4. 由仓库既有标签工作流构建 `ghcr.io/vikrant-aleph/wispdrop:v1.12.0`、更新 `latest`，并创建正式 Release（含 CLI ZIP）。这些远端工作流的完成状态本轮未联网核验，以 GitHub Actions 与仓库 Release 页面记录为准；不写成已通过。
5. 本记录的实际结果写在标签之后的 `master` 提交中；已推送的 `v1.12.0` 标签仍指向发布提交，未移动。标签树内的本文件保留了推送前的「准备」措辞。

## 外部回读（2026-12-09）

以下为公开页面回读结果，只作发布产物状态记录，不是平台验收：

- GitHub Release `v1.12.0`：已由 `github-actions` 创建，指向提交 `15b59b5`，标记为 Latest，含 3 个资源；页面显示 `master` 在该发布后有 1 个记录提交。
- GHCR `ghcr.io/vikrant-aleph/wispdrop`：`v1.12.0` 与 `latest` 已发布（同一清单），提供 `linux/amd64`（`sha256:994f15e4…`）与 `linux/arm64`（`sha256:14175685…`）镜像，另有 attestation 条目。
- 托管 Actions 各作业（engineering checks、security integration、docker build）的逐项完成状态未回读；以仓库 Actions 记录为准，不写成已通过。

未部署任何公网服务，未改写既有 `v1.11.4` / `v1.11.5` / beta 标签。
