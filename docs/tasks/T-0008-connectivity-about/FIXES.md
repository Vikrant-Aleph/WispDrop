# T-0008｜审查问题台账

2026-12-07（Asia/Shanghai）｜主开发 Agent。受本轮用户授权在 [SPEC-001](SPEC-001.md) / [PLAN-001](PLAN-001.md) 内处理 [REVIEW-001](REVIEW-001.md#L59-L75)；不变更信令协议、发现策略、默认 STUN、公开接口或用户数据。开始时已独立复算待修候选：`D:\project\WispDrop` / `master` / HEAD `9540077ad15db0ec79df5ba733545ca68f78edf1`，19 路径，SHA-256 `e7723f7a10cb4c9fc0007377c931cc24241ebd011137491eebff7321d83a67d8`，与 [IMPLEMENTATION-001](IMPLEMENTATION-001.md#L35) 和审查一致。

| ID | 首次发现 | 原级别 / 本轮优先级 | 核实及处理 | 状态 / 复审依据 |
| --- | --- | --- | --- | --- |
| R-001 | [REVIEW-001](REVIEW-001.md#L65-L75) | P3 / P3（不阻断，局部低风险） | 已复现：断线期间报告离线，信令恢复时两个模块重复派发「已连接」；收敛为 UI 单次派发。 | `VERIFIED`（[REVIEW-002](REVIEW-002.md#L65)）；修复前 8/9、当前 9/9、浏览器回环 63.0 s；原 P3 已关闭。 |
| R-002 | [REVIEW-003](REVIEW-003.md#L57-L69) | P2 / P2（审查时阻断 AC-008） | 原 URL/错误对象日志改为固定消息；缓存更新错误由原失败分支处理。 | `VERIFIED`（[REVIEW-004](REVIEW-004.md#L39-L47) 对旧 28 路径候选的独立结论）；缓存键残余另列。 |
| R-003 | [REVIEW-003](REVIEW-003.md#L71-L75) | P3 / P3 | [实施报告](IMPLEMENTATION-003.md#当前候选)绑定当轮 28 路径（含两份 README），不覆盖历史报告。 | `VERIFIED`（[REVIEW-004](REVIEW-004.md#L39-L47)）。 |
| R-004 | [REVIEW-003](REVIEW-003.md#L77-L81) | P3 / P3 | beta 命名规则、分类器与发布标记已泛化，稳定标签行为不变。 | `VERIFIED`（[REVIEW-005](REVIEW-005.md#L45)）；托管 GitHub 行为仍未运行，属 AC-007 验证边界。 |
| R-005 | [REVIEW-003](REVIEW-003.md#L83-L86) | P3 / P3（非阻断） | 原始文件启动参数、显示名和本地键值日志已移除，行为不变。 | `VERIFIED`（[REVIEW-004](REVIEW-004.md#L39-L47) 仅原点名三类）；额外身份日志残余见下行。 |
| R-002 / P3 残余 | [REVIEW-004](REVIEW-004.md#L47) | P3 / P3 | 敏感参数只走网络、不读写运行期缓存；应用壳取网失败仅回退精确无查询串预缓存页；保留重定向防护。 | `VERIFIED`（[REVIEW-005](REVIEW-005.md#L46)）；缓存世代 `.18`。 |
| R-005 / P3 残余 | [REVIEW-004](REVIEW-004.md#L65-L68) | P3 / P3 | 广播原文与 RTC/WS peer ID 日志已泛化，事件与断线行为未变。 | `VERIFIED`（[REVIEW-005](REVIEW-005.md#L47)）。 |
| R-011 | [REVIEW-008](REVIEW-008.md#L70-L79) | P3 / P3 | 006 绑定 `3d8fa16…29fe` 却混入返修后的 83/83、172/175、86.7 s 与两条新增阶段。已恢复为该快照当时的 82/82、171/174、75.3 s 并删去两条新增行，顶部标注快照边界与 007 指针。 | `VERIFIED`（[REVIEW-010](REVIEW-010.md)）；006 仍为 `3d8fa16…29fe` 快照数字。 |
| R-015 | [REVIEW-011](REVIEW-011.md#L73-L83) | **P2** / P2 | 属实并已复现：真实应用中徽标比方框中线高 `−7.50 px`，1280/900/600/390 四种宽度恒定；显示额外徽标时因整行换行达 `−61.00 px`。根因是 `.discovery-wrapper` 的 `margin-top:15px` 在 `align-items:center` 行内参与外边距盒居中，内容盒上移半个外边距。改为外边距归零、由 `.discovery-row` 承担 15px，并禁止该行换行。 | `VERIFIED`（[REVIEW-012](REVIEW-012.md)）；8 组宽度×状态组合 Δ 均为 `0.00 px`，缓存 `.23`。**修复已提交 `bf65936`，但按用户决定不发布新版本**；`v1.11.5` 仍带此缺陷，属已知限制。 |
| R-016 | [REVIEW-011](REVIEW-011.md#L85-L92) | P3 / P3 | 属实。原断言 `badgeTop < panelBottom && badgeBottom > panelTop` 只证明区间相交，7.5px 偏移天然通过，导致 R-015 漏检并进入发布。改为中线容差 `|Δ| ≤ 1` 并输出实际 Δ，另加横向溢出断言，在两种页脚状态各跑一次。 | `VERIFIED`（[REVIEW-012](REVIEW-012.md)）；独立变异实验还原旧 CSS 后 Δ `−7.50 px`、断言失败。 |
| R-012 | [REVIEW-009](REVIEW-009.md#L71-L78) | P3 / P3 | 属实。`e65be5f…3eb9` 是提交前对工作区计算的，未记录状态前缀与字节来源，事后无法重建。作废该指纹，改为引用 `git diff 2265d85 2189860` 的 7 个产品路径。 | `VERIFIED`（[REVIEW-010](REVIEW-010.md)）；独立复算该区间为 10 条路径、其中 7 个产品路径。 |
| R-013 | [REVIEW-009](REVIEW-009.md#L80-L87) | P3 / P3 | 属实。`.nat-type-row` 无任何 HTML/JS/测试消费者（全仓 grep 仅命中 CSS 自身），左移布局改用 `.discovery-row` 后遗留。删除 3 行规则。 | `VERIFIED`（[REVIEW-010](REVIEW-010.md)）；全仓 `nat-type-row` 零命中。 |
| R-014 | [REVIEW-009](REVIEW-009.md#L89-L96) | P3 / P3 | 属实。[IMPLEMENTATION-008](IMPLEMENTATION-008.md#L6) 写「转正式版并发布」与实测（无标签、未推送、无镜像）矛盾；TASK 第 14 行也只说「转为正式版」。改为「元数据已就绪、尚未发布」，并注明发布需另行授权。 | `VERIFIED`（[REVIEW-010](REVIEW-010.md)）；文字与 `git tag` / `git ls-remote` / 无镜像记录一致。 |
| R-007 | [REVIEW-007](REVIEW-007.md#L69-L76) | P3 / P3 | 候选拆分与完整套件计数不准确；TASK 分支与「无未提交差异」自相矛盾。已更正为 27 修改 + 2 未跟踪、171/174、4 项红灯，并修正 TASK 状态。 | `VERIFIED`（[REVIEW-010](REVIEW-010.md)）。 |
| R-008 | [REVIEW-007](REVIEW-007.md#L78-L85) | P3 / P3 | 徽标 `nat-type` 接线与 `translation-loaded` 重放无自动化断言。新增真实 `FooterUI` 用例；删除接线行使其单独失败。 | `VERIFIED`（[REVIEW-010](REVIEW-010.md)）。 |
| R-009 | [REVIEW-007](REVIEW-007.md#L87-L94) | P3 / P3 | 浏览器回环未触发 `navigator.connection` 的 `change`。新增阶段断言 socket 仍 OPEN、无替换 socket、无 `disconnect`、peerId 与卡片保留；回退旧逻辑时该阶段失败。 | `VERIFIED`（[REVIEW-010](REVIEW-010.md)）；REVIEW-010 浏览器实跑通过该阶段。 |
| R-010 | [REVIEW-007](REVIEW-007.md#L96-L103) | P3 / P3 | README 多 STUN 行仍标「仅 beta.2」，与 beta.3 锚点不一致。双语标签改为「beta.2 / beta.3」。 | `VERIFIED`（[REVIEW-010](REVIEW-010.md)）；README 已重写且锚点有效。 |
| R-006 | [REVIEW-005](REVIEW-005.md#L67-L75) | P3 / P3（用户本轮要求复核后修复） | 缺键/占位符损坏时日志含 `data` 值，可含配对码或显示名。改为只记录键名与占位符名；缓存 `.19`。 | `VERIFIED`（[REVIEW-006](REVIEW-006.md)）；当前隐私 17/17、浏览器通过；原 P3 已关闭。 |

## R-001：重连成功提示重复

**修复前。** 审查候选的业务源码不变，仅加回归用例。断线 → 浏览器 `offline` → 无 `online` → 实际套接字打开，`NetworkStatusUI` 先清除离线提示并派发 `connected`，随后 `ServerConnection._onOpen` 又发布常规重连成功提示。两项实测：

- `node --test dev/checks/connectivity-about.test.mjs`：8 过 1 失败，退出 1。观测 `offline, connecting, connected, connected`，仅新增断言失败。原严重度维持 P3：多更新一次相同文案及 Toast 计时器，不是信令、配对或安全失效。
- `node dev/checks/browser-loopback.mjs --network-recovery --guard`：退出 1。真实回环 WS 关闭后注入 `offline` 事件，固定 `navigator.onLine=false`；已恢复连接，但 Chrome 记录 `offline, connected, connected`（浏览器断言只跟踪这两种提示）。

**修复。** [ServerConnection._onOpen](../../../public/scripts/network.js#L107-L111) 仍只在实际打开时发布 `ws-connected`，附带内部的 `showReconnectNotice`，不再直接派发成功 Toast。[NetworkStatusUI](../../../public/scripts/ui.js#L2862-L2886) 在需要替换离线提示或提示普通重连成功时只派发一次。保留正常首次打开静默、初始离线提示替换和 4008 配对限制后的重连提示抑制；其他内部监听者不读取新增字段。没有改 WebSocket 消息格式、服务端、拨号策略、配对校验或语言包。

**交付与回归。** [Service Worker](../../../public/service-worker.js#L3) 缓存世代 `.14` → `.15`，使缓存客户端能更新这两个脚本，策略不变且不强制刷新。[缓存激活测试](../../../dev/checks/icon-assets.test.mjs#L149-L200) 验证 `.13`、`.14` 均作为旧世代清除，保留 `.15`；[OPFS Worker 测试](../../../dev/checks/opfs-download-worker.test.mjs#L203-L212) 核对实际缓存名。[定向测试](../../../dev/checks/connectivity-about.test.mjs#L86-L132) 覆盖首次打开、重试和离线恢复；[4008 测试](../../../dev/checks/connectivity-about.test.mjs#L197-L211) 检查既有限制提示与之后普通重连；[浏览器回归](../../../dev/checks/browser-loopback.mjs#L357-L389) 同时核对提示次数、发现和刷新恢复。

## 修复后自检

Windows / Node `24.18.0` / npm `11.16.0` / Chrome `158.0.8127.108`。使用现有依赖，浏览器、HTTP、WS 和 CDP 限本机隔离环境，没有切换系统代理或连接公网 STUN/TURN。

| 复验命令 | 当前候选结果 |
| --- | --- |
| `npm run check` | 退出 0：28 JS、56 JSON、170 资源引用，0 问题。 |
| `npm run test:check` | 退出 0：37/37，含定向 9/9、4008、缓存激活。 |
| `npm run test:security` | 退出 0：10/10，含服务端配对限制。 |
| `node dev/checks/browser-loopback.mjs --network-recovery --guard --stream --integrity --resume` | 退出 0（65.7 s）：重连仅一次 `connected`，再次发现、缓存页刷新、语言切换、微信/QQ UA 守护、小文件、OPFS/ZIP、完整性、500 MiB 续传均通过。 |
| `node --test 'dev/checks/*.test.mjs'` | 124/127，退出 1。仅 [CLI 三项](../../../dev/checks/cli-instance.test.mjs)重现既有 Windows 行尾问题（`git ls-files --eol -- pairdrop-cli/pairdrop` 为 `i/lf w/crlf`，默认 Bash 报 `set: -\r: invalid option`）。隔离导出这两份未改动的 HEAD blob，显式用 Git Bash 跑同一 CLI 检查，3/3、退出 0；未改 CLI 或放宽断言。 |
| `git diff --check` / `node --check dev/checks/connectivity-about.test.mjs` | 退出 0；Git 仅提示图标测试将来可能转换行尾。 |

## 候选与交接

- 修复后仍是 `D:\project\WispDrop` / `master` / `9540077ad15db0ec79df5ba733545ca68f78edf1` 加未提交差异，19 个非任务目录路径（18 已跟踪修改、1 未跟踪定向测试）。按 [IMPLEMENTATION-001 的算法](IMPLEMENTATION-001.md#L35)复算 SHA-256 `fe90d3ded6a56937db6de0a30823d745b74437e4b4308bbefe033b6744377761`。与原候选 `e772…67d8` 对比，除上文 7 个源码/测试路径与[任务索引](../INDEX.md#L12)外，其余候选文件字节未变；任务目录不参与指纹。未提交记录和测试不会自动跨 worktree 可见。
- 原 [REVIEW-001](REVIEW-001.md) 与 [IMPLEMENTATION-001](IMPLEMENTATION-001.md) 字节未改；二者只绑定原候选，不能视为已复审新候选。现有报告仍说明基础实施；本台账补足局部差异与重新验证。原规格/计划未变，不生成新实施报告。
- 无被驳回或暂缓的审查缺陷。[U-001～U-008](REVIEW-001.md#L77-L87) 仍是验证边界：真实大陆链路/多 ICE、真实代理或半开连接、非 Chrome/移动端、旧安装 PWA 现场升级、CI/Docker/发布产物、繁中文案母语审校及窄屏视觉均未复验，不标已解决。无独立前端构建步骤；原候选未提交到 `master`、未合并、未部署；beta 测试标签按用户授权另行推送。
- 复审范围：对照原 R-001 和当前指纹，复跑定向通知序列及回环 `--network-recovery`；确认 4008 后提示不被普通重连提示覆盖、后续正常断线仍会提示，以及 `.15` 缓存与测试一致。

## 第 2 轮复审结论（2026-12-07）

[REVIEW-002](REVIEW-002.md) 独立复验：修复前定向 8/9（重复 `connected`），当前 9/9；真实 Chrome 回环 `--network-recovery --guard --stream --integrity --resume` 退出 0（63.0 s），通知序列 `offline, connected` 各一次；`npm run check` 0 问题、`test:check` 37/37、`test:security` 10/10；候选指纹 `fe90d3ded6a56937db6de0a30823d745b74437e4b4308bbefe033b6744377761`。R-001 → `VERIFIED`，未发现新增缺陷。任务仍 `IN_PROGRESS`；U-001 实网复验与最终验收未完成。

## 第 3 轮返修交接（2026-12-07）

原 [REVIEW-003](REVIEW-003.md) 只绑定 25 路径 `bcf856…6bfc`，该候选未通过；报告原文保留。修复后 [IMPLEMENTATION-003](IMPLEMENTATION-003.md) 绑定 `D:\project\WispDrop-beta.2` 的 28 路径候选 `5b3912…801e`，记录 R-002/R-005 的旧版失败、代码位置、新版定向与 Chromium 证据；R-002、R-003、R-005 待独立复审。本轮不改变后续 beta 标签策略（R-004），不发布，不关闭实网验证项。

## 第 4 轮复审与 P3 残余返修（2026-12-07）

[REVIEW-004](REVIEW-004.md) 对 28 路径 `5b3912…801e` 作有条件通过：R-002/R-003/R-005 独立复核为 `VERIFIED`，R-004 维持 `DEFERRED`，并列出三项 P3 残余。用户随后要求修复 P3 残余，本轮据此处理 R-004、身份日志和敏感缓存键；产物见 [IMPLEMENTATION-004](IMPLEMENTATION-004.md)，绑定 33 路径候选 `7b7ad1…89fd`。三项均只完成本地自检，状态 `FIXED_PENDING_REVIEW`，等待独立复审；不得据此宣称已通过、已发布或已验收。剩余非阻断观察（数字型 IndexedDB 键与翻译键日志）记录在实施报告，不扩大本轮范围。

## 第 5 轮复审与 R-006 修复（2026-12-08）

[REVIEW-005](REVIEW-005.md) 对 33 路径 `7b7ad18…89fd` 作有条件通过：R-004、R-002 缓存残余、R-005 身份残余独立复验为 `VERIFIED`，R-001/002/003/005 历史项维持 `VERIFIED`，新增可选 R-006（缺键日志含 `data` 值）。主开发复核了报告的候选指纹、门禁数字与 R-006 事实：候选一致；R-006 真实（52 个语言包中 5 个缺键、均未启用；占位符损坏时同样触发）。用户本轮要求复核该报告，[IMPLEMENTATION-005](IMPLEMENTATION-005.md) 记录复核结论与 R-006 修复后的 34 路径候选 `e231ed…a55b`。R-006 状态 `FIXED_PENDING_REVIEW`，需独立复审；报告其余 P3 观察不扩大本轮范围。

## REVIEW-007 处理（2026-12-08）

[REVIEW-007](REVIEW-007.md) 对 beta.3 的 29 路径候选（`3d8fa16…29fe`）作通过，提出 4 项 P3。逐项复核均属实：R-007 用 `git status` 分类与完整套件计数复现；R-008 用变异实验确认原断言可从初始 HTML 通过；R-009 用回退旧 `network.js` 的浏览器运行确认缺口；R-010 直接可见。四项均为本地修复，未改需求口径或公共契约，状态 `FIXED_PENDING_REVIEW`，需独立复审。

## REVIEW-008 处理（2026-12-08）

[REVIEW-008](REVIEW-008.md) 对 beta.3 候选（29 路径、`b37fb93…2a9c`）作通过，仅提 R-011 一项 P3：IMPLEMENTATION-006 绑定旧指纹 `3d8fa16…29fe`，但验证表被写入了返修后的计数与浏览器阶段。核实属实。已按“报告数字必须与其绑定快照一致”恢复 006 的 82/82、171/174、75.3 s，并删除只属于新候选的两行证据；返修后的 83/83、172/175、86.7 s 与两条新增阶段保留在 [IMPLEMENTATION-007](IMPLEMENTATION-007.md)。本次只改任务目录记录，未动产品代码，候选指纹不变。

用户随后指示“改好就发 beta-3”：据此提交当前候选、推送 `beta/v1.11.5-beta.3` 并打 `v1.11.5-beta.3` 标签，由仓库既有标签工作流构建 GHCR 镜像与预发布 Release；不移动 `master`、不移动 beta.1/beta.2 标签、不合并上游。

## REVIEW-009 处理（2026-12-08）

[REVIEW-009](REVIEW-009.md) 对合并后的 `master`（`3db6dca`）作有条件通过：R-007～R-011 全部 `VERIFIED`，另提 3 项 P3（R-012 指纹不可复现、R-013 死 CSS、R-014 发布口径），并指出 R-014 的发布意图需负责人确认。

逐项复核均属实：

- **R-012**：用提交区间重算 7 个产品路径，得到 `1b03d252…`；`e65be5f…` 在多种合理口径（状态前缀、blob vs 工作区、父/子提交、含/不含任务目录）下都无法复现。根因是原值取自提交前的工作区状态且未记录计算口径——这是记录方法问题，不是代码问题。已改为以提交区间为权威范围。
- **R-013**：`Get-ChildItem | Select-String 'nat-type-row'` 全仓只命中 CSS 自身；该规则是「徽标在方框下方」那一版布局的遗留，改为左侧 `.discovery-row` 后失去消费者。已删除。
- **R-014**：确认 `git tag --list 'v1.11.5'` 为空、`master` 领先 `origin/master` 9 个提交、无 GHCR/Release 记录，与「已发布」的措辞矛盾。已改为「正式版元数据已就绪、尚未发布」。

**缓存世代不递增的判断**：R-013 改的是 `styles-main.css`，但删除的是无消费者的规则，渲染结果不变；且 `master` 尚未推送、没有任何客户端装着 `.22` 缓存。因此保持 `.22`，不制造无意义的世代。若后续为其他原因再改 CSS，随那次一起递增。

本轮只改记录与 3 行死 CSS，未改需求口径、公共契约、信令或布局行为，属局部修复；按项目约定记入本台账，不另生成实施报告。

验证：`npm run check` 退出 0（30 JS / 56 JSON / 172 资源引用）；`npm run test:check` 84/84；`npm run test:security` 10/10；`node dev/checks/browser-loopback.mjs --network-recovery --guard --stream --integrity --resume --ice-probe --sw-log-privacy` 退出 0（64.2 s）；`git diff --check` 退出 0。

## REVIEW-011 处理（2026-12-08）

[REVIEW-011](REVIEW-011.md) 对已发布的 `v1.11.5`（`d9cc33b`）判**未通过**：用户实机截图指出 NAT 徽标未与方框横向中轴对齐，审查独立测得 `−7.5 px` 并推翻 [REVIEW-010](REVIEW-010.md) 在垂直对齐项上的通过结论。

两项均属实：

- **R-015（P2）**：我在真实应用页面（非简化夹具）复现，四种视口稳定 `−7.50 px`，与报告一致。初始我用简化 HTML 夹具测量得到 `−36 px`（未加载完整页脚样式），已弃用该夹具、改测真实页面——记录以避免后续误用。修复后 8 组组合全部 `0.00 px`，且顺带修掉 390px + 额外徽标时的整行换行（原 `−61 px`）。
- **R-016（P3）**：断言不足属实，且是本轮漏检的直接原因。已改为中线容差比较；变异实验还原旧 CSS 后断言按要求失败并输出 `delta -7.50 px`。

本轮改 4 个产品路径（2 处 CSS 规则、1 处测试断言升级、缓存世代），属**已发布版本的可见缺陷修复**，因此生成 [IMPLEMENTATION-010](IMPLEMENTATION-010.md) 作为新实施报告，历史 001～009 不覆盖。

**发布状态**：`v1.11.5` 已发布且含该缺陷；本次修复在未发布提交中。是否以新版本（如 `v1.11.6`）发布、以及如何处理已发布的 `v1.11.5` 标签，属新的授权节点，需负责人决定（[D-008](DECISIONS.md#重评条件) 仍要求发布以审查通过为前置）。
