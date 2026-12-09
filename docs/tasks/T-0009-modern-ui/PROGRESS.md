# T-0009｜实时进度

## 2026-12-08 基线与启动

- W-001 `DONE`：确认 `D:\project\WispDrop` 为唯一 worktree，`master` HEAD `32b14bacb7df7667a4e61c646912fb1328ae58d0`；初始 `git status --short --branch --untracked-files=all` 干净，未操作远端。按 [TASK](TASK.md) 授权开始，非历史任务重开。
- 基线：Node 24.18.0、npm 11.16.0；`npm run check`（30 JS / 56 JSON / 172 引用、0 问题）、`npm run test:check`（84/84）、`git diff --check` 均退出 0。使用已安装依赖和独立临时 profile，Chrome 158.0.8127.108 的 `node dev/checks/browser-loopback.mjs --guard --network-recovery` 退出 0，验证同机发现、双向 Unicode、64 KiB SHA-256 实际回环下载、应用壳控制、微信/QQ UA 拦截、信令恢复和关于页语言回退。此轮未取视觉截图。
- 代码边界：`x-peers` 与 `x-no-peers` 的相邻空态、`x-peer#peerId.ui`、原生文件 label/同步用户激活、取消请求对象、`[show]` 与结果下载按钮、主题/语言存储键、首次渲染及 PWA 预缓存。NAT 既有同级位置及中线不能回归；CSS 雷达只重做原背景表现。没有待完成外部操作。
- W-002～W-004 `DONE`（实施差异已落盘，自检在 W-005）：主开发持有 HTML、主样式、UI 脚本与翻译；组件代理仅写延迟样式；浏览器代理仅写回环工具。UI 不改核心传输、协议和存储；缓存世代 `.23` → `.24`。未授权外部操作未执行。
- W-005 `IN_PROGRESS`：中间候选通过静态 84 项和追加传输/存储 74 项；隔离 Chromium 矩阵曾发现 320px 原生文件输入的隐藏布局盒溢出，通过限定该隐藏控件尺寸修复，不更改选择器激活。首次组合传输验证通过 500 MiB 续传等阶段，但在 600px 以下的短视口中接收取消处于首屏外；已增加短窗口雷达与标题适配，按相同真实点击断言复验。另有改前/后取图、真实配对/房间以及 NAT 几何的中间验证；候选最终证据待固定。
- 全套隔离传输在短视口修复后复跑通过（184.2 秒）。最近一次视觉取图后另修了 RTL 设备名与编辑笔重叠，并加了键盘循环和多文件选择器拦截断言；这两处最终差异尚未验证。
- 23:42：用户要求停止并从新会话接手。已暂停原 Goal，无运行中的后台操作。[CHECKPOINT-001](checkpoints/CHECKPOINT-001.md) 记录当时实际候选及恢复条件。

## 本轮接手

- 同一 `master` worktree 与基准 HEAD、无暂存差异、15 个产品/检查路径的原始 blob 指纹均匹配 [CHECKPOINT-001](checkpoints/CHECKPOINT-001.md)，未覆盖原候选。授权仍限呈现及相关本地验证。
- W-005：接手后首条验证 `node dev/checks/browser-loopback.mjs --ui --ui-screenshots` 退出 0（Chrome 158.0.8127.108 / Node 24.18.0，11.7 秒），新增的配对弹窗 Tab 双向闭环与 Enter 多文件 chooser 路由通过。截图目验 320px 阿语页短拉丁名已与笔分开。新增短/长本机名的定向断言后，第一轮发现夹具没有先全选旧名，修正后又测得超长拉丁文字的实际范围会滚进覆盖式笔区域；改为画笔与编辑框占独立列，不改身份编辑/存储。取图还发现超长名失焦后会留在编辑滚动位置，补复位和首字符可见性断言。当前 UI 复跑 11.6 秒退出 0，320px 短/长拉丁本机名与画笔无交叠、首字符可见；20 张候选取图已固定。`npm run check`（30 JS / 56 JSON / 169 引用，无问题）、`npm run test:check`（84/84）、定向传输与存储（74/74）、脚本语法及 Git 空白检查已通过。同阶段的完整隔离传输/防护/离线回归 177.1 秒退出 0。W-005 `DONE`（本地自检）；见 [IMPLEMENTATION-001](IMPLEMENTATION-001.md) 的候选、命令与截图清单。
- W-006 `IN_PROGRESS`：已先生成 [IMPLEMENTATION-001](IMPLEMENTATION-001.md)，再交未参与实施的 `independent-review`。本会话实际允许并启用 Command Code `deepseek/deepseek-v4.1-flash` 承担国际化/无障碍、PWA/传输边界的只读专项及独立审查；主开发负责编排、候选改动与验证。未正式验收、集成或发布。
- 送审后补验同一指纹：`node dev/checks/browser-loopback.mjs --ice-probe` 退出 0（3.8 秒）。覆盖独立诊断页的四项结果、脱敏和连接释放；真实 STUN 发送已在夹具禁用，不代表真实 NAT 或公网可达性。
- 2026-12-09（Asia/Shanghai）：Command Code 审查一度未回传，启用明确标记的 Codex 只读备用审查，后者因运行限额结束、没有结论。原 `independent-review` 及两项专项随后通过 Command Code 正常回传；主开发依原回执形成 [REVIEW-001](REVIEW-001.md) 和 [FIXES](FIXES.md)，无需再派审查。
- W-006 `DONE`（交付和独立审查，非正式验收）：审查者和主开发分别复算同一 HEAD 与 15 个指纹，均匹配。独立审查未发现阻塞性缺陷。主开发另外用临时布局夹具补测 10 张卡片的滚动和可达性（2 个真实对端、8 个布局克隆，非十连接测试）。当前仍为 `IN_REVIEW`，下一道门槛是负责人正式验收；PWA 同源升级/非原子回退及各未测平台见 [FIXES](FIXES.md)。未进行集成、发布或部署。

## 追加修复与推送授权（2026-12-09，Asia/Shanghai）

- 恢复核对：同一 `D:\project\WispDrop` 的 `master` worktree，HEAD `32b14bacb7df7667a4e61c646912fb1328ae58d0`，上游 `origin/master`；本轮起点 15 个指纹与 [IMPLEMENTATION-001](IMPLEMENTATION-001.md) 全符、无暂存。推送目标是 `Vikrant-Aleph/WispDrop` 的 `master`；仓库分支推送触发已有检查/构建 CI，GHCR/ZIP 发布只由版本标签触发，本轮不推送标签。授权更新见 [TASK](TASK.md)。
- 修复中：Command Code `deepseek/deepseek-v4.1-flash` 独占分工：PWA 兼容与隔离升级/回退；弹窗、对比度与雷达波纹；独立 UI 浏览器夹具；本地化静态门禁与清理。首页大波纹验收：覆盖首屏大部分、在内容后且不拦点击、不增水平溢出、保留减少动态及不改真实发现状态。保留 R-001 的自然整页滚动与 R-002 的既有英文回退，补缺失测试而非扩大产品范围。
- 审查循环：实施代理停止写入后，主代理核对差异及路径级指纹、全跑本地门禁和模式化回归，先生成 [首版实施报告](IMPLEMENTATION-001.md) 的下一编号。再由未参与实施的 Command Code DeepSeek 分角度只读审查同一冻结候选；主代理核实发现，有阻塞则重新分派、重测和复审。没有阻塞、旧风险有证据边界，且本地有干净、可追溯候选后，才核实远端并快进推送；不将本地门禁或推送记为实机/正式发布验收。
- R-008 确认缺陷（PWA 小组本机实测）：等待换代可保护已打开的 `.23` 常规页；但等待时合成配对和分享链接可从网络拿到 `.24` HTML，再从旧控制器得到 `.23` 脚本，旧 Canvas 初始化崩溃。决定对 UI 壳的样式、JS、字典做一致的版本化资源请求并保留既有网络分流/隐私策略；HTML 和本地化加载器转由 `pwa-repair` 独占。处置及可支持回退条件待该方案浏览器验证，当前不得推送。
- UI 首轮 15.3 秒通过（PWA 版本化前候选，不代替最终证据）：十卡布局、德语/繁中与法语回退、320×360 语言弹窗标题/焦点、弹窗 AX 隔离、Space 选择器和 Shift+F10 文本入口均通过。根据截图把默认波纹 55% 帧扩大至基径 90%，保留减动态静态帧；待新版全部冻结再取图。i18n 门禁覆盖 108 个静态绑定，已把 9 项 UI 无障碍单测接入现有基础门禁，中间状态 98/98。
- README 已在 [中文比较表](../../../README.md#L29) 和 [英文比较表](../../../README.en.md#L29) 各加入一条 UI 现代化说明，双语定向 2/2。波纹已补真实滚动回归：固定装饰圆心使用视口坐标并随页滚动，旧实现重复计算滚动偏移可复现错位，修复后隔离 UI 回归 14.8 秒通过；该 31 张截图仍是 PWA 最终冻结前的中间证据。
- 当前 24 路径候选已冻结。自检闭环：静态 0 问题、基础 100/100、定向 76/76、最终 UI 15.2 秒、PWA 485 次回环请求、大文件组合 180.2 秒均通过。19 张基准和 31 张当前截图逐图校验通过；先落 [IMPLEMENTATION-002](IMPLEMENTATION-002.md)，进入独立复审。送审后同指纹补验 `node dev/checks/browser-loopback.mjs --ice-probe` 退出 0（4.0 秒，夹具禁真实 STUN）；未动产品。
- 复审期间补查关于页层叠：本机真实来件可复现 #about 覆盖接收弹窗。当前 `inert` 让自动命中穿过，但截图里操作仍被遮住，本机临时复现图 `wispdrop-t0009-about-probe-9295e27d/about-when-incoming-request.png`。保留作为缺陷证据的当时指纹，不推送。
- 重启后恢复：目标按用户要求重新启动；同一 `master`、HEAD `32b14ba`、24 路径候选及空暂存区未变。原复审作业中断、没有可恢复结果，不算审查通过。R-011 实证后交 `accessibility-repair`（层叠及单测）和 `browser-qa`（真实来件及截图）在原 worktree 按独占路径修复；冻结下一候选后补本地门禁并重新独立复审。
- R-011 修复后 `--ui --ui-screenshots` 15.6 秒、102/102 基础、76/76 定向、完整传输 174.0 秒及独立 ICE 3.5 秒通过；真实 About 来件在顶部、64 KiB 落盘核对、关闭结果后 About 恢复。新证据包逐图校验 19 + 32 张。PWA 正向和有门控回退依旧通过，但主开发实跑出现尾部无门控反例偶发超时，另发现失败清理缺口，登记为 R-012 并交原 PWA 代理仅修夹具；不把该次整条命令记成已通过。
- R-012 夹具已改为独立 origin 和显式生命周期信号，实施者连续三次、主开发另一次均通过，产品路径不变。R-011/R-012 的第三候选已有 24 路径指纹和 [IMPLEMENTATION-003](IMPLEMENTATION-003.md)。复审工作流现按 PWA、UI、证据/授权三轴分派 Command Code DeepSeek，回执另写到本机独有临时目录，避免再次重启丢失。第二候选回收的部分结论见 [REVIEW-002](REVIEW-002.md)，不复用为新候选放行。
- 第三候选三轴独立复审均交回可恢复回执，[REVIEW-003](REVIEW-003.md) 确认 R-008/R-011/R-012。UI 轴独立跑 `--ui` 10 次，其中 3 次读取到旧波纹圆心；主开发判断 R-013 须修和复审后再推送，不把一次通过当作稳定通过。`browser-qa` 负责夹具，`accessibility-repair` 只读核稳定帧风险；仍不改 Git/远端。准备推送的记录仅保留仓库外证据文件名与哈希，不写个人临时目录前缀。
- R-013 只改 UI 夹具，有界等待真实渲染帧、保留 ±2px/内联坐标断言，另加持续错误的负向自检。实施者 11/11（含并发静态），主开发再独跑 UI 9.7 秒通过；产品不变。第四候选见 [IMPLEMENTATION-004](IMPLEMENTATION-004.md)，由原发现者独立复审；未受影响的 PWA、传输与范围证据保留。
- W-006 `DONE`：[REVIEW-004](REVIEW-004.md) 的独立 UI 5/5（含并发门禁），同指纹累计 17/17；R-013 标 `VERIFIED`，无推送前阻塞。PWA 及产品其他结论沿用 [REVIEW-003](REVIEW-003.md) 的同字节范围；未正式验收。
- W-007 本地集成：产品提交 `ca63932e195b3646bc24cd92b874f23a5b118f36` 的父提交为 `32b14bac…`，提交树 24 路径逐条匹配过滤后的审查候选。任务归档记录单独提交，一同以显式 `HEAD:refs/heads/master` 快进推送到已确认上游；远端实际状态应核 `refs/heads/master` 是否包含本地提交，不把操作计划当作回执。不推其他引用或标签，不部署、不发布。

## 发布 1.12.0（2026-12-09，Asia/Shanghai）

- 用户明确授权「推一个新版本，1.12.0」。发布准备：`package.json`/`package-lock.json` 升为 `1.12.0`；应用壳缓存 `v1.11.5-wispdrop.24` → `v1.12.0-wispdrop.1`；`index.html` 的 `data-shell-generation` 与 7 个 `?g=` 地址同步；图标/OPFS/浏览器缓存名断言同步，旧缓存清理列表覆盖 `.21`～`.24`。信令、传输协议、存储、分享目标、清单与许可证未变。
- 验证：`npm run check` 0 问题；`npm run test:check` **102/102**；`node dev/checks/pwa-shell-upgrade.mjs` 以真实 `v1.11.5-wispdrop.23` → 当前 `1.12.0` 同源通过（等待升级、85 项预缓存、私有查询同代、离线、有门控回退）；`node dev/checks/browser-loopback.mjs --sw-log-privacy` 通过（当前世代、隐私链接不落缓存、离线壳）。
- 发布结果与远端引用回读见 [RELEASE-001](RELEASE-001.md)；GHCR 镜像、Release 与托管 CI 的完成状态以仓库工作流记录为准，本地未联网核验的部分不写成通过。
- 发布前独立检查（Command Code DeepSeek）确认版本/缓存/范围/门禁一致，并指出未提交改动与「提前写已发布」的记录风险；记录先改为准备状态，随后发布并在标签之后回写结果。
- 实际发布：提交 `15b59b5`、annotated 标签 `v1.12.0`（对象 `c5ce6c4`）已推送；`refs/heads/master` 与 `refs/tags/v1.12.0` 回读一致。公开页面回读：GitHub Release `v1.12.0` 已创建（指向 `15b59b5`、Latest、3 个资源），GHCR `v1.12.0` 与 `latest` 已发布（linux/amd64、linux/arm64）。托管 Actions 各作业状态未逐项回读，以仓库记录为准。未移动 `v1.11.4`/`v1.11.5`/beta 标签，未部署公网服务。
