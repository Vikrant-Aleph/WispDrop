# T-0021｜WispDrop 1.12.8 发布

- 2026-12-13（Asia/Singapore）｜类型：发布（补丁版本）；负责：主开发 Agent。状态：`ARCHIVED`（发布完成，2026-12-13；原地保留）。版本提交 `9f4ad0d`、annotated 标签 `v1.12.8`（对象 `2ab7efb0…`）、`master` 与标签已推送并回读；发布前门禁、Actions/Release/GHCR 回读与未验证边界见 [RELEASE-001](RELEASE-001.md)。
- 授权：负责人本轮直接指示「顺便发一个新版」（紧接 T-0020 验收归档的同一轮对话）。范围：把已验收的 T-0020 内容作为 `1.12.8` 发布；推送 `master` 与 annotated 标签 `v1.12.8`，由标签触发 Zip Release 与 GHCR 镜像。不部署、不改旧标签、不改依赖、不改传输/信令/存储协议。
- 基准：`origin/master = d48a003`（T-0020 验收并归档）；版本 `1.12.8`；应用壳世代保持 `1.12.4-wispdrop.5`——本次发布没有新的壳内容（`index.html`、脚本、样式、语言包自 `753f18a` 后未变），不重复递增令牌。
- 发布内容：T-0020 两轮实现（`f568459` 静态 canonical/Open Graph/JSON-LD 与运行时 `lang`/标题/描述同步；`181a1d6` 按请求来源生成 canonical/`og:url`/JSON-LD `url` 与 `zh-HK`/`zh-TW` 页面元数据）、R-001 防漂移测试（`753f18a`）及其记录。验收结论见 [T-0020 REPORT-001](../T-0020-seo-metadata/REPORT-001.md)：AC-001～AC-008 通过，审查循环结束。
- 发布步骤：版本提交（`package.json` + `package-lock.json`）→ 推送 `master` → annotated 标签 `v1.12.8` → 推送标签 → 回读 Actions、Release 资产与 GHCR manifest。
- 回滚与边界：版本提交可 revert；已推送的标签不删除、不移动（如需重建须负责人单独授权）；发布不等于部署，镜像只发布到 GHCR。
- 结果与回读证据：[RELEASE-001](RELEASE-001.md)。
