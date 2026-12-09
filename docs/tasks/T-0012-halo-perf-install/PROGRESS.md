# T-0012｜实时进度

- 2026-12-09：确认干净 `master` / `78efb02`（`v1.12.2`）。W-001 完成：保留 fixed 锚点变量，新增 `.radar:not([data-halo-ready]) .radar-ripple { visibility: hidden }` 门，`syncRadarHaloCenter()` 写变量同任务置 `data-halo-ready`。本机 Chrome 实测：改前首个可见环帧 dy=24.7px；改后首个可见帧 dx=0.5/dy=-0.3px（reduced-motion 与 320px、RTL 均 ≤0.5px）。`npm run check` 0、`test:check` 124/124。
- W-002 进行中：`radar-perf` 正在用本机 Chromium 采集整页指标，再改动画。W-003 进行中：`mobile-install-deep` 只读深挖安装路径。W-004 夹具编写中，待产品冻结后再跑。未提交、未推送、未发布。
