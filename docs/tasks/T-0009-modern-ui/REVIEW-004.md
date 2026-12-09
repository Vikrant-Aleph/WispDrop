# T-0009｜REVIEW-004：R-013 复审与推送门禁

日期：2026-12-09（Asia/Shanghai）｜前轮 [REVIEW-003](REVIEW-003.md)｜当前候选 [IMPLEMENTATION-004](IMPLEMENTATION-004.md)，基准 `32b14bacb7df7667a4e61c646912fb1328ae58d0`。独立复审：`agent-5`（Command Code `deepseek/deepseek-v4.1-flash`，R-013 的原发现者、未参与修复）；主开发归档并复核放行条件。

**结论：R-013 `VERIFIED`，无推送前阻塞。** 当前 24 条原始工作区指纹独立复算全部匹配；相对第三候选仅 `dev/checks/browser-loopback.mjs` 改变（`a8ebd698b118cb7b6458dc222c2cf18f6866d61e`）。此前已通过的 PWA、产品代码、范围和 R-011 结论对同字节路径仍适用；不把旧波纹门禁的失效样本算入新版通过。

## 独立复核

- `--ui` 5 次均退出 0（9.5–10.0 秒），其一与 `npm run check` / `npm run test:check` 并发。与实施方 11 次、主开发 1 次合计，同指纹 **17/17**；该计数仅指本机 Chromium 回环重复运行。
- 夹具保留 ±2px 圆心与内联像素要求，按真实帧有限等待，仍保留原 About 真实接收、键盘/AX、十卡滚动及文件校验断言。负向自检观测到持续错误 20 帧后被拒绝，恢复原值后可过；没有降低阈值、合成 resize、绕过断言或写产品。
- 独立 `npm run check`（0 问题）、`npm run test:check`（102/102）、`node --check`、`git diff --check` 均通过。工作树源码未因独立复审改变。未另跑大文件、未访问生产、未安装或执行 Git 写操作。

## 非阻塞边界

独立五次均在第 0 帧已对齐，没有观察到自然陈旧值在后续帧收敛；本轮证实门禁可重复和负向守卫生效，不保证所有渲染时序。320px 十卡滚动态仍有一处固定等待两帧，可后续统一。Windows 失败收尾偶可遗留临时 profile；本轮成功运行没有新残留，不引入全局清理。关于实际安装态 PWA、无门控回退、Safari/Firefox、移动实机、系统原生窗口及辅助技术，仍按 [IMPLEMENTATION-004](IMPLEMENTATION-004.md) 的边界处理。

授权允许经过独立门禁的候选快进推送至核实的 `origin/master`。本结论不是正式验收、部署、打标签或发布许可；Git 提交树须另核行尾过滤后的 blob 与实际远端回执。
