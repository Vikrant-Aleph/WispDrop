# T-0012｜IMPLEMENTATION-001：首帧共心、合成动画与安装排查

2026-12-09（Asia/Shanghai）｜`lead` 协调；实施/只读排查/验证由本会话获准的 Command Code `deepseek/deepseek-v4.1-flash` 分工完成｜依据 [TASK](TASK.md)、[SPEC-001](SPEC-001.md)、[PLAN-001](PLAN-001.md)。本地实施与自检，不是平台验收或发布。

## 候选

唯一 `D:\project\WispDrop` 工作树，`master`。基准 `78efb026a0eee39ced4d9e499b231c92a97acbf0`（`v1.12.2`）。候选提交：

```text
92b9a06 fix: keep radar waves concentric and animate them on the compositor
6906935 chore: drop a temporary browser probe from the candidate
2ec96b8 fix: keep an install entry on coarse-pointer phones in any orientation
6614870 test: verify first-frame concentricity and compositor-only radar motion
658f5e5 fix: keep the share target inside the manifest scope
```

工作树干净，`HEAD` = `658f5e51d1a0137d51f3b32886a18a2a4bed4d12`，与 `origin/master` 一致（按用户要求每步提交并推送）。以下是 `78efb02..HEAD` 中产品/检查路径的提交内 blob：

```text
M 2f74cbc192194b4badec725ef389013eb7f8df80 dev/checks/browser-loopback.mjs
M 38995f0bb8bdf589760fea66b9a650b057eba663 dev/checks/icon-assets.test.mjs
M ee57d8e8cd706bdb0a9ec823b4511ed83600b735 dev/checks/opfs-download-worker.test.mjs
M 823f5e119106ca3cb67b0da07cb7bea613feab15 dev/checks/pwa-install.test.mjs
M 157f0e974f3149002eaa3ec42b39da40fd31680c dev/checks/ui-accessibility.test.mjs
M 0c5f66fc7707e657833293a3ca16fff61f3d9647 package-lock.json
M a2f6ccf010959b276a8b5177db9ee2853697e9f8 package.json
M dd7c44fb952ba63a750688754344c2012c2d40ee public/index.html
M 490d7750cf6775c24b48ea6cb44e479c3c73f9c8 public/manifest.json
M 252335a6182ecf4c2a5c12e10142c1ec0fa1780f public/scripts/main.js
M 681b4a18c8df43733ae036de03e83fddd292d24a public/scripts/ui.js
M a3a8395e4c4e3564c3280f1f19e64ee7f41f03cc public/service-worker.js
M e0c06f085bca4060a4a3cba942660989fb140cf0 public/styles/styles-main.css
```

版本 `1.12.3`、应用壳 `1.12.3-wispdrop.1`（HTML 8 处、Worker、缓存名断言同步）。尚未打标签或发布。

## 变更与证据

| 项 | 实现 | 实测 |
| --- | --- | --- |
| 首帧共心 | 波纹仍 `position: fixed`，但 `.radar:not([data-halo-ready]) .radar-ripple { visibility: hidden }`；`syncRadarHaloCenter()` 测量真实 `.radar-core`、写 `--radar-halo-x/y` 后同任务开 `data-halo-ready`。消除早先以 `50% 50%` 回退中心绘制的首帧。 | 从 `document_start` 逐帧采样真实 rect：首屏最坏 0.50px（573ms 首个可见帧即 0.50px）；首 peer 到达 273 帧最坏 0.50px；离开 17 帧 0.05px；1440px 0.20px。反向对照强推 anchor 到 514/307 后 43/43 帧被拒（最坏 140.5px），还原恢复。已知观感差异：核心与底色先可见，波纹约 573ms（本机）在 hydrate 后才出现；这是用“暂不绘制”换掉偏心帧，不是零延迟。 |
| 动画流畅度 | 关键帧由 `inline-size` 改为合成 `scale` + `opacity`，布局盒固定 92vmax；16s 线性、8 环负延迟不变；动画态 4px 描边补偿缩放（中段≈2px），减少动态静帧恢复字面 2px 与静止尺寸。 | 一次性手工测量（仓库夹具不可复现该时长/限速）：6 秒空闲窗口（390×800、CPU 6×）旧 `inline-size` 1071 layout / 1071 style recalc / 5055ms task；新 0 / 1 / 40ms。仓库内 1 秒采样窗（390×800，未限速）实测 0 layout、0 style recalc，强制布局金丝雀 132 次证明计数有效；样式重算未有对称金丝雀。未测量帧耗时分布与合成层数量。 |
| 观感 | 相位冻结对比 1.12.2 基线：直径分数与不透明度四组完全一致（`[0.224,0.345,0.466,0.588,0.709,0.83,0.951,0.103]`），整体位移 0。 | 一次性手工对比（同视口/主题/0.2 相位，`uiPhaseCapture` 只记录几何，像素占比为手工脚本结果）：差异像素占比 0.62%–2.36%；4px 补偿使外缘最粗约 3.8px、新生环约 0.4px（旧版恒 2px）。已作为已知观感变化记录，而非零影响。 |
| 安装入口 | `#install` 仍在「更多」；折叠但可展开时保留最新事件、展开后可点，事件同步消费；`preventDefault` 只抑制自动提示，不禁用浏览器菜单。新增宽屏触控（`pointer: coarse`）也显示安装帮助，修复横屏手机无任何入口。 | Node 19/19；浏览器 320/390 折叠接手后一次可信点击；844×390 横屏由新用例覆盖（源码级）；`Page.getInstallabilityErrors = []`、真实 `beforeinstallprompt` 触发。 |
| 安装诊断 | 只读复现并修复可在本机证实的清单缺陷：`share_target.action` 由绝对 `/` 改为 `./` 并显式 `scope: "./"`，子路径下不再被 Chrome 丢弃；根路径解析结果不变。 | 子路径实测（手工 CDP）：改前 `action` 被忽略且 `share_target` 失效；改后字段一致。新增离线单测以 `https://host/app/manifest.json` 与更深路径解析，断言 scope 与 action 都在清单目录、根路径解析为 `/`。 |
| 版本/缓存 | `1.12.3-wispdrop.1`，HTML/SW/测试同代；旧 `1.12.2-wispdrop.1` 列入清理期望。 | `pwa-shell-upgrade --old-ref v1.12.2` 355 次回环请求通过：等待升级、85 项预缓存、私有查询、离线、有门控回退；`--sw-log-privacy` 缓存名通过。 |

## 命令与边界

- `npm run check` 0 问题（30 JS / 56 JSON / 169 资源 / 111 i18n）；`npm run test:check` **128/128**（另跑 `dev/checks/opfs-download-worker.test.mjs` 12/12；该文件不在 npm 脚本内）；`node --check` 与 `git diff --check` 通过。
- 减少动态首帧与缩放/RTL 首帧为一次性手工测量，没有可复现的 fresh-load 夹具；仓库内减少动态验证是在已加载页面上切换媒体后检查环不显示动画。
- `node dev/checks/browser-loopback.mjs --ui --ui-screenshots` 由 QA 连跑 3 次 32.5–32.7 秒通过（49 张截图，`wispdrop-ui-evidence-7l31ki`）；主开发在清单变更后又跑 `--ui` 22.2 秒通过。
- 所有浏览器证据来自桌面 Chromium 158 的 CSS 视口模拟（含 CPU 节流），**不是手机**；真实 Android/iOS、系统 WebAPK、真实 GPU 显存未验证。手机「正在安装中」没有在本机复现：网页清单/图标/SW 资格在本机通过，HTTPS 信任与 Play/WebAPK mint 属设备侧，未修也不宣称已修。
- 子路径无尾斜杠时相对清单链接仍会丢失清单；本项目自带 Express 只服务根路径，未改服务端路由，作为部署边界记录。

预览：[127.0.0.1:3413](http://127.0.0.1:3413/)（受管作业 `pwsh-a159e7d2b99f417e`，仅本机、空 ICE、无外部信令）。未部署、未打标签、未发布 `1.12.3`。
