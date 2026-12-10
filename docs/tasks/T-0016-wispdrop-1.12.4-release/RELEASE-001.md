# T-0016｜RELEASE-001：WispDrop 1.12.4

2026-12-10（Asia/Shanghai）｜授权：负责人本轮直接指示「发一个新版」。发布已合入并验证的 T-0014 品牌/文档修正与 T-0015 sitemap；不部署、不改旧标签。

- 基准 `v1.12.3`（`2924827e460e900748e33cf51a5089d29c68761a`）；发布提交 `683f4b0edd0a6ae2e41b593021b5810bee9125ef`；annotated 标签 `v1.12.4`（对象 `586a3a0cf7a961539f27b1317c54ec3e7fa795fd`）指向该提交；`master` 与标签在同一次推送中提交，并已按远端回读（`refs/heads/master` = `683f4b0`，`refs/tags/v1.12.4` = `586a3a0`）。
- 版本 `1.12.4`，应用壳 `v1.12.4-wispdrop.1`（HTML 8 处、Worker 与缓存名断言同代；`v1.12.3-wispdrop.1`/`.2` 列入旧缓存清理期望）。未改依赖、传输、信令、存储或安全策略。
- 内容：`GET /sitemap.xml` 按部署来源动态生成（T-0015）；T-0014 的品牌、双语指南与关于页链接修正；nginx 示例补充公开 Host 与 `X-Forwarded-Proto` 转发。
- 发布前门禁（Node `24.18.0`，Windows，Chrome `158.0.8127.108`，仅回环，无外部网络）：`npm run check` 0 问题（31 JS/56 JSON/169 资源/111 i18n）；`npm run test:check` **141/141**；`node --test dev/checks/opfs-download-worker.test.mjs` 12/12；`node --test dev/checks/loopback-start.test.mjs` 3/3；`node dev/checks/pwa-shell-upgrade.mjs --old-ref v1.12.2` 354 次夹具请求通过（首装、等待升级、85 项预缓存、私有查询同代、离线、带门控回退；该夹具要求跨版本有样式内容差异，`v1.12.3` → 本候选只有 HTML/脚本差异，故与 T-0014 一样使用 `v1.12.2`）；`node dev/checks/browser-loopback.mjs --sw-log-privacy` 4.8 s 通过。
- GitHub Actions 回读（发布提交 `683f4b0`）：Zip Release、GHCR Image CI、Engineering checks、Security integration checks、Docker Image CI 均 `completed/success`。
- GitHub Release [`v1.12.4`](https://github.com/Vikrant-Aleph/WispDrop/releases/tag/v1.12.4) 已创建（非草稿、非预发布），含 `wispdrop-cli.zip`（26,442 B）。
- GHCR 匿名 manifest 回读：`v1.12.4` 与 `latest` 均返回 200，digest `sha256:ee5916513041e7c32197852ae01a5347d717e1f27c9d9f6f47efb2b1b43171d1`；未核对镜像内运行时、架构清单细节或容器启动。
- 未验证：真实手机/平板安装与升级、Firefox/Safari、真实 TLS/反向代理、公网部署与生产流量、镜像容器内传输；本机未构建 Docker。发布不等于部署。
