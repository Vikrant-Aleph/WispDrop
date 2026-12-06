# 双语 README 与浅色轨迹图标预览

2026-12-06（Asia/Shanghai）｜目标：默认提供中文 README，另附英文版；提供一版更明亮、造型不同的候选图标。按此前约定，主图标继续等待用户确认，不接入应用。未提交、推送或部署。

- 根目录 [README.md](../../../README.md) 改为简体中文；原英语正文移到 [README.en.md](../../../README.en.md)，仅增加语言切换。两版页首互链，保留 PairDrop 分叉基线、功能限制、启动方式、独立维护归属、许可及上游署名。中文版保留 `#project-status` 锚点，现有 FAQ 和部署文档的链接不变。
- [轨迹版 SVG](wispdrop-orbit.svg)以浅色渐变为底，蓝色水滴与一条倾斜的传输轨迹为主，保留无线分享的含义；[256×256 PNG](wispdrop-orbit.png)供查看。两份预览均不在公开静态目录。两版 README 与应用仍使用现用 Logo。
- 验证：`npm run check` 检查 28 个 JS、56 个 JSON、170 处资源引用，0 问题；`npm run test:check` 通过 24/24；`node --test dev/checks/readme-locales.test.mjs` 通过 2/2，校验语言切换、保留锚点、本地文档目标及版本/启动/许可信息。T-0006 专项中继续适用的关于页和运行时断言通过 6/6；该历史脚本另有 2 条英文必须在默认 README 中的断言，已由本轮双语专项替代，不改动历史文件。去掉切换入口后，英文版与前轮 README 的内容指纹一致。Chrome 渲染并查看了 PNG；9 个现用应用图标指纹不变，`git diff --check` 通过（仅换行提示）。
- 未决：用户确认后才接入新图标；无运行逻辑、网页入口、缓存、许可或发布配置变更。工作区 `D:\project\WispDrop` / `master`，HEAD `172f18dae66921d2c7f04580fba3ae79c24034c7`；保留既有未提交差异，不跨 worktree 自动共享。

本轮文件的 `git hash-object` 指纹（不含记录本身）：

```text
b9c101039571d6ee6d738ed4ad3a945d5ea28268  README.md
c1cdc7719cc7137f89d748e94a866587dd93d2de  README.en.md
dc043642e39c1e423c7836a24cc11f37b86383ec  dev/checks/readme-locales.test.mjs
3f12776f132f41ba945f55c419a650e0ad5d780d  docs/tasks/wispdrop-orbit-preview/wispdrop-orbit.svg
fde2d8af4cca004d3c998e6c79316e40d58f716f  docs/tasks/wispdrop-orbit-preview/wispdrop-orbit.png
```
