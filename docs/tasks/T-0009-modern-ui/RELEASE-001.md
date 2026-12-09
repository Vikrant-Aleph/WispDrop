# T-0009｜RELEASE-001：1.12.0 发布记录

日期：2026-12-09（Asia/Shanghai）｜任务：[T-0009](TASK.md)｜实施：[IMPLEMENTATION-004](IMPLEMENTATION-004.md)｜独立审查：[REVIEW-004](REVIEW-004.md)｜授权：任务发起人 2026-12-09 明确要求「推一个新版本，1.12.0」。

本文件记录本轮发布的版本准备、验证和实际远端结果。**当前状态：准备已提交，标签与推送尚待执行；推送后回写实际结果。** 发布不等于平台验收：移动真机、Safari/Firefox、已安装 PWA 的 OS 级升级与原生系统窗口仍未验收。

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

## 发布步骤（计划）

1. 提交版本与缓存代次改动（含本记录）。
2. 在发布提交上打 annotated 标签 `v1.12.0`。
3. 先快进推送 `master`，再推送标签到 `Vikrant-Aleph/WispDrop`。
4. 由仓库既有标签工作流构建 `ghcr.io/vikrant-aleph/wispdrop:v1.12.0`、更新 `latest`，并创建正式 Release（含 CLI ZIP）。
5. 推送后回读远端引用并回写本节；托管 CI、GHCR 与 Release 的实际完成状态以仓库运行记录为准，未经本地核验的项不写成通过。

未部署任何公网服务，未改写既有 `v1.11.4` / `v1.11.5` / beta 标签。
