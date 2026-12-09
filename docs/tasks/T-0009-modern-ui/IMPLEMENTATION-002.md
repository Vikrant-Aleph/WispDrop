# T-0009｜IMPLEMENTATION-002：审查修复及雷达扩展候选

日期：2026-12-09（Asia/Shanghai）｜主开发与整合：`lead`；专项由获准的 Command Code `deepseek/deepseek-v4.1-flash` 承担｜依据：[SPEC-001](SPEC-001.md)、[PLAN-002](PLAN-002.md)、[REVIEW-001](REVIEW-001.md)、[追加授权](TASK.md)。本报告取代 [IMPLEMENTATION-001](IMPLEMENTATION-001.md) 作为当前候选的实施交付。新一轮独立审查和 Git 集成尚未发生；未正式验收或发布。

## 候选绑定

同一唯一 worktree `D:\project\WispDrop`、`master`、HEAD `32b14bacb7df7667a4e61c646912fb1328ae58d0`；此时未暂存、未提交。下列 24 条包括产品、测试、README 及 npm 测试入口，不包括任务记录和仓库外证据。用 `git diff --name-only`、`git ls-files --others --exclude-standard` 及 `git hash-object --no-filters -- <path>` 重算本机原始字节（`M` 修改、`A` 未跟踪新增）。Git 提交后的 CRLF 规范化需用过滤后的路径哈希与提交树另比。

```text
M 2a9e28719d0bc40b83609e7aa2b5e69774b6d9fd dev/checks/browser-loopback.mjs
M 3c4ceac038dffab811ec594428a1834182a43a6a dev/checks/check-project.mjs
M 478a851c0d9298c976ba9642c693d364902defc5 dev/checks/check-project.test.mjs
M 75dee738ec29cd234d21bf8e64150dc8ca063bf5 dev/checks/icon-assets.test.mjs
M 218c22cd3ba678fcc2276a300ca159704349e7de dev/checks/opfs-download-worker.test.mjs
A 2f202292afa89f2fea7ff0f4881da3b9d7d108b5 dev/checks/pwa-shell-upgrade.mjs
A 1cf317ab7329f8ed94055622aa081dcd853676ad dev/checks/ui-accessibility.test.mjs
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
M f9af129cc552b42a1fc6a4fa4a1df619de95729e public/scripts/ui.js
M f93a12b0a73010e49ecdf6e42669f5e71819de41 public/scripts/ui-main.js
M dad4442f8cf780d6badf3587b57eb47e76d7be90 public/service-worker.js
M e507686d20f3adca1d90eb04bc5b5598b4326bc3 public/styles/styles-deferred.css
M 774542041010ffd0ece43eaed4049b2952f4d900 public/styles/styles-main.css
M 60800f077bf142c0bc9d067ce409c3461248e133 README.en.md
M 37805676805da3bf4f5000ad804412da63b34632 README.md
```

## 相对首版的变更

| 事项 | 实施与取舍 |
| --- | --- |
| 首页 / R-001 | 卡片保留方案中的整页自然滚动；补十卡布局断言，不伪造对端状态。雷达加 viewport 装饰层，基径为 `92vmax`，可见的正常动画 55% 帧达到 `0.90` 倍基径；保持浅淡、不拦输入、不撑宽页面，减少动态时用静态波纹。CSS 固定层的圆心使用视口坐标并随滚动更新；不从动画推断连接状态，不修改设备发现。 |
| R-003 / R-006 / R-010 | 打开的顶部弹窗隔离背景并管理 Tab，关闭后尽量归还调用控件，关低层不抢焦点；保留原隐藏属性值和既有接收/取消业务。语言弹窗只滚动语言列表，短窗口保留标题。改善需要辨识的控件描边；翻译的设备管理标签用 DOM 安全赋值。卡片增加 Space、Shift+F10 等实际键盘用例，取消仍为同级控件。 |
| R-002 / R-004 / R-005 / R-010 | 保留所有语言按钮及英语回退、旧字体和旧 Worker 的分发文件/许可；移除无消费者的画布重绘事件。复用静态检查器验证默认英文包的静态键及属性后缀，未要求 46 个语言包补译。双语 README 比较小节各加一条真实 UI 说明。 |
| R-008 | 本地复现：`.23` 控制窗口仍存在时，私有配对/分享查询走网络拿到 `.24` HTML，旧缓存提供缺失 Canvas 依赖的 `.23` UI 脚本，初始化报错。`.24` 安装仅首装立即接管；升级等旧客户端退出。HTML、动态脚本/样式、语言包使用同代 `?g=` 键，共享资源与缓存/隐私分流保持原有语义。未改网络信令、传输协议、IndexedDB/OPFS、SW 分享目标、清单、安全策略、依赖或许可。 |

## 对当前候选的验证

Windows / Node `24.18.0` / Chromium `158.0.8127.108`，临时 profile 和回环 HTTP、WS、CDP，禁真实 ICE 服务与非回环网络。所有列明结果为已实际运行，期望值不作证据：

- `npm run check`：30 JS、56 JSON、169 资源、108 个静态 i18n 绑定，0 问题；`npm run test:check` **100/100**（含 9 项无障碍）；两个回环脚本通过 `node --check`；`git diff --check` 通过。README 双语与 7 个接收/流式/恢复/OPFS 定向测试合计 **76/76**。
- `node dev/checks/browser-loopback.mjs --ui --ui-screenshots`（`browser-qa`，15.2 秒）：最终隔离 UI 及 31 张截图。8 个宽度；十卡布局为两真实对端加八布局克隆；德语、繁中窄屏及法语回退，再验中/英/阿语和 RTL 长名。320×360 语言窗口标题不被滚出，焦点返回；三个弹窗打开时背景不在 Chromium AX 树，关闭可回到 opener；Enter/Space 的 `selectMultiple` chooser 事件及 Shift+F10 文本弹窗通过。滚动前后雷达对齐且不横溢/拦操作；正常模式通过 Web Animations API 暂停真实动画 55% 后取图（未走替身），减动态另取静态图。
- `node dev/checks/pwa-shell-upgrade.mjs`（`pwa-repair`，终版 485 次隔离回环请求）：以真实 `.23` 基准树与 `.24` 候选在同源切换，首装立即控制、`.24` 等待且 85 个缓存项就绪；旧窗口保持 `.23`；合成配对与分享新文档均用一致 `.24` 资源；旧窗口释放后激活清旧、离线重载和私有查询回退通过。支持**带同样等待门控**并同步投放资源的回退构建；未带门控的反例实证会在打开窗口时接管，原样回退至少要原子投放、先释放全部客户端，不可承诺同时混放安全。中间负对照分别移除门控及世代键，均按预期失败，恢复后以本表指纹重新通过。
- `node dev/checks/browser-loopback.mjs --guard --stream --integrity --resume --resume-review --download-lifecycle --download-fallback --network-recovery --sw-log-privacy`（`lead`，**180.2 秒**）：当前候选实测，500 MiB 接收刷新后只重传末段 `262144000 B`，复原 `524288000 B` 文件，SHA-256 `bbc21746d1120dde34f0a0649d33809cd0908acc8cc2bb7cc758ae03c344e597`；真实接收取消后同对端续用、Chromium 原生下载取消/重试、关闭结果超过 60 秒仍读 OPFS、读完回收与独立普通下载回退均通过。微信/QQ UA 防护、信令恢复、关于页语言与 Service Worker 脱敏通过。直写仍只测同步激活到 picker 替身。

前后截图证据包 `T-0009-UI-EVIDENCE-FINAL-380596c0.zip` 在本机临时目录、未进仓库，SHA-256 `7d24adebf83acf200fa60190f312af6b27de5c128f6999a714cce2ac93951555`；19 张基准、31 张当前候选，与逐图校验清单一同打包。主开发逐图重新核验哈希。此为桌面 Chromium CSS 视口 1×，非移动真机照片或平台验收。

## 未验证 / 集成边界

未验证 Safari/Firefox、真实移动端及安全区、触屏/系统拖放、读屏、原生保存/分享/安装后的 OS 生命周期或真实公网跨设备网络。已通过的是同源回环的 Service Worker 代次切换，不是已安装 PWA 实机验收，不据此保证不受限的旧版回退。此报告先于本轮独立复审生成；经独立复审无阻塞后仅按用户授权向指定 Git 分支提交和快进推送，不能作为部署、版本标签或 Release 授权。
