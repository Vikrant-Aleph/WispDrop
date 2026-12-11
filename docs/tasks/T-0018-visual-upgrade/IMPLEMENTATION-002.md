# IMPLEMENTATION-002 — T-0018 对话框与双语 README

- 日期：2026-12-11（Asia/Singapore）；实施者：主开发 Agent。
- 依据：[SPEC-001](SPEC-001.md) REQ-006/REQ-008、[PLAN-001](PLAN-001.md) W-006/W-007，以及负责人明确要求完成 AC-006/AC-008。
- 关系：接续 [IMPLEMENTATION-001](IMPLEMENTATION-001.md) 的 UI 候选与 [FIXES](FIXES.md) 的局部修复；本报告补齐原交付未实施的 W-006/W-007。原报告和独立审查结论保留，未改验收标准。
- 候选：基准 `724683e`；当前 `master` HEAD `7a5f3b8815244fb53183201bad9889af35507d30` 加 `D:\project\WispDrop` 未提交差异。实施前 UI/测试差异 `66cd0837…bd01`；本轮 `git diff --binary HEAD -- public dev/checks README.md README.en.md` 原始字节的 SHA-256 为 `46e0b71e5abe6f01345dc1a62e46bde77fbd7a40218bd121bd8e15e61ffc8c80`。指纹排除任务记录；完整路径和工作区边界见 [PROGRESS](PROGRESS.md)「候选文件范围」。没有提交、推送、发布或部署。

## 实施与自检结论

| 验收项 | 实际改动及结论 |
| --- | --- |
| AC-006 | [页面](../../../public/index.html)的十个 `x-dialog` 都以独立的 `.dialog-header` 开始，以直承按钮的 `.dialog-actions` 结束。共用[样式](../../../public/styles/styles-deferred.css)提供居中标题、上下分隔线及可换行的操作区。取消、关闭保持中性，主按钮在 DOM 中最后、在页面上位于阅读方向末端，亦适用于 RTL。去掉临时房间的嵌套布局和 `row-reverse`。剪贴板主动作移入底部，手动粘贴字段仍留在内容区。原按钮 ID、`close`、表单和提交/禁用属性不变；点击处理、输入校验、分享与传输逻辑不变。现有入场和减少动态效果规则不改。**实施及本地自检通过，待复审。** |
| AC-008 | [中文 README](../../../README.md)与[英文 README](../../../README.en.md)采用相同章节顺序，包含浅色/深色截图占位、特性、上手步骤、精简的 PairDrop 1.11.3 比较、Mermaid 架构、浏览器支持、隐私与安全、自部署。保留相互切换、指南链接、原比较标题、协议限制、许可证和上游溯源。截图是文本占位，不是实拍。**实施及本地自检通过，待复审。** |

应用壳世代从候选 `.2` 同步增为 `1.12.4-wispdrop.3`，防止已预览的客户端混用旧标记和新样式。只改世代字面值及相应守卫，没有变更缓存键规则、预缓存分层和路由。未新增依赖或打包步骤。

## 验证记录

环境：Windows，Node 24.18.0，Chrome 158.0.8127.108；浏览器夹具为本机隔离回环。

| 检查 | 实际结果 |
| --- | --- |
| `npm run check`、`npm run test:check`、`git diff --check` | 0 问题、149/149、无空白错误。 |
| `node --test dev/checks/readme-locales.test.mjs` | 5/5。链接互换、目标存在、许可证/溯源、双语新目录和占位通过；未访问托管 GitHub 渲染。 |
| `node --test dev/checks/ui-accessibility.test.mjs dev/checks/receive-ui.test.mjs dev/checks/opfs-download-worker.test.mjs` | 51/51。对话框和 README 新断言分别对 `git show HEAD:<路径>` 的旧内容运行，均按预期失败，对当前工作区通过。 |
| `node dev/checks/browser-loopback.mjs --ui --ui-screenshots --browser <Chrome>` | 退出 0（38.7 秒）。检查居中标题、分隔线、操作区边界和主动作位置；验证 320px 阿语房间关闭不退出房间、分享确认进入分享模式、剪贴板对话框的入口与关闭、键盘焦点恢复、真实配对及房间、双向文字和 64 KiB 文件 SHA-256。雷达采样 0.00 style recalc/s。 |
| `node dev/checks/browser-loopback.mjs --ui --browser <Chrome>` | 退出 0（24.4 秒）；雷达 0.92 style recalc/s，预算 10/s。R-006/R-007 的原状态不变，本轮未自行标记独立复审通过。 |
| `node dev/checks/pwa-shell-upgrade.mjs --old-ref 724683e --browser <Chrome>` | 退出 0（355 次回环请求）。旧窗口保留、.3 升级、离线壳及门控回退通过。 |
| 本机预览 `http://127.0.0.1:3000/` | HTTP 200，供应 `.3` 和十个对话框操作区。 |

已打开检查 [窄屏深色接收结果](<C:/Users/Vikrant/AppData/Local/Temp/wispdrop-ui-evidence-gBVteL/single-390-en-dark-file-result.png>)、[分享确认](<C:/Users/Vikrant/AppData/Local/Temp/wispdrop-ui-evidence-gBVteL/single-390-share-text-actions.png>)和[剪贴板对话框](<C:/Users/Vikrant/AppData/Local/Temp/wispdrop-ui-evidence-gBVteL/single-390-clipboard-actions.png>)。截图留在本机临时目录，不随 Git 分发，可用上述命令重生成。320px 阿语房间操作区允许滚动，夹具逐个滚动并检查按钮可达。

## 复验边界

在本机预览用两标签页配对、加入临时房间并接收文件，检查键盘焦点和主按钮位置；切换阿拉伯语后重复房间操作。已打开 `.2` 的浏览器若仍用旧壳，关闭同站全部标签页后再打开，让等待中的 `.3` 接管。

本轮没有访问宿主剪贴板，未执行平台安装、手机真机、Safari/Firefox、屏幕阅读器或公网验证；AC-001 的完整渲染对比度仍未量化。Docker 未构建，本轮未改容器配置，前端无独立构建步骤。全任务仍待候选复审与正式验收。
