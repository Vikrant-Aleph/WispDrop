# T-0013｜手机系统安装卡在「正在安装中」

- 2026-12-09（Asia/Shanghai）｜类型：PWA 兼容（阻塞于设备信息）；`lead` 维护，只读排查可继续分派 DeepSeek。
- 状态：`BLOCKED`（等待复现设备信息）。解除条件：提供手机系统与版本、浏览器名称与版本、打开实例的完整 HTTPS 地址是否受该设备信任、安装入口（网页按钮/浏览器三点菜单）、以及 `chrome://webapks`（Android）或系统安装进度截图。`NOT_MERGED` / `NOT_RELEASED`（本任务尚无代码候选）。
- 基准：`D:\project\WispDrop` / `master`，1.12.3 已发布（`2924827e460e900748e33cf51a5089d29c68761a`，标签 `v1.12.3`）。
- 已排除/已修（见 [T-0012 诊断](../T-0012-halo-perf-install/IMPLEMENTATION-001.md)）：根路径清单、图标尺寸/MIME、SW scope、安装资格检查、真实 `beforeinstallprompt`、折叠菜单事件保留、横屏安装帮助、分享目标相对 scope。1.12.3 网页侧无已知阻塞安装性的缺陷。
- 仍可能原因（未验证）：设备侧 WebAPK mint / Play 服务、不受信任 HTTPS、已残留半装 WebAPK 导致身份漂移、企业策略。不得在没有真机证据时宣称修复。

## 恢复步骤

1. 取得上述设备信息与截图，先确认是否受信 HTTPS 且 `beforeinstallprompt` 是否触发。
2. 若触发但系统转圈，对照同源最小控制 PWA 与浏览器「添加到主屏幕」，判断是否为设备/系统层。
3. 若 `getInstallabilityErrors` 或 `chrome://webapks` 显示具体错误，再评估网页侧是否还有可修项。
