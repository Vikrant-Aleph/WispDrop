# GitHub 发布文案与浅色图标预览

2026-12-06（Asia/Shanghai）｜主开发 Agent。根据用户本轮更正，推送到 GitHub 即为项目正式公开，因此当前文档不再写「计划上线、尚未正式推出」。同时准备浅色新图标，仍先确认后接入。未提交、推送或部署。

- [README](../../../README.md#project-status)、[FAQ](../../faq.md)和[部署指南](../../host-your-own.md)将 GitHub 描述为 WispDrop 的正式项目入口，区分上游 `pairdrop.net` 与自托管说明；不再使用“尚未上线”的临时状态，也未虚构单独的服务域名。[前轮记录](../wispdrop-public-identity/TASK.md)保留为历史，本轮口径以用户更正为准。
- [浅蓝波纹 SVG](wispdrop-light-ripple.svg)以明亮的冰蓝底、两层开口波纹和中央菱形信号点表示广播；[256×256 PNG](wispdrop-light-ripple.png)供预览。新稿不在静态目录，未接入产品。
- 验证：`npm run check` 检查 28 JS、56 JSON 和 170 条资源引用，0 问题；`node --test docs/tasks/T-0006-about-links/tests/about-links.test.mjs` 通过 8/8；本机 Chrome 无头渲染并查看预览；`git diff --check` 通过，仅有 Git 换行提示。对比前轮候选指纹，现行文件只改变上述三份文档；9 个现用图标指纹一致，产品入口未引用新稿。
- 待确认：用户选择后才替换网页、PWA、通知等现用图标。未联网验证、未改变发布配置或 Git 远程。工作区 `D:\project\WispDrop` / `master`，HEAD `172f18dae66921d2c7f04580fba3ae79c24034c7`；保留已有未提交差异，不跨 worktree 自动共享。

候选 `git hash-object` 指纹（不含本记录）：

```text
42b7905bf6afccd4d749183413493789f7bd3043  README.md
dc7cc4db13d74ec3fbe67760b42c7dadf696201e  docs/faq.md
89083497936cdddb0612ffdaa82db2fa6b028edb  docs/host-your-own.md
c8b26e1380c001fe540b7bd97212141c53fdf1f0  docs/tasks/wispdrop-light-icon/wispdrop-light-ripple.svg
d70a453a74891449e93622b22d84920c2e451f55  docs/tasks/wispdrop-light-icon/wispdrop-light-ripple.png
```
