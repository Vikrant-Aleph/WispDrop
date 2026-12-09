# T-0012｜实时进度

- 2026-12-09：确认干净 `master` / `78efb02`（`v1.12.2`）。W-001 完成：保留 fixed 锚点变量，新增 `.radar:not([data-halo-ready]) .radar-ripple { visibility: hidden }` 门，`syncRadarHaloCenter()` 写变量同任务置 `data-halo-ready`。本机 Chrome 实测：改前首个可见环帧 dy=24.7px；改后首个可见帧 dx=0.5/dy=-0.3px（reduced-motion 与 320px、RTL 均 ≤0.5px）。`npm run check` 0、`test:check` 124/124。
- W-002 完成：动画改为合成 `scale`/`opacity`，布局盒固定；本机 6 秒空闲窗口从旧 1071 次布局 / 5055ms 任务降到 **0 次布局 / 40ms**（CPU 6×、390×800，桌面 Chromium）。强制布局金丝雀 132 次证明测量有效。起始/首个 peer/离开逐帧共心 ≤0.5px，四组相位直径与不透明度与 1.12.2 完全一致，像素差异 0.62%–2.36%（4px 描边补偿的外缘变粗已记录）。
- W-003 完成（诊断）：根路径下本机 `Page.getInstallabilityErrors = []`、真实 `beforeinstallprompt` 触发；网页侧已无阻塞安装性的缺陷。修复可在本机复现的清单缺陷：`scope: "./"`、`share_target.action: "./"`；宽屏触控也显示安装帮助（横屏手机原本零入口）。手机「正在安装中」最可能来自 WebAPK mint/Play 服务或不受信 HTTPS，未验证、未宣称修复。
- 候选已提交为 `92b9a06`、`6906935`、`2ec96b8`、`6614870`、`658f5e5` 并逐步推送（用户要求每步 push）；`HEAD`/`origin/master` = `658f5e5`。版本 `1.12.3`、壳 `1.12.3-wispdrop.1`，未打标签。
- 验证：`check` 0 问题、`test:check` 128/128、`--ui --ui-screenshots` 三次 32.5–32.7s 通过、清单变更后 `--ui` 22.2s 通过、`pwa-shell-upgrade --old-ref v1.12.2` 355 次回环通过、`--sw-log-privacy` 通过。预览更新为 [127.0.0.1:3413](http://127.0.0.1:3413/)（旧 3412 已停止）。
- W-005 `DONE`（本地交付）：独立复审通过、无阻塞；M1–M3 以记录更正与一条子路径离线单测处理（`icon-assets` 7/7，`check` 0）。已知观感差异（首帧无环约 573ms、外缘 4px）已写入实施报告。尚未打标签或发布 `1.12.3`。
