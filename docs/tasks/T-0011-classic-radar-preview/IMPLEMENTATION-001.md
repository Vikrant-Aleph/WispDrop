# T-0011｜IMPLEMENTATION-001：持续波纹与本地预览

2026-12-09（Asia/Shanghai）｜主开发 `lead`；实施/专项验证通过本会话获准的 Command Code DeepSeek 分工。依据 [TASK](TASK.md)、[SPEC-001](SPEC-001.md)、[PLAN-001](PLAN-001.md)。仅本地实施与自检，不代替独立复审、手机实机验收或发布。

唯一 `D:\project\WispDrop` 工作树，`master`，HEAD `3a6c4a9b3f0ba92d61b5de998a90f7b27eadacfc`。未暂存/未提交。以下是所有产品/检查改动的 `git hash-object --no-filters` 值，任务文档及仓库外取图不参与。

```text
M a7568f8353c24d66ac1b7f2cb4b3d5251e083a1d dev/checks/browser-loopback.mjs
M e0a843e5fa9ade01ff38ff08d1d0fb7e544f8fde dev/checks/icon-assets.test.mjs
M f0a32db4b31b056ad5fb584326705abee9a036c7 dev/checks/opfs-download-worker.test.mjs
M 799e0b3fa4e83601d7f58efd496c4ba5d702baae dev/checks/pwa-install.test.mjs
M 8b822f8cccf4821bdbc3826991176d6125f7a505 dev/checks/ui-accessibility.test.mjs
M 7c522ec63f78e84da0eb3dbb3745e4eb45929fe6 public/index.html
M d2314a18df800d14e5314ba9f8c19f7b84e89aa8 public/lang/en.json
M d179b94958aadf89b5dd107cbf1dd2ac7d2e35a1 public/lang/zh-CN.json
M 47882130fdc972b8ac033b10ab4277e0630e16da public/lang/zh-HK.json
M 46ddaa5172f96b19b6c8b3671a5f0399543337ba public/lang/zh-TW.json
M 7019f77dec43a8fa61eaa1287107f39af7365420 public/scripts/main.js
M 534c9acce0ba05a2a60b7bee7d7761bb6651eb24 public/scripts/ui-main.js
M 98f7cbe29548c90152c1fdf678f93a0ea78b9056 public/scripts/ui.js
M d10c15ff8b184bcb3a2efe8a3b7e45691dc31bef public/service-worker.js
M 10c637b49fc442575a8c0dbb5dde778a24f4a721 public/styles/styles-main.css
```

## 实际实现

- 旧 `v1.11.5` 在 Canvas 上绘八个等距环，半径一起匀速前进、约两秒交接一环；现用 CSS 的 16 秒线性周期、八个错相环、固定 2px 线宽及淡出，保留现代明暗配色和圆形核心，未复用旧页脚圆心或 Canvas。持续背景不依附设备或在线状态；减少动态仍显示不动的低强度环，不拦截交互。
- R-001：旧预览 390px 简中上首设备出现时核心移动约 33.3px、环仍用旧锚；外容器尺寸不变，原监听不到。现测真实核心位置，设备增删时同帧对齐，相关布局事件/观察目标有界重算，滚动直接更新。无永久帧轮询；不改设备发现或传输。
- 首页仓库入口从单独大按钮改为页脚信息旁的紧凑 GitHub 图标（保留触控区/可访问名，原仓库及关于页入口不变）。英文/简中/港中/繁中的三条 TURN 用户提示改成服务表述，保持翻译键与触发/判断；另补安装帮助两键，其他语种回退到英语。
- 用户更正后 `#install` 保留在「更多」。原版若初次事件到达时祖先折叠，`getClientRects()` 为空便弃掉事件；现在区分可展开折叠与不可达，保留最新事件并仍由同步点击消费一次。没有事件才给窄屏原生操作帮助，不拦浏览器手动菜单，不能把接受或发起安装说成系统完成。清单、核心信令、配置、传输、存储、安全未改。
- WispDrop 发行号仍 `1.12.1`，缓存壳 `.1→.2` 与 HTML 的代次及资源一致，未改 SW 路由或门控。未提交、推送、部署或安装依赖。

## 本地实测

- `npm run check` 30 JS / 56 JSON / 169 资源 / 111 i18n、0 问题；`npm run test:check` 124/124；`git diff --check` 通过。19 个安装事件单测；四语种的差异只有目标三提示与两帮助键。复审后仅改了 `main.js` 一处与代码不符的注释（不改行为），复跑上述门禁仍全绿。
- Chromium 158 / Node 24.18 临时 profile：专项 `--ui --ui-screenshots` 连续通过（34.2 / 30.9 秒），真实八环线性半径、桌面与窄屏几何、设备接入后仍动、离线模拟仍动和减动态静态；折叠接事件→展开→可信点击一次，不把接受当完成。取图目录 `wispdrop-ui-evidence-pSMZri`（45 张、在仓库外），实机触控/读屏/Safari/Firefox未验。
- 整合后对新预览的实际 Chromium 逐帧验证（390×800，简中，是真实同机 WebRTC 对端）：首个设备出现后核心/环 `274.7/275px`，离开后 `307.6/308px`；从页面首次可见到退出共 339 帧，最坏 0.4px。不是只对照 CSS 属性值。
- `node dev/checks/pwa-shell-upgrade.mjs --old-ref v1.12.1` 397 次请求、退出 0，覆盖 85 项预缓存、有门控 `.1→.2`、旧窗、私有查询、离线和回退。`--guard --network-recovery --sw-log-privacy` 13.8 秒通过，真实 64 KiB、双向 Unicode、屏蔽 UA 与恢复；均只隔离回环，未测系统安装器或生产。

复审及注释微调后再次复算：15 条路径逐一匹配，且 `npm run check`、19 项安装单测、`npm run test:check` 124/124 仍全绿。[REVIEW-001](REVIEW-001.md) 已放行、无阻塞；仅 Chromium 模拟与本地预览，未做手机真机或系统安装验收。

本地交互预览 [127.0.0.1:3412](http://127.0.0.1:3412/) 以受管后台作业 `pwsh-c8687b61b1d44365` 运行，HTTP 200、静态实际脚本与 WebSocket 配置已核验。仅监听本机、空 ICE、不启用外部信令/回退；旧 3411 已停止。原生菜单还卡「正在安装」需要真实机型、系统/浏览器版本和截图，既有本机资格/网页提示验证不等于手机系统安装完成。
