# T-0021｜RELEASE-001：WispDrop 1.12.8

2026-12-13（Asia/Singapore）｜授权：负责人本轮直接指示「顺便发一个新版」（紧接 T-0020 验收归档）。发布已验收的 T-0020；不部署、不改旧标签。

- 基准 `d48a003`（T-0020 验收归档）；版本提交 `9f4ad0d`（`chore(release): 1.12.8`，仅 `package.json`/`package-lock.json` 3 行）；annotated 标签 `v1.12.8`（对象 `2ab7efb0edd044413bd7f43a5b37434ff07a7ab1`）指向该提交。`master` 与标签在同一批推送中更新，已按远端回读：`refs/heads/master` = `9f4ad0d8dcf5f48b42d596516f730df31cc148a7`，`refs/tags/v1.12.8` = `2ab7efb0edd044413bd7f43a5b37434ff07a7ab1`。
- 版本 `1.12.8`；应用壳世代**保持** `1.12.4-wispdrop.5`——自 `753f18a` 起壳内容（`index.html`、脚本、样式、语言包、Worker）未变，本次发布没有新壳内容，不重复递增令牌。
- 内容：T-0020 的静态 canonical/Open Graph/JSON-LD、运行时 `lang`/标题/描述同步、canonical/`og:url`/JSON-LD `url` 按部署来源生成、`zh-HK`/`zh-TW` 页面元数据；R-001 防漂移测试与 R-004 记录修正。验收结论见 [T-0020/REPORT-001](../T-0020-seo-metadata/REPORT-001.md)（AC-001～AC-008 通过）。未改依赖、传输、信令、存储或安全策略。
- 发布前门禁：`npm run check` 0 问题（32 JS/56 JSON/170 资源/114 i18n）；`npm run test:check` **162/162**；`node --test dev/checks/release-tags.test.mjs` 4/4；`npm run test:security` 10/10；`node --test dev/checks/loopback-start.test.mjs` 3/3；`node dev/checks/pwa-shell-upgrade.mjs --static-only` PASS；`node dev/checks/pwa-shell-upgrade.mjs --browser <Chrome 158>` 六阶段 PASS + 1 INFO（363 次夹具请求）。前六项针对与发布提交逐字相同的产品代码（`public/`、`server/` 自 `7044459` 未变）；版本提交只改 `package.json`/`package-lock.json`，发布后在 `9f4ad0d` 上复跑 `check`（0 问题）、`test:check`（162/162）、`release-tags`（4/4）、`test:security`（10/10）。
- GitHub Actions 回读（API `actions/runs`，提交 `9f4ad0d`）：`Zip Release`（标签 `v1.12.8`）`completed/success`；`GHCR Image CI`（标签 `v1.12.8`）`completed/success`；`Docker Image CI`、`Engineering checks`、`Security integration checks`（`master` 推送）均 `completed/success`。
- GitHub Release [`v1.12.8`](https://github.com/Vikrant-Aleph/WispDrop/releases/tag/v1.12.8) 已创建：`draft=false`、`prerelease=false`、`published_at` `2026-12-12T17:06:28Z`，资产 `wispdrop-cli.zip`（26,445 B，`uploaded`）。下载并解包核对其 `SOURCE`：`Release tag: v1.12.8`、`Commit: 9f4ad0d8dcf5f48b42d596516f730df31cc148a7`、`License: GPL-3.0-only`，与标签一致。
- GHCR 匿名 manifest 回读：`v1.12.8` 与 `latest` 均返回 `HTTP 200`，digest 同为 `sha256:2d397941e307e26db8368c8c4d41c3e8fada50b0ba2c62fe35939e55e55660ee`，`Content-Type: application/vnd.oci.image.index.v1+json`（工作流构建 `linux/amd64` + `linux/arm64`）。
- 未验证：镜像内运行时与容器启动、真实部署与反向代理/TLS、真实手机/平板安装升级、Firefox/Safari、公网抓取与 Search Console。发布不等于部署；本次未部署、未合并上游、未改动旧标签。回滚边界：版本提交可 revert；已推送标签不删除、不移动，如需重建须负责人单独授权。
