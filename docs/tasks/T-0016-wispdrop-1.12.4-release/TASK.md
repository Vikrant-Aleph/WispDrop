# T-0016｜WispDrop 1.12.4 发布

- 2026-12-10（Asia/Shanghai）｜类型：发布（补丁版本）；负责人：主开发 Agent。状态：`ARCHIVED`（2026-12-10 用户指示除手机 PWA 安装外全部归档；发布完成）。
- 授权：负责人本轮直接指示「发一个新版」。范围：把 `v1.12.3` 之后已合入并验证的 T-0014 品牌/文档修正与 T-0015 sitemap 功能作为 `1.12.4` 发布；推送 `master` 与 annotated 标签 `v1.12.4`，由标签触发 Zip Release 与 GHCR 镜像。不部署、不改旧标签、不改依赖、不改传输/信令/存储协议。
- 基准：`v1.12.3` = `2924827e460e900748e33cf51a5089d29c68761a`。版本 `1.12.4`，应用壳 `v1.12.4-wispdrop.1`（HTML、Worker 与缓存名断言同代）。
- 发布提交 `683f4b0edd0a6ae2e41b593021b5810bee9125ef`；annotated 标签 `v1.12.4`（对象 `586a3a0cf7a961539f27b1317c54ec3e7fa795fd`）；`master` 与标签已推送并回读。发布前门禁、GitHub Actions/Release/GHCR 回读及剩余风险见 [RELEASE-001](RELEASE-001.md)。
