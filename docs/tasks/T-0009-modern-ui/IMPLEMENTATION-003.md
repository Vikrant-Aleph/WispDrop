# T-0009｜IMPLEMENTATION-003：来件层叠和 PWA 回归夹具复交

2026-12-09（Asia/Shanghai）｜主代理 `lead`；实施与专项验证使用 Command Code `deepseek/deepseek-v4.1-flash`｜依据：[SPEC-001](SPEC-001.md)、[PLAN-002](PLAN-002.md)、[REVIEW-002](REVIEW-002.md)、[FIXES](FIXES.md)。本轮取代 [IMPLEMENTATION-002](IMPLEMENTATION-002.md) 作为当前候选；仍保留其有关首页波纹、PWA 版本隔离和双语 README 的实施说明。已完成本地自检，尚未正式验收。

## 候选

唯一 worktree `D:\project\WispDrop`、`master`、基准 `32b14bacb7df7667a4e61c646912fb1328ae58d0`。送审时未暂存、未提交。从上一候选只变更五个产品/检查路径：`ui.js`、延迟样式表、UI 浏览器夹具、无障碍单测及独立 PWA 夹具。以下为本机 `git hash-object --no-filters` 值，`A` 为当时未跟踪新增；不含任务文档及截图。集成前另按 Git 的行尾过滤结果逐路径核提交树。

```text
M 120b8c84017d58780688160c25fe445322e732a3 dev/checks/browser-loopback.mjs
M 3c4ceac038dffab811ec594428a1834182a43a6a dev/checks/check-project.mjs
M 478a851c0d9298c976ba9642c693d364902defc5 dev/checks/check-project.test.mjs
M 75dee738ec29cd234d21bf8e64150dc8ca063bf5 dev/checks/icon-assets.test.mjs
M 218c22cd3ba678fcc2276a300ca159704349e7de dev/checks/opfs-download-worker.test.mjs
A 5ef67395c03a90b6d0aa2183b82def192b7ae11e dev/checks/pwa-shell-upgrade.mjs
A 202cb45a0afc9c4f3bb74ccf1e0f9f3bebcc2eb4 dev/checks/ui-accessibility.test.mjs
M fd73e1dff4b5c0e0f5a5f40558639ceb483400b1 package.json
M 4dfd4a7ffcdd51172c13feb3431d8c4221dccd55 public/index.html
M 927b01c2ac4fd2da52f031c7fa0261f009e45a6f public/lang/ar.json
M 119bdbee074376789fb9eaf6e49291c011e329ef public/lang/de.json
M 952c8736eabe0c350fc49d9e26f487f06cb209f2 public/lang/en.json
M 02ecab5ef0a5f8f03a9d72ad525e66e52a7e47ad public/lang/zh-CN.json
M cf46572f3faf46c30fe99bad73f590e3edf4f1bf public/lang/zh-HK.json
M 4d33b5244802d5ece19d87255a021f288c44dabe public/lang/zh-TW.json
M eb060fd2d69132bc966f7c883a4a17958b3c4cd6 public/scripts/localization.js
M 6bc167c94bcea877ce60fcb3cefd4ab49231e6f8 public/scripts/main.js
M 970c4d75481dd567e6065c83d1c471e4e26b7e33 public/scripts/ui.js
M f93a12b0a73010e49ecdf6e42669f5e71819de41 public/scripts/ui-main.js
M dad4442f8cf780d6badf3587b57eb47e76d7be90 public/service-worker.js
M 272c4383070fdbcd48d5a7f9481401d00c783833 public/styles/styles-deferred.css
M 774542041010ffd0ece43eaed4049b2952f4d900 public/styles/styles-main.css
M 60800f077bf142c0bc9d067ce409c3461248e133 README.en.md
M 37805676805da3bf4f5000ad804412da63b34632 README.md
```

## 实施差异和边界

- **R-011 / AC-003、AC-004**：重现 About 层在来件弹窗上方，`inert` 命中穿透不能证明人眼看到操作。仅把正在处理的顶层弹窗置于 About 34 之上、Toast 40 之下；其余弹窗维持基础层 30。About URL/关闭语义、模态背景隔离和请求处理保持原样。新增单测核层级及关闭释放内联层；真实来件用例额外取图，证明 About 保持打开时可接受并下载，关闭结果后恢复自身关闭入口。
- **R-012 / AC-005 的检测**：主开发此前复跑通过正向、私有查询、离线和有门控回退，但尾部无门控反例一次超时。把反例换到独立回环 origin，明确等待 `controllerchange` 和旧缓存消失后只采样一次壳字节；仍断言旧文档读到新字节，未放宽正向门禁或超时。扩大失败诊断，测试退出时只清当前运行创建的 Chromium 与临时目录；实施方用临时故障注入验证退出 1 且该运行无残留。对旧反例说“复用注册可能带来更新时序耦合”是推断，不能归因到唯一浏览器内部机制。PWA 产品、资源代次 `.24`、请求策略、传输和持久化未改。
- 保留 [README 改进说明](../../../README.md#L29) 和[对应英文](../../../README.en.md#L29)。首页波纹仍是纯装饰；在实际 55% 帧，外径约为首屏较长边的 83%。减动态模式保持静态波纹；滚动前后圆心随雷达，未把扩散程度说成发现范围。

## 本地证据

环境：Windows、Node `24.18.0`、Chrome `158.0.8127.108`，使用临时 profile、隔离回环服务和合成数据，不运行生产或公网验证。

- `npm run check`：30 JS / 56 JSON / 169 资源 / 108 个静态 i18n 绑定，0 问题；`npm run test:check` **102/102**（含 11 项 UI 用例）；README 与 7 个接收/传输/OPFS 定向测试合计 **76/76**；两个回环脚本的语法与 `git diff --check` 退出 0。
- `node dev/checks/browser-loopback.mjs --ui --ui-screenshots`：隔离 UI **15.6 秒**，8 个 CSS 宽度、LTR/RTL、明暗、窄屏语言、Tab/焦点、Space/Enter、十卡布局与滚动态波纹均通过。R-011 的新合成来件为 64 KiB，实际接受、下载并独立核 SHA-256：`aboutZ < dialogZ < toastZ`，About 保持 `:target`，关闭结果去除 inert/aria-hidden，随后可通过自己的关闭控制回到主界面。
- `node dev/checks/browser-loopback.mjs --guard --stream --integrity --resume --resume-review --download-lifecycle --download-fallback --network-recovery --sw-log-privacy`：**174.0 秒**，500 MiB 接收刷新只补 `262144000 B`，复原 `524288000 B`、SHA-256 `bbc21746d1120dde34f0a0649d33809cd0908acc8cc2bb7cc758ae03c344e597`；实际取消后继续新传、浏览器取消下载并重试、关闭结果后 OPFS 超过 60 秒可继续、普通下载回退及释放均通过。`--ice-probe` 3.5 秒通过，未发送真实 STUN。直写只到 picker 替身。
- `node dev/checks/pwa-shell-upgrade.mjs`：终版整套实施代理连续三次退出 0，主开发另跑退出 0（本次 362 次夹具请求，数量因运行而异）。同源 `.23`→`.24` 旧窗不被接管、85 个新缓存键、两个私有入口、新版离线与带门控回退均通过。负例在独立 origin 明确观测到无门控接管及壳混代，不把它当支持；原样旧版必须先排空客户端再原子回退，该替代流程未做实机验证。

本机临时目录中的截图包 `T-0009-UI-EVIDENCE-R011-8c8e7f76.zip`（未进仓库）SHA-256 `982ce0031d8ff87be49e95b43c74c73f47224090472cfc0774fd0ceb7a8e1941`，含 19 张改造前、32 张当前、逐图 SHA-256 清单，主开发逐图复算一致。R-011 修复图 `about-with-incoming-request-390-dark.png` 实为 390×800 CSS 模拟；用正常动画真实帧冻结、减少动态静态帧分别留证。

## 不等同于验收

未做 Safari/Firefox、iOS/Android 实机、安全区、系统拖放/保存/分享、读屏、已安装 PWA 的 OS 级切换、连续第二代升级、非原子/无门控回退的可用性保证、真实跨端公网与 NAT。复审结论及不同于正式验收的 Git 推送按 [任务入口](TASK.md) 记录；用户只授予向当前核实上游快进推送，不授予实际部署、打标签或发布。
