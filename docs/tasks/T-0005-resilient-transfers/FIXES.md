# T-0005｜审查问题台账

来源：[REVIEW-001](REVIEW-001.md)、[REVIEW-002](REVIEW-002.md)、[REVIEW-003](REVIEW-003.md)、[REVIEW-004](REVIEW-004.md)。本次修补从 [IMPLEMENTATION-003](IMPLEMENTATION-003.md) 的已审查工作区候选 `93b4cd482a1c3918bfa6cf952d8c37a744409c8a423a1f19101eeb6902dec721` 起步（HEAD `75878c8cbe75171e23c94584cf329bacc56f5f4f`）；已逐文件重算一致。有效 [SPEC-001](SPEC-001.md) / [PLAN-001](PLAN-001.md) 与 [D-007](DECISIONS.md#L3) 不变。

下表旧项 R-001–R-008 的 `VERIFIED` 是**转录独立审查 [REVIEW-003 §3](REVIEW-003.md#L62-L73)**，只绑定该已审查候选及各项注明的范围；R-009–R-011 由 [REVIEW-004](REVIEW-004.md) 对归档候选（随后提交为 `da917fc`）复验。归档后按负责人要求提交并本地快进合并到 `master`；本文件中的“未提交”描述仅指相应审查/归档时点。

| ID | 首轮 / 原级 | 实际优先级 | 核实与根因 | 状态 |
| --- | --- | --- | --- | --- |
| R-001 | 001 / P1 | P1，AC-005 证据门禁 | 过去缺进程采样；[REVIEW-003 §2.2](REVIEW-003.md#L51-L60) 重采前序候选 128/500 MiB，限本机进程树观察。 | `VERIFIED`（复审 003） |
| R-002 | 001 / P2 | P2，AC-010 / D-005 | 接通设备卡片本地取消，断开仍保留。[REVIEW-003](REVIEW-003.md#L67) 复验 OPFS/续传取消。 | `VERIFIED`（复审 003） |
| R-003 | 001 / P2 | P2，AC-011 | OPFS 扫描只容忍已删除条目；[REVIEW-003](REVIEW-003.md#L68) 连续两次全量通过。 | `VERIFIED`（复审 003） |
| R-004 | 001 / P2 | 不成立（原报 P2） | 重开提议只在 `resume-ready`，偏移只在接受 header 后计入；[REVIEW-003](REVIEW-003.md#L69) 维持原驳回。 | `REJECTED` |
| R-005 | 001 / P3 | P3 | 旧计数与缓存状态标为历史；[REVIEW-003](REVIEW-003.md#L70) 核对 `.6` 候选。 | `VERIFIED`（复审 003） |
| R-006 | 001 / P2 | P2，AC-010 | [REVIEW-003](REVIEW-003.md#L71) 实测前序候选的发送页刷新和同指纹文件变化。 | `VERIFIED`（复审 003） |
| R-007 | 001 / P2 | P2，断点恢复 | [REVIEW-003](REVIEW-003.md#L72) 复验握手超时保留断点，不包含慢设备首次成功率。 | `VERIFIED`（复审 003） |
| R-008 | 001 / P2 | P2，AC-007 | [REVIEW-003 §2.1](REVIEW-003.md#L44-L49) 实测本机 Chrome 原生取消/慢下载跨 60 秒/读完回收；不外推其他平台。 | `VERIFIED`（复审 003） |
| R-009 | 003 / P2（待验证） | P2，AC-007 兼容与可达性 | 已复现 iframe 路径不能启动时缺独立重试入口，未复现默认 Chrome 故障。新增受用户手势驱动的「通过普通下载」；不改变 Worker 安全校验或自动策略，实际 Chrome 磁盘下载和全量通过。 | `VERIFIED`（复审 004，本机 Chrome） |
| R-010 | 003 / P3 | P3，记录完整性 | 原审查重采结果以 [REVIEW-003 §2.2](REVIEW-003.md#L51-L60) 接管；本轮 [TEST-002](evidence/TEST-002-browser-memory.json) 独立绑定更改后的运行输入及原始曲线，REVIEW-004 已重算输入指纹。 | `VERIFIED`（复审 004） |
| R-011 | 003 / P3 | P3，台账一致性 | 报告与台账的旧状态确实不同步。将独立签发的结论仅按对应候选抄录，当前修补由 REVIEW-004 同步。 | `VERIFIED`（复审 004） |

## 已取得的证据与复审入口

- **R-001（大文件内存）：** [采样器](../../../dev/checks/browser-memory.mjs)用 Windows CIM 进程计数器分别归集新启动、PID/启动计数明确且不重叠的发/收 Chromium 进程树，辅以页面 CDP 堆和传输进度，均在真实 OPFS、同机 ICE 与独立 Chrome profile 下运行。完整 [原始曲线及比较](evidence/TEST-001-browser-memory.json)（SHA-256 `753a06dbd1595e78da6d4bd1105616141357fb111069aaa37b65ad4c6417aa0c`）：128/500 MiB 两个场景共 140/188 点，约 500 ms 一点，无 OS/CDP 采样缺口。500 MiB 发送/接收进程树私有驻留从 250.93/268.19 MiB 到峰值 346.13/391.55 MiB、清理后 214.05/254.32 MiB；源体积增加 3.91 倍，两侧相对基线增加量只分别增加 2.12/1.17 倍，并通过续传和文件校验。测试环境与重算命令见 [本轮实施记录](IMPLEMENTATION-002.md)。这是测试机器和路径的观测依据，不证明瞬时峰值、其他浏览器或 150 MB 单进程目标。
- **R-002（主动取消）：** [设备卡片](../../../public/scripts/ui.js)的新按钮只关联当前已同意的接收请求；[网络](../../../public/scripts/network.js)校验请求对象，复用 `files-transfer-response` 拒绝帧并在队列收敛后销毁当次 writer/断点。退出/断线仍走保留路径；最终不可撤销的提交前关闭按钮。不改变 IDB schema、服务器或消息结构。[断点准备](../../../public/scripts/resume-manager.js)只允许本地点击、已取得锁且匹配元数据时丢弃尚在验证的记录。新增定向取消用例在原代码以缺少操作失败，修复后通过；[真实 Chrome 场景](../../../dev/checks/browser-loopback.mjs#L1053-L1104)以 500 MiB 文件在检查点 10 MiB 实际鼠标点击：收到 `file-transfer-canceled`，在 5 秒断言窗内无 IDB 记录、OPFS 文件、文件锁或输出，RTC 通道未关闭；紧接的 51 MiB 新文件从 0 接收并验哈希。此结论不承诺浏览器拒绝存储访问时能强制清除受阻的文件，也不撤回已经完成的文件。
- **R-003（测试竞态）：** [OPFS 枚举助手](../../../dev/checks/browser-loopback.mjs#L419-L458)只在迭代/取文件的 `NotFoundError` 跳过已消失条目，其他错误照常上报。`--resume-review` 先运行四种确定性路径（目录/文件各一个正常删除与一个拒绝访问），同时要求存活项仍被扫描；全量命令 `node dev/checks/browser-loopback.mjs --guard --stream --integrity --resume --resume-review`（132.3 s）与随后不加 `--resume-review` 的原全量（114.7 s）均退出 0，并实际观察 60 s 后回收。
- **R-004（驳回计数推导）：** [接受 header](../../../public/scripts/network.js)才将 offset 加入 `state.received`；只有在尚未接受 header 的 `resume-ready` 才能进入 restart。曾请求的偏移未被计入，已进入 `receiving` 的提议无法重启。不重置已完成文件的累计。将当前 [定向测试](../../../dev/checks/transfer-flow.test.mjs)放到 `git archive 75878c8` 的应用源码旁执行 `node --test --test-name-pattern='authentic prefix|different prefix|invalid offset' <测试文件>`：原候选与当前候选均 3/3，接收端进度均为 40%、80%、100%，没有额外计入被拒偏移。仅新增断言，无相应生产改动。
- **R-005（文档）：** [开发说明](../../development.md)明确标记 23/56/166 及 `pairdrop-cache-v1.11.3` 是 T-0004 历史快照，当前结果追随任务索引；[第三方说明](../../../THIRD-PARTY-NOTICES.md)去掉易过期的“本分支尚未提交”，保留产物与源码分别核验。当时修复候选的静态门禁为 27/56/174、SW 缓存 `.5`；实际缓存世代以 [service-worker.js](../../../public/service-worker.js) 为准。既不把已提交的原候选称未提交，也不把本轮未提交修复或已验证源码等同已发布产物。
- **R-006（变化文件与发送页刷新）：** [真实回归](../../../dev/checks/browser-loopback.mjs#L928-L1050)使用 Chrome、三个 51 MiB 文件各从 10 MiB 检查点执行发送页刷新并重选。原文件只发 41 MiB；保留同名/大小/mtime/文件头、在检查点前 2 MiB 翻转一字节时原指纹仍命中，但旧前缀被拒、只重开一次且从 0 发完整 51 MiB；在检查点后 20 MiB 翻转一字节仍只发 41 MiB，并验出新内容。下载 SHA-256 分别 `846d85e69e1cdfc808909b2ee9aa1a473c43e5313baf5ee749358f15d3760c1b`、`0066d62a0d39267e3afb003b3bcc3e75a7115bac346a7fd121a2ccf72dbb297f`、`306824dc711f8cc37e442a075d176a5956121f1ea8f9b082e03794b40ceace89`。按 `--resume-review` 复跑。
- **R-007（超时保留）：** [超时测试](../../../dev/checks/resume-timeout.test.mjs)使用真实哈希、检查点/清理代码和模拟时钟/读取/存储。原候选在两条已接管断点的路径（收端本地截止、发端先通知通用流错误）均把有效记录/部分文件销毁，2/4；修复后 4/4，含验证中未接管和 120 s 前完成的对照。现在只在等待已对齐的恢复 header 时，握手超时或对端通用流错误保留有效断点并释放锁；本地续传准备超时可见提示。明确取消和验真失败仍删除该次数据。没有增设可信时间扩展或改变 120 s；未实测慢设备上接近 2 GB 偏移，也不保证这种设备的首次或重复尝试能在限时内完成。
- **R-008（未复现重叠）：** [旧回收方案](REVIEW-001.md#L201-L211)在关闭界面且 app 内引用为空后开始计时；真实完整下载后回收不证明正在读文件时安全。独立临时探查脚本 [wispdrop-r008-review-fixture-75878.mjs](<C:/Users/Vikrant/AppData/Local/Temp/wispdrop-r008-review-fixture-75878.mjs>) 仅在本机（无跨 worktree/机器交付保证），`node "$env:TEMP\wispdrop-r008-review-fixture-75878.mjs"` 用 Chrome 158 在本地 Chromium 临时 profile 对真实 OPFS `blob:` 与 HTTP 锚点下载试用两种 CDP 页面限速，浏览器下载仍迅速完成；`node "$env:TEMP\wispdrop-r008-review-fixture-75878.mjs" --pause 2048` 在 2 GiB 下载约 67% 观察到原生暂停界面，但下载仍在末次进行中事件之后 772 ms 完成，早于 60 秒回收。夹具不等于完整应用/跨平台，不存在结果证明 60 秒足够。因此在前序审查候选维持 `OPEN`，未获得豁免。
- **R-008（D-007 实施与验证）：** [SW 源流](../../../public/scripts/worker/opfs-download.js)在完整读完、放弃自身共享锁后才发完成；[页面](../../../public/scripts/ui.js)在相关共享引用结束后自动删除。Chrome 实测 51 MiB 先原生取消再重试，关闭结果后 61.025 秒 OPFS 仍存在并继续读，87.937 秒数据完整读尽、暂存释放且磁盘哈希匹配。其他浏览器或 Worker 丢失时保守保留，不宣称最终文件已保存。源码、命令、证据和范围见 [IMPLEMENTATION-003](IMPLEMENTATION-003.md)。上述是第 003 轮独立复审前的自检；随后 [REVIEW-003](REVIEW-003.md#L44-L49) 在当时的候选上独立复验通过。

## REVIEW-003 局部修补与证据

- **[R-009](REVIEW-003.md#L93-L103)：** 通过 `node --test --test-name-pattern='failed attachment download' dev/checks/receive-ui.test.mjs` 在 `93b4cd48…` 的原生产界面上复现失败（退出 1，流式失败后无不同入口）。真实缺陷是只有同一路径可重试，不是默认 Chrome 下载坏了。现在在 [已准备的 OPFS 结果](../../../public/index.html#L602-L607) 提供「通过普通下载」；[按钮处理](../../../public/scripts/ui.js#L1196-L1218)仅在可信手势下同步复用原 OPFS `File` 的 Blob URL，先标记保守保留，再取消旧流且忽略其晚到结果。普通下载不自动重发、不声称存盘，也不因关结果或晚到 `drained` 删除源；已完整流式交付时隐藏入口，ZIP / 单独下载选择与主按钮一致。前台自动流式下载、Worker owner/token/method/Range 拒绝、数据状态和锁规则未放宽；缓存 `.6` → `.7`。
  - `node dev/checks/browser-loopback.mjs --download-fallback`（Chrome 158 / Node 24.18，6.9 s，退出 0）：仅用测试夹具抑制隐藏 iframe 导航；自动下载、主按钮重试及合成点击不发 Blob；真实点击才从原文件发起下载并解除旧 Worker 的读取租约。磁盘 52,428,800 B（50 MiB），SHA-256 `f1bf9c725911b8385ea8bd5c873ecca45d723a3c8fd9d36cfc2f22af50a2cd45`，关结果后源文件和对象 URL 仍可读。没有模拟绕过全站下载权限的能力；原生器限制、Firefox/Safari/移动/企业策略仍未实测。HEAD/Range/非 owner 的拒绝边界由现有 Worker 定向测试复验，不为回退而放宽。
  - [接收定向测试](../../../dev/checks/receive-ui.test.mjs)覆盖失败后显式点击、挂起流切换与过期回执、ZIP 产物、打包失败后的当前选项、内存批次隐藏入口和页面关结果后的保留。[授权范围](DECISIONS.md#L3)及验收条款不变，局部兼容修补无新接口、依赖或迁移。
- **[R-010](REVIEW-003.md#L105-L114)：** 对 `93b4cd48…`，以 [REVIEW-003 §2.2](REVIEW-003.md#L51-L60) 接管其独立重采的数据，不回填或修改 [IMPLEMENTATION-003](IMPLEMENTATION-003.md)，也不把旧 [TEST-001](evidence/TEST-001-browser-memory.json) 当成当前曲线。现候选另存 [TEST-002 原始曲线与比较文件](evidence/TEST-002-browser-memory.json)（SHA-256 `f0d07152dc5249764d2674958b14b511a8c94d6025d2b3c8f4b4e77b822fd340`），包含 [153 文件浏览器输入指纹](evidence/TEST-002-browser-memory.json#L12-L17) `af6d9b705d7aed03068cc2702656e42453b598ec8a5e49930da29cab575144b9` 和 [原样复跑命令](evidence/TEST-002-browser-memory.json#L634-L670)。两次 Windows Chrome 回环 `--resume --memory` 和 `--compare` 全部退出 0，分别收集 35 / 125 个样本（501 / 502 ms 中位周期，无 OS 或 CDP 缺样），校验真实下载哈希、尾部字节与 OPFS 清理。500 MiB 发送/接收进程树私有驻留峰值分别比基线增加 48,300,032 B / 147,017,728 B，128 MiB 的对应增量为 47,198,208 B / 163,827,712 B；两次观察未随 3.906 倍文件体积成比例增长。128 MiB 接收端增量大于夹具，不能把这组结果说成各个样本都无内存峰值或通用上限。它只覆盖本机正常流式、两段续传与浏览器进程树，不是普通 Blob 路径、2 GB、移动端或单渲染进程阈值的复验。
- **[R-011](REVIEW-003.md#L116-L125)：** 本台账转录独立报告的结果及范围；[TASK](TASK.md)区分上次通过的候选与当前局部修补；R-009–R-011 已由 [REVIEW-004](REVIEW-004.md) 对归档候选（随后提交为 `da917fc`）独立签发复验结论，不能用历史通过代替。[索引](../INDEX.md)已按负责人归档指示更新为 `DONE`，并在提交/合并后标为本地 `MERGED`、未推送。

### 自检与复验命令

```text
npm run check
npm run test:check
npm run test:security
node --test dev/checks/loopback-start.test.mjs dev/checks/opfs-download-page.test.mjs dev/checks/opfs-download-worker.test.mjs dev/checks/receive-ui.test.mjs dev/checks/resume-manager.test.mjs dev/checks/resume-timeout.test.mjs dev/checks/stream-writer.test.mjs dev/checks/transfer-flow.test.mjs
node dev/checks/browser-loopback.mjs --download-fallback
node dev/checks/browser-loopback.mjs --guard --stream --integrity --resume --resume-review --download-fallback --download-lifecycle
git diff --check
```

静态门禁 29 JS / 56 JSON / 177 资源引用，0 问题；无依赖 24/24，信令集成 10/10，含真实本地启动及回环 HTTP/WS 的定向检查 74/74，均退出 0。定向套件第一次发现预缓存测试硬编码 `.6`，调整为 `.7` 后全套通过；HEAD 及原有四个提交不变。冻结候选的 Chrome 全量命令实际退出 0（214.6 秒，Chrome `158.0.8127.108` / Node `24.18.0`、本机回环及同机 ICE）：50/51 MiB 和 ZIP、完整性、500 MiB 接收端刷新只重发 250 MiB、发送端续传与取消、微信/QQ 拦截和 R-009 均通过；慢读用例关闭结果后 **61.019 秒**仍在源读取，完成后才释放并通过独立哈希。未验证企业策略、Firefox/Safari/移动端、真实下载策略组合、Docker 或分发产物，仓库无独立前端构建门禁。R-009–R-011 无驳回或授权暂缓项，但上述界限仍不等同发布验收。

### REVIEW-004 复验

- [REVIEW-004](REVIEW-004.md) 在归档候选（提交前工作区）`547880b1…` 上重算：静态 29/56/177、0 问题；无依赖 24/24；信令 10/10；定向 74/74；`--download-fallback` 7.1 s；含慢下载、500 MiB 续传和回退的全量 212.9 s，均退出 0。
- R-009 的普通下载回退已在 Chrome 实测 50 MiB（SHA-256 `f1bf9c725911b8385ea8bd5c873ecca45d723a3c8fd9d36cfc2f22af50a2cd45`）：隐藏 iframe 和主按钮均未绕过，只有受信任独立点击才发起对象 URL 下载；关闭结果后源和 URL 保留。
- R-010 的 153 文件浏览器输入指纹重算为 `af6d9b705d7aed03068cc2702656e42453b598ec8a5e49930da29cab575144b9`；`TEST-002` 文件哈希 `f0d07152dc5249764d2674958b14b511a8c94d6025d2b3c8f4b4e77b822fd340`，包含 35/125 个样本且无采样缺口。
- R-011 的旧 R-001–R-008 状态已按 REVIEW-003 转录，R-009–R-011 由 REVIEW-004 单独状态收口；不把本机结果外推到未测平台。

### 归档候选指纹（归档时）

工作区 `D:\project\WispDrop`、分支 `dev-custom`，归档前 HEAD `75878c8cbe75171e23c94584cf329bacc56f5f4f`，当时无暂存；随后提交为 `da917fc` 并从 `dev-custom` 快进合并到 `master`，未推送。比起原审查候选 `93b4cd48…`，本轮修改 `index.html`、接收 UI、中英文提示与 SW 世代、三份测试及开发/FAQ 文档，新增 TEST-002，并同步任务记录。不改 Worker 下载授权、服务器、依赖、根许可、署名或历史审查/实施文件。下表覆盖自 HEAD 起的累计源码、测试、长文档和数据证据（排除索引、台账、动态进度、历史审查与实施报告）；归档时工作区未提交，随后已提交为 `da917fc` 并快进合并到本地 `master`，其他 worktree 或只检出旧 HEAD 的副本不含这些内容。

复算：取 [IMPLEMENTATION-003](IMPLEMENTATION-003.md#L33-L35) 相同范围的累计改动（含未跟踪文件）；按 PowerShell `Sort-Object -Unique`，每行 `git hash-object --path=<路径>` ID、两个空格、路径、LF。清单 SHA-256 **`547880b1a574d355fd702811ee1609e638ec0f4bb72288cab15ea857c2872d16`**。该累积指纹不同于 TEST-002 的浏览器输入专用指纹。

```text
196dd92f161589be638af3fe53a1b6db47cc171c  dev/checks/browser-loopback.mjs
2b77afd0ba2af5eb114e9435919564f2a926ea3d  dev/checks/browser-memory.mjs
bd29567069d8f83f45e227a1d3d005ca8218cfc0  dev/checks/opfs-download-page.test.mjs
8667d31825bdb8a852e8e23463e84af58019eabe  dev/checks/opfs-download-worker.test.mjs
63330bfddd5e07bcb2893749f1b30db6edd1109a  dev/checks/receive-ui.test.mjs
33dfa8429bde2fac3101346f377da101a7443aab  dev/checks/resume-manager.test.mjs
2246b325af723205382497fece5ba9daa098aa9a  dev/checks/resume-timeout.test.mjs
47f66c5871cc25537fe55b357472f7b70575b0fb  dev/checks/stream-writer.test.mjs
733a97a59ac196e7eaaff44deca0990e3f05a03c  dev/checks/transfer-flow.test.mjs
22ca7fcdceaf66bce55766b674d5435d32222994  docs/architecture.md
59a594bf01eec06994cec9b427deb28fd4ead6bf  docs/development.md
63b74a080c85e6e35bc9610d642a8932c963ef39  docs/faq.md
efe3a60d3be2c6f4f503e3ec59c7938bb77e51e3  docs/tasks/T-0005-resilient-transfers/evidence/TEST-001-browser-memory.json
3414d3fd774101ea84d976678e7c55d8c38f7818  docs/tasks/T-0005-resilient-transfers/evidence/TEST-002-browser-memory.json
7cff66d79b3cbf0aaabb472cfa7e6c57f14ee78c  public/index.html
d7b07dc1ff63baf5f75e6c7cd95b1dc5d357e29e  public/lang/en.json
adb4ca1a461fb48f8034da889310c88135c114c3  public/lang/zh-CN.json
cf4c2a524d3d3ea02eff8858017db3c62c9170b5  public/scripts/main.js
6695dd6956fe94161534c5266425103d80af55f2  public/scripts/network.js
a7c1e5184f8f0a150a2b95cebe5fee4498a06487  public/scripts/opfs-download.js
a5487a1c86a16a217550980d5dd522b0d3392b9a  public/scripts/resume-manager.js
e03ca83ef11d6597bee01f402c91144afc449726  public/scripts/stream-writer.js
b918d9814ae58f8b8880631423504c387cc8944d  public/scripts/ui.js
3c33b615cd6cd6a3e8bf3022bf4bb46516e68298  public/scripts/worker/opfs-download.js
1aaa5477cb2fd003121ffa55c866678566117b76  public/service-worker.js
4371773afc97147663631bf1d9f8fdfc007811cf  public/styles/styles-deferred.css
169c1eb0f1bdc98b831a0ba638f5425ee3dea241  THIRD-PARTY-NOTICES.md
```
