# T-0009｜IMPLEMENTATION-001：UI 现代化候选

日期：2026-12-08（Asia/Shanghai）｜实施及自检：原会话和本轮主开发 `lead`｜依据：[SPEC-001](SPEC-001.md)、[PLAN-001](PLAN-001.md)｜状态：本地自检通过，提交独立审查；不是验收报告。

## 绑定候选

`D:\project\WispDrop` 是同一个 `master` worktree，HEAD `32b14bacb7df7667a4e61c646912fb1328ae58d0`。未暂存、未提交。接手时 15 个产品/检查路径逐个匹配 [CHECKPOINT-001](checkpoints/CHECKPOINT-001.md)；本轮只追加了 RTL 长名定向夹具、画笔独立布局列和失焦时的视觉滚动复位。以下取最终工作区原始字节；不包含任务索引、任务记录或仓库外截图，也不会在其他 worktree 自动出现。可用 `git diff --name-only -- public dev/checks` 和 `git hash-object --no-filters -- <path>` 重算，另查无暂存差异或相关未跟踪文件。

```text
M ae942c3530339fc7baf8a1c4c8a1212aa30a107b dev/checks/browser-loopback.mjs
M 99838f3178257245dfffe6770b667011c60c91ec dev/checks/icon-assets.test.mjs
M e3407a65684434d218ee7e8cb29815d5d5950e23 dev/checks/opfs-download-worker.test.mjs
M 6dafc430326a7a36e298a9745049c9b55e1dff6e public/index.html
M 927b01c2ac4fd2da52f031c7fa0261f009e45a6f public/lang/ar.json
M 119bdbee074376789fb9eaf6e49291c011e329ef public/lang/de.json
M 952c8736eabe0c350fc49d9e26f487f06cb209f2 public/lang/en.json
M 02ecab5ef0a5f8f03a9d72ad525e66e52a7e47ad public/lang/zh-CN.json
M cf46572f3faf46c30fe99bad73f590e3edf4f1bf public/lang/zh-HK.json
M 4d33b5244802d5ece19d87255a021f288c44dabe public/lang/zh-TW.json
M ba75376ea120a6c2a25956a7801e88c762163042 public/scripts/ui-main.js
M 9b43cad5e77c86ba03229f98d81bbbcfdbf0f1ec public/scripts/ui.js
M a8aa0c4aa17d803f4e016416471305a502d36425 public/service-worker.js
M f6c53db4e14c71f961433960cc7dc937bbb8872a public/styles/styles-deferred.css
M d04caea822d542f52b6f7ac46241979156b3b01c public/styles/styles-main.css
```

## 实施与自检覆盖

| 要求 | 实际变更与证据 |
| --- | --- |
| REQ-001 / AC-001 | 保留品牌 Logo；应用壳、工具栏、简短标题、空态、CSS 雷达和快速入口换成共享令牌及系统字。装饰雷达复用原视觉事件，不执行探测；配对和房间快速按钮同步调用原入口。隔离 Chromium 验证零/一/两个真实本机浏览器对端、滚动和去除卡片；一对端布局做 8 宽 × 3 语 × 2 主题，无水平溢出。 |
| REQ-002 / AC-002 | 保留 `x-peer#peerId.ui`、文件 label/input、多文件和取消请求对象。卡片支持同步键盘激活；同机 64 KiB SHA-256 下载、双向多行 Unicode、真实新建及加入配对/房间、离开及解除配对、NAT 的逻辑前侧/中线和长名滚动已检。320px 阿语短/长拉丁本机名经真实编辑检测，画笔和编辑框独立、首字符失焦后仍可见；没有新增连接状态。真实系统拖放与触摸未验。 |
| REQ-003 / AC-003 | 统一十个对话框、关于页、内置浏览器屏蔽页和 Toast；保留关闭分支、六位/五字符键与 QR 格式，给可见窗口加语义；Toast 独立通知和关闭避免清空传输焦点。真实配对弹窗的 Shift+Tab / Tab 在两端环绕，语言选择和主题的键盘焦点通过；微信/QQ UA 的精确提示与禁止正常初始化通过。关于页英/三种中文显式切换、法语英文回退通过；不代表每个窗口的关闭矩阵、屏幕阅读器或系统分享已验。 |
| REQ-004 / AC-004 | 只改卡片进度、请求、结果及校验提示呈现，继续区分直接写入、下载重试和普通下载，保留同步用户激活，未改协议、校验、写入/恢复/清理。当前候选通过 OPFS/ZIP、完整性正反例、500 MiB 接收刷新续传、发送刷新及同指纹内容变动、真实取消后同对端新传、原生 Chromium 下载取消再试/超时持有/源释放和普通回退。直写用真实点击到 picker 替身，非原生保存窗口实测。 |
| REQ-005 / AC-005 | 保留清单、分享目标、PWA 身份/存储键及 SW 请求策略；应用壳 `.23` → `.24`，仅移除旧 Canvas Worker 和未用字体的预缓存引用，文件仍保留；测试固定新世代。保持现有语言按钮值/顺序及键；六包各新增 14 个 UI 文案键，其余由既有英语回退。在 Chrome 核对三语、显式/系统浅深色、Focus-visible、减少动态、RTL、真 SW 控制与隐私/离线回退；CSS 安全区有实现，未用真机验。 |

与计划的具体差异：未动启动脚本、核心文件传输或新增依赖；实际改动包括 HTML 首绘主题属性、两项缓存期望调整、检测与截图夹具。仅在本地候选范围内可按呈现变更回退；将来若分发，旧应用壳切换须重新验证，不能靠清空 IndexedDB/OPFS。

## 复验命令与结果

Windows，Node `24.18.0`、npm `11.16.0`、Chrome `158.0.8127.108`。浏览器用临时 profile、回环 HTTP/WS/CDP、空 ICE 服务器列表及同机 host candidate，关闭 WS 回退，阻断外部 HTTP；使用合成文件/文字。全部命令出口 `0`：

- `npm run check`：30 JS / 56 JSON / 169 引用，0 问题。`npm run test:check`：84/84。`node --check dev/checks/browser-loopback.mjs` 和 `git diff --check` 通过（Windows 工作区有 Git 换行提示，不是检查失败）。静态核对：原 63 个 DOM ID 保留、现 84 个唯一 ID，47 个非空语言按钮值/顺序不变；抽验浅深各 10 组令牌文本对比，最低 5.80:1 / 7.24:1，焦点色在 3 类表面最低 5.42:1 / 7.89:1，不是全站 WCAG 审计。
- `node --test dev/checks/receive-ui.test.mjs dev/checks/stream-writer.test.mjs dev/checks/transfer-flow.test.mjs dev/checks/resume-manager.test.mjs dev/checks/resume-timeout.test.mjs dev/checks/opfs-download-page.test.mjs dev/checks/opfs-download-worker.test.mjs`：74/74。
- `node dev/checks/browser-loopback.mjs --ui --ui-screenshots`：检查点原快照先通过（11.7 秒）；最终指纹复跑通过（11.6 秒，包含画笔盒与首字符断言）。8 个 CSS 宽度 320/375/390/768/1024/1280/1440/1920 px；英语、简体中文、阿语；浅深色。配对弹窗测 Tab 双向循环；卡片测 Enter 触发 `selectMultiple` 的 CDP 拦截事件，不是人工操作的系统文件窗口。普通文件实测下载 `65536 B`，SHA-256 `2d11d1a7a41962c5ccb20f41e4d688e8cf775613b7dba895a455ac32046c8e13`。
- `node dev/checks/browser-loopback.mjs --guard --stream --integrity --resume --resume-review --download-lifecycle --download-fallback --network-recovery --sw-log-privacy`：**最终候选** 177.1 秒通过，不仅沿用检查点的 184.2 秒旧证据。500 MiB 最终下载 `524288000 B`；接收刷新后从 `262144000 B` 续接，实际仅发送尾部 `262144000 B`，总文件 SHA-256 `bbc21746d1120dde34f0a0649d33809cd0908acc8cc2bb7cc758ae03c344e597`；检查 IDB/OPFS 释放。关闭结果约 61 秒仍在读；流排空后释放，另用普通下载取得已有 OPFS File，未多写副本。防护、信令恢复、关于页及 SW 隐私通过。

## 视觉证据

本机临时目录的截图证据包 `wispdrop-t0009-handoff-4844604f/T-0009-UI-EVIDENCE-001.zip`（仅本机/会话交付，未进仓库），SHA-256 `4686f3fa2cbb039c5a05e224e4245a8189fa0394b9166fe182b56053bf8f48fa`。压缩包 `01-before` 收录检查点留下的基准 19 张；`02-after` 收录最终候选 20 张，19 张同名可比、另有 `single-320-ar-dark-long-local-name.png`；`03-intermediate-rtl` 单独保留旧候选出现画笔叠字的截图，并非改造前基线。解包逐张核验 40 张 SHA-256。取样含空态、设备卡片、语言、真实配对/房间号码及 QR、传输请求/结果；设备名和房号来自隔离夹具且各次随机。CSS viewport 1×，不是移动设备像素或触屏测试。本机临时原图目录：前 `wispdrop-ui-evidence-4Vsgmf`、后 `wispdrop-ui-evidence-mHdfxq`。

## 未验证与交付门槛

- 未验证 Safari/Firefox/iOS/Android、实际安全区、触摸/系统拖放、辅助技术读屏、原生系统分享/通知/保存窗口，或外部跨设备、网络与真实 NAT。未以单独诊断夹具确认全部 ICE 诊断交互；代码路径未改。
- 已验证新安装态 SW 控制、缓存与离线壳逻辑；未验证已安装 PWA 在同一部署源从 `.23` 升到 `.24` 的实机生命周期。无托管 CI、镜像构建或分发产物验证。
- 独立审查在本报告之后进行；最终验收、集成、发布均未发生。未访问生产、未安装依赖、未提交、推送、合并、部署或发布。
