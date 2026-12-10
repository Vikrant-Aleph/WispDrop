# T-0013｜手机系统安装卡在「正在安装中」

- 2026-12-09（Asia/Shanghai）｜类型：PWA 兼容；`lead` 维护。
- 状态：`CANDIDATE_PENDING_DEVICE_VERIFY`（已实施修复，等待 Android 16 + Chrome 158 真机验证）。`NOT_MERGED` / `NOT_RELEASED`。
- 修复候选：移除 `manifest.json` 中 `launch_handler` 字段（见 [IMPLEMENTATION-001](IMPLEMENTATION-001.md)）。工作树脏。
- 设备信息（2026-12-10）：Android 16、Chrome 158.0.8127.107、wispdrop.109601.xyz、网页安装按钮。系统通知出现但卡在「正在安装中」。
- 基准：`D:\project\WispDrop` / `master`，1.12.3 已发布（`2924827e460e900748e33cf51a5089d29c68761a`，标签 `v1.12.3`）。
- 已排除/已修（见 [T-0012 诊断](../T-0012-halo-perf-install/IMPLEMENTATION-001.md)）：根路径清单、图标尺寸/MIME、SW scope、安装资格检查、真实 `beforeinstallprompt`、折叠菜单事件保留、横屏安装帮助、分享目标相对 scope。1.12.3 网页侧无已知阻塞安装性的缺陷。
- 本次修复假设：`launch_handler` 在 Chrome 158 + Android 16 WebAPK mint 时产生兼容性问题（T-0012 测试仅验证桌面模拟，未在真机上测试）。

## 恢复步骤

1. 取得上述设备信息与截图，先确认是否受信 HTTPS 且 `beforeinstallprompt` 是否触发。
2. 若触发但系统转圈，对照同源最小控制 PWA 与浏览器「添加到主屏幕」，判断是否为设备/系统层。
3. 若 `getInstallabilityErrors` 或 `chrome://webapks` 显示具体错误，再评估网页侧是否还有可修项。
