# T-0010｜IMPLEMENTATION-001：波纹、仓库入口与移动安装候选

2026-12-09（Asia/Shanghai）｜整合 `lead`，实施、验证及只读专项由本会话获准的 Command Code `deepseek/deepseek-v4.1-flash` 执行｜依据 [SPEC-001](SPEC-001.md) 与 [PLAN-001](PLAN-001.md)。此记录是本地实施与自检，不是平台验收、Git 集成或发布。

## 冻结候选

唯一工作树 `D:\project\WispDrop`、`master`、基准 `a3da8a2fd14e38cafa256d2e86cd32c7b3dab918`（已发布的 `v1.12.0` 在 `15b59b5`）。未暂存、未提交。下列 11 路径为产品与回归；任务记录和仓库外证据不在绑定内。用 `git diff --name-only`、`git ls-files --others --exclude-standard`、`git hash-object --no-filters -- <file>` 复核原始工作树字节（`A` 未跟踪新增，`M` 修改）。

```text
M 1258cfe1fd89fa597d6b306b3e1c5e6f08d5ad49 dev/checks/browser-loopback.mjs
M 53aefb7dded25d0d8fa6e014e804390f89684e0d dev/checks/icon-assets.test.mjs
M e026768ff89a4ceb14eb412f27182b864c5744cd dev/checks/opfs-download-worker.test.mjs
A f8d5521dfabaed72ee0e0b0323dbd1402c7b0c49 dev/checks/pwa-install.test.mjs
M 6d6935a5e9d4b33b046ce44511d884aa584be058 dev/checks/pwa-shell-upgrade.mjs
M 87e673a7f3cb7b8c88d1d8e23b4b4e203c6c7336 dev/checks/ui-accessibility.test.mjs
M 1e58e74e0477f5de78bbf1efbd53e4931770bc06 package.json
M d41e36cccf302950388a134ddc1b9760fb7b82c8 public/index.html
M 9b957cc46ceab4ba80a6fdac834f240f56aa343f public/scripts/main.js
M b72c5c22dd8237b378b8180729623ad60e0940fa public/service-worker.js
M dd3d161b0982c060d9bf2d4f96a73e9b6139336e public/styles/styles-main.css
```

## 实现与诊断边界

- **波纹**：移除中央静态 SVG 网格及同心圆，由五个不可交互、辅助技术不可见的装饰环替代。每环周期 8 秒，起始相位错开 1.6 秒；增强浅深两套环色，外圈扩散到首屏大部分。核心外框改为真圆并沿用既有 viewport 圆心计算。滚动正常；关闭动效时不另画静态同心圆；有对端或离线按既有装饰停播规则，无实际发现逻辑改动。
- **GitHub**：原图路径无修改，为共用 symbol 添加 24×24 `viewBox` 并修正引用；关于页恢复完整形状。首页页脚加可见文字的次级按钮（沿用语言键），窄屏正常滚动即可到达，不藏在菜单或关于页中。两处均指向 `https://github.com/Vikrant-Aleph/WispDrop`，具可访问名称与安全的新窗口关系。
- **移动安装**：从 `v1.12.0` 验证了同一点击会调用两个 `prompt()` 的旧缺陷；旧代码在小屏入口尚不可见时也会无条件拦截提示。新逻辑只保存最新有效一次性事件，并同步消费；等待中不能重复提示，失败/取消后收到新事件即可尝试；折叠菜单无可见入口时不截断原生流程。不把 `accepted` 当作安装完成；`appinstalled` 仅用于收起页面入口，也不能当作 Android 安装完成的实机证据。源码无“安装中”UI；当前未看到根路径清单、图标或 MIME 导致阻塞。不能断定报告中的系统安装进度由已修网页问题引起。iOS 未支持同一提示 API 的情形用系统分享菜单；未新增假提示或进度文案。
- **壳和回归边界**：版本号仍是 `1.12.0`；工作区的应用壳代次 `.1 → .2` 匹配 HTML 标记、七个直接加载地址、Worker 和检查期望。不改清单、分享目标、信令、传输协议、存储、SW 策略、安全、依赖和许可。PWA 夹具同时支持旧未版本化壳和上一发布版的版本化壳，允许没有改变的内容保持相同；匹配确切的对应代次资源字节，区分行尾转换与真正的内容变动；保留旧模式的无门控反例。

## 已执行验证

Windows、Node `24.18.0`、Chrome `158.0.8127.108`；仅临时 profile、合成数据、隔离回环。

| 检查 | 结果及范围 |
| --- | --- |
| `npm run check`；`npm run test:check`；`node --check`（本次两个浏览器脚本和主脚本）；`git diff --check` | 30 JS、56 JSON、169 资源、109 i18n 绑定、0 问题；115/115 基础（含 11 项安装和 13 项可访问性）；语法、空白通过。单独的双语说明与接收/传输/OPFS 定向 76/76。 |
| `node dev/checks/browser-loopback.mjs --ui` | QA 冻结复跑 10.0 秒退出 0；五环不同相位、真圆同心、明暗、减少动态、滚前后 ±2px、八宽度的窄屏/RTL/布局、GitHub 两入口与真实分别命中、既有真实文件/关于页来件等均通过。320/390px 折叠菜单不阻止原生事件、无残留提示；桌面可信 CDP 点击到替身 `prompt()` 一次且有用户激活，取消/接受/再次事件不假报完成。Chromium 本机实际发出可安装事件，CDP 清单解析、四图标及 `Page.getInstallabilityErrors` 无错误。未用合成浏览器安装验证系统过程。 |
| `node dev/checks/browser-loopback.mjs --ui --ui-screenshots` | 同一渲染源码的取图轮 17.1 秒通过，最终版额外的折叠菜单测试随后单独复跑。截取五个实际 CSS 动画句柄的错峰帧，正常与减少动态分开。主开发目验明暗/窄屏、仓库按钮与 About 图标。 |
| `node dev/checks/pwa-shell-upgrade.mjs`；`node dev/checks/pwa-shell-upgrade.mjs --old-ref v1.12.0` | PWA 专员用临时 profile/同源回环分别跑旧 `.23` 和已发布 `.1` → `.2`，355/354 次夹具请求并退出 0。涵盖首装/旧窗口等待、85 项预缓存、pair/share 查询、离线、旧窗口释放及带门控回退（`.1` 原样回退）；原无门控反例仍覆盖。主开发也实跑两条 `--static-only` 分支通过。 |
| `node dev/checks/browser-loopback.mjs --guard --stream --integrity --resume --resume-review --download-lifecycle --download-fallback --network-recovery --sw-log-privacy` | 主开发实际运行 175.7 秒退出 0：500 MiB 只补 262144000 B，完整文件 SHA-256 `bbc21746d1120dde34f0a0649d33809cd0908acc8cc2bb7cc758ae03c344e597`；短屏接收取消、下载取消重试、超过 60 秒读取、普通回退/源释放，守卫、信令恢复和隐私回归。同期 QA 后补的 UI 夹具代码不在此命令执行分支。 |

截图压缩包 `T-0010-UI-EVIDENCE-001.zip` 在仓库外临时目录，36 张 PNG，逐图 SHA-256 已复算；压缩包 SHA-256 `692c6aec2cd002b2424df481b04b739022e1486382487238a16fd741ccb9d4fd`。桌面 CSS 视口模拟不是手机真机或辅助技术证据。

## 仍未验证

用户手机和同一实例的安装状态、真实 Android WebAPK/系统安装、iPhone Safari 系统操作、Safari/Firefox、实机触控和屏幕阅读器、非根路径部署及生产网络未测试。若系统仍卡住，需手机系统、浏览器版本、安装入口和症状截图；确认远端实例采用同一版本且用手机信任的 HTTPS，再区别网页接线、浏览器安装与系统安装进度。候选未提交、未推送、不打标签、不发布、不部署。独立复审和正式验收独立于本报告。
