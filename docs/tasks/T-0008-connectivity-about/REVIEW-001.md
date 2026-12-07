# T-0008 / REVIEW-001：信令恢复与关于页本地化（第 1 轮）

- 任务：`T-0008-connectivity-about`｜审查轮次：第 1 轮｜日期：2026-12-07（Asia/Shanghai）｜审查者：独立审查 Agent。只读审查：未修改业务源码、未代写实施报告、未改写 TASK/PROGRESS/INDEX；仅新增本报告。
- 审查对象：[IMPLEMENTATION-001.md](IMPLEMENTATION-001.md)、[SPEC-001.md](SPEC-001.md)、[PLAN-001.md](PLAN-001.md)、[TASK.md](TASK.md)、[PROGRESS.md](PROGRESS.md)、[INDEX.md](../INDEX.md) 及真实候选差异。
- 基准 / 候选：`D:\project\WispDrop` / `master` / HEAD `9540077ad15db0ec79df5ba733545ca68f78edf1`（v1.11.4），与 `origin/master` 同步、单一 worktree、无暂存；候选为 19 个非任务目录路径（18 个已跟踪修改 + 1 个未跟踪测试）。本报告位于任务目录，按报告算法被排除，不改变候选指纹。
- 候选指纹复算：19 路径，原始条目 SHA-256 `e7723f7a10cb4c9fc0007377c931cc24241ebd011137491eebff7321d83a67d8`，与 [IMPLEMENTATION-001.md](IMPLEMENTATION-001.md#L35) 一致。
- 结论摘要：**通过（限当前未提交候选、本机静态门禁与 Chromium 回环验证；第 1 轮）。** 未发现 P0/P1/P2 产品缺陷；1 项 P3 可选改进（R-001）。该结论不表示用户报告的问题 1 已在真实大陆网络被证实修复，也不是正式验收、合并、推送或发布授权。

## 1. 记录与候选核对

| 项目 | 实测 |
| --- | --- |
| 有效版本 | [SPEC-001.md](SPEC-001.md) 与 [PLAN-001.md](PLAN-001.md) 均为首版、互相对应，[TASK.md](TASK.md#L5) 指针一致；不存在更高编号未批准草案被当作生效基准。 |
| 实施报告 | [IMPLEMENTATION-001.md](IMPLEMENTATION-001.md) 存在、绑定当前未提交候选且内容为当前代码；逐项核对“实施与影响”“自检证据”，未发现遗漏改动、把计划写成已完成或测试结论对应旧提交的情况；报告自述“不是独立审查/验收/发布记录”，与实际状态一致。 |
| 基准与提交 | HEAD 与报告基准一致，无本轮提交；`git diff --cached` 为空；`git worktree list` 仅 `D:/project/WispDrop 9540077 [master]`；候选全部位于工作区。 |
| 候选范围 | 18 个已跟踪修改：`dev/checks/browser-loopback.mjs`、`dev/checks/icon-assets.test.mjs`、`dev/checks/loopback-start.test.mjs`、`dev/checks/opfs-download-worker.test.mjs`、`docs/development.md`、`docs/host-your-own.md`、`docs/tasks/INDEX.md`、`package.json`、`public/index.html`、`public/lang/{en,zh-CN,zh-HK,zh-TW}.json`、`public/scripts/{network,ui,util}.js`、`public/service-worker.js`、`public/styles/styles-main.css`；1 个未跟踪测试 `dev/checks/connectivity-about.test.mjs`。任务目录内 5 个实施记录与本报告按算法一并不计入候选。 |
| 指纹 | 按报告算法（`git status --porcelain=v1 -z --untracked-files=all --no-renames`，排除任务目录，条目字典序，逐文件原始字节 SHA-256）独立复算为 19 路径、`e772…67d8`，一致。 |
| 索引 / 状态 | [INDEX.md](../INDEX.md#L12) 为 `IN_PROGRESS` / `NOT_MERGED` / `NOT_RELEASED`；[TASK.md](TASK.md#L3-L5) 明确记录了实网待复验和“无独立审查或最终验收”；未发现伪造 `ACCEPTED`、`DONE`、已合并或已发布。 |
| 行号指针 | 报告中的行号指针为大致定位（如 `util.js#L40-L44` 指向已删除探测附近的现存区域、About 区实际为 `index.html#L718-L759`），指向内容可核对，不构成证据矛盾。 |

## 2. 实际验证

环境：Windows；Node `24.18.0`；npm `11.16.0`；本机 Chrome `158.0.8127.108`；现有 `express@4.22.3`、`ws@8.23.0`；未安装依赖、未访问外部服务、未切换真实系统代理。首次在受限沙箱中运行检查器时，其内部 `spawnSync(node --check)` 被子进程策略拒绝（`spawn EPERM`），`npm run check`/`test:check` 因此失败；解除文件沙箱后按文档原样重跑，以下为最终结果，并另用逐文件 `node --check` 交叉核对。

| 命令 / 入口 | 实际结果 |
| --- | --- |
| `git rev-parse HEAD`、`git status --short --branch --untracked-files=all`、`git worktree list`、`git diff --cached --stat` | HEAD `9540077…`，`master...origin/master` 无领先/落后，单一 worktree，无暂存；候选范围与指纹见上。 |
| 候选指纹复算 | **通过**：19 路径，`e7723f7a10cb4c9fc0007377c931cc24241ebd011137491eebff7321d83a67d8`。 |
| `npm run check` | **退出 0**：28 JS、56 JSON、170 资源引用，0 问题。 |
| `npm run test:check` | **退出 0，36/36**：检查器 14、安全单测 10、图标资产 4、信令恢复/关于页定向 8。 |
| `node --check` 逐文件（server/public 全部 28 个 JS） | **28/28 通过，0 语法失败**；与检查器 JS 部分一致。 |
| `node --test dev/checks/*.test.mjs` | **退出 1，126 项：123 过 / 3 失败**；失败仅为未修改的 `cli-instance.test.mjs` 三项，错误为 `./pairdrop: line 2: set: -\r: invalid option`。`git ls-files --eol pairdrop-cli/pairdrop` 显示 `i/lf w/crlf`，即 Git blob 为 LF、工作区检出为 CRLF；把 HEAD 的 LF blob 导出到隔离目录并用 Git Bash 后，CLI **3/3、退出 0**。该 3 项属工作区行尾环境差异，不是本候选回归。 |
| `npm run test:security` | **退出 0，10/10**（本机回环合成客户端）。 |
| 新测试对基准敏感性（隔离目录，仅 HEAD 的 `public` 源码与本测试） | **退出 1，1 过 / 7 失败**：离线误报下的初启/重连、配置重试、前台恢复、旧回调顺序、关于页本地化均按预期失败，4008 基线用例通过；证明测试能捕获原缺陷，而非恒真。 |
| `node dev/checks/browser-loopback.mjs --network-recovery --guard` | **退出 0，8.8 s**：双端发现与传输、微信/QQ 守护、关闭真实 WS 并固定 `navigator.onLine=false` 后自动重连与重新发现、缓存页面刷新后仍连上并以实际信令替换离线提示、英/简中/港繁/台繁切换与法语英文回退均 PASS。 |
| `node dev/checks/browser-loopback.mjs --network-recovery --guard --stream --integrity --resume` | **退出 0，87.9 s**：含 50 MiB/51 MiB OPFS、ZIP、完整性校验、500 MiB 续传与其后清理；全部 PASS，与报告 87.5 s/退出 0 的结论一致。 |
| `git diff --check` | **退出 0**；仅 Git 对 `dev/checks/icon-assets.test.mjs` 提示将来可能转换行尾，无空白错误。 |

## 3. 需求与验收矩阵

| 需求 / 验收标准 | 本轮结论 | 依据 |
| --- | --- | --- |
| REQ-001 / AC-001：区分发现、IP 分房与 ICE，确认多 ICE 配置通路 | **通过（本地机制与配置通路）** | [server/ws-server.js](../../../server/ws-server.js#L505-L539) 按服务端 `peer.ip` 加入 IP 房；[ui.js](../../../public/scripts/ui.js#L94-L123) 先登记 peer，[network.js](../../../public/scripts/network.js#L1093-L1105) 在 DataChannel 打开后才渲染卡片；[loopback-start.test.mjs](../../../dev/checks/loopback-start.test.mjs#L19) 以两条 STUN URL 验证 `ws-config` 原样下发，[network.js](../../../public/scripts/network.js#L1034) 直接把 `rtcConfig` 交给 `RTCPeerConnection`；服务端、锁文件、默认 STUN 与公共协议未改。真实大陆网络根因见 U-001。 |
| REQ-002 / AC-002：误报离线时可恢复、提示以实际信令为准、不因过期回调拨号、不锁死 | **通过（本机/回环）** | [network.js](../../../public/scripts/network.js#L88-L114) 在配置就绪、页面未离开且无进行中连接时拨号；[network.js](../../../public/scripts/network.js#L308-L319) 关闭后由单一定时器（1.1 s）重试并立即发布断线；`pagehide` 取消重试、`pageshow(persisted)`/可见性恢复可重连；旧套接字事件被身份判断隔离；[ui.js](../../../public/scripts/ui.js#L2862-L2887) 在信令打开前不显示浏览器误报离线、打开后以实际连接替换提示；定向 8/8 与浏览器回环 PASS。系统代理切换、半开 WS 见 U-002。 |
| REQ-003 / AC-003：关于页基线、署名、简介随语言变化且事实不变 | **通过** | [index.html](../../../public/index.html#L727-L734) 三处接入既有 `data-i18n-key` + `text` 管道；[en.json](../../../public/lang/en.json#L118-L124)、[zh-CN.json](../../../public/lang/zh-CN.json#L120-L127)、[zh-HK.json](../../../public/lang/zh-HK.json#L112-L120)、[zh-TW.json](../../../public/lang/zh-TW.json#L111-L119) 提供文案，其他语言按既有逻辑回退英语（法语实测）；链接、`PairDrop 1.11.3` 版本事实与 GPL-3.0 上游署名未改。母语措辞见 U-007。 |
| 非目标与兼容边界 | **遵守** | 差异未改服务端、信令路由、配对/IP 房、设备卡片时机、WS 业务回退、默认 RTC 配置或数据/存储契约；仅静态缓存世代 `.13` → `.14`（[service-worker.js](../../../public/service-worker.js#L3)），无强制刷新或数据清理；[package.json](../../../package.json#L11) 仅把新测试纳入 `test:check`，依赖与锁未变。 |
| 实施记录完整性与候选身份 | **通过** | 报告存在且对应当前候选；测试数字、浏览器结果、基准失败数、CLI 环境差异、指纹均被独立复现；无 P0/P1/P2 缺陷。 |

## 4. 代码、架构与安全审查

- **连接生命周期**：拨号入口收敛在 `ServerConnection`，以配置就绪、页面状态和套接字状态三重门控；重试计时器在重连、前台恢复和 `pagehide` 处清理；`ws.on*` 均校验当前套接字，避免过期回调把已恢复的连接改回断线；未新增心跳、超时、对端降级或配对动作重放。职责与依赖方向符合既有分层（UI 只消费 `ws-connected`/`ws-disconnected` 事件）。
- **配置加载**：对传输失败、非 200、无效 JSON/对象统一走 1 s 重试，不把代理临时返回的 HTML 当配置；无效响应体不写日志；单请求复用，无并发叠加。副作用限于本页连接。
- **通知状态**：用“实际信令是否打开”替代 `navigator.onLine` 作为提示依据，初始离线提示在真实打开后被替换；4008 配对限制提示和自动恢复保持原语义；移除已不再使用的 `notifications.online` 消费路径（翻译键保留，无害）。
- **本地化与静态资源**：复用既有翻译管道和缺键回退，静态兜底与 `en.json` 一致并由测试约束；`about-cn-summary` 更名后无残留引用；缓存世代递增与图标/预缓存测试一致，未触碰缓存策略本身。
- **安全与数据边界**：无新增外部端点、依赖、凭据或权限；配置仍同源获取、同源拨号；新日志仅告警文本、不含响应体；翻译通过既有转义管道写入；测试只使用合成事件、回环服务与 `.invalid` 域名，未触达真实网络或生产数据。
- **测试质量**：定向测试在真实业务代码上先跑基准失败（1/7）再验证候选通过，能捕获原缺陷；浏览器测试使用真实 Chromium/Service Worker 验证提示替换与语言切换；既有测试仅按缓存世代、CLI 隔离和新增用例做必要调整，未删除或削弱原断言。`check-project.test.mjs` 初次在受限沙箱下的失败是环境限制（其内部子进程），解除后 14/14 通过。
- **次要问题**：见 R-001（P3，不阻断）。

## 5. 发现清单

| ID | 级别 | 状态 | 标题 |
| --- | --- | --- | --- |
| R-001 | P3 | OPEN（可选，不阻断） | 重连后同一 `connected` 通知可能被派发两次 |

### R-001（P3）：重连后同一 `connected` 通知可能被派发两次

- **位置**：[public/scripts/ui.js](../../../public/scripts/ui.js#L2871-L2876) 的 `ws-connected` 处理，以及 [public/scripts/network.js](../../../public/scripts/network.js#L107-L114) 的 `_onOpen`。
- **触发**：信令断线期间浏览器触发 `offline`，界面显示持久离线提示（`_reportedOffline=true`）；随后信令在无 `online` 事件的情况下恢复并打开。
- **实际结果**：`_onOpen` 先触发 `ws-connected`，`NetworkStatusUI` 因 `_reportedOffline` 为真派发一次 `notifications.connected`；随后 `_onOpen` 又因 `_isReconnect` 为真再派发一次。用最终候选代码在隔离 VM 夹具中复现，通知序列为 `offline, connecting, connected, connected`。
- **预期行为**：只派发一次 `connected`。
- **影响**：`Toast._onNotify` 两次写入相同文案并重设 5 s 计时器，文案相同、同步执行且 `show()` 不重启动画，用户可见效果无差异；影响仅为一次多余事件/DOM 写入，无功能或安全问题。
- **证据**：上述代码路径 + 复现输出；现有定向测试只断言最后一条通知为 `connected`，未覆盖重复。
- **根因线索**：离线提示的清除由 UI 层负责，而“重连成功”提示仍由 `ServerConnection._onOpen` 负责，两处对同一事实各自派发。
- **最小修复建议**：收敛为单一来源，例如 `ws-connected` 携带 `{reconnected: this._isReconnect}`，由 `NetworkStatusUI` 统一决定是否提示（初始连接清除离线提示、重连显示 `connected`），移除 `_onOpen` 中的重复提示；或在 UI 已派发时抑制 `_onOpen` 的提示。
- **复验方法**：在定向测试新增“断线 + `offline` + 无 `online` 恢复”的用例，断言 `connected` 只出现一次；重跑 `npm run test:check` 与 `--network-recovery` 浏览器回环。

## 6. 未验证事项与剩余风险

- **U-001 用户报告的问题 1 实网根因**：本轮未复现“大陆网络、无代理时不显示设备”，也没有受影响实例的脱敏链路记录；已验证的只是发现/分房/建链机制与多 ICE 配置通路。站点或信令不可达、代理改变 IP 房、ICE 候选不足均不能排除。[IMPLEMENTATION-001.md](IMPLEMENTATION-001.md#L37) 已如实自述“未宣称根治问题 1”，[TASK.md](TASK.md#L3) 状态保持待实网复验；这是最终验收的缺口，不是本轮代码缺陷。
- **U-002 真实代理/网络切换与半开连接**：未操作系统级代理开关；未验证“服务端或中间设备已断开但浏览器未收到 close”的半开 WebSocket。当前实现没有客户端心跳超时，若套接字长期停留在 `OPEN`，可能既不重连、也不显示离线（提示以信令为准的设计取舍）。该场景需实网证据，且本轮 SPEC/PLAN 明确未授权新增心跳或超时。
- **U-003 跨浏览器与移动端**：只验证了本机 Chrome 158；Firefox、Safari/iOS、Android、WebView 与无 `navigator.connection` 的环境未跑。
- **U-004 已安装旧 PWA 的真实升级**：只验证了缓存页面刷新与服务 Worker 控制下的新缓存；真实用户站点数据、旧 Service Worker 更新节奏与多轮导航后的静态资源替换未验证。
- **U-005 CI、Docker 与发布产物**：未运行托管 Actions（`engineering-checks` 会执行 `test:check`/`check`，`security-integration` 需装锁定依赖），未构建 Docker/发行产物，未接触真实发布配置。
- **U-006 浏览器端多 ICE 实际收集**：确认了服务端到 `RTCPeerConnection` 的配置原样传递；回环浏览器测试禁用 STUN/TURN，未验证真实多 STUN 地址下的候选收集与失败路径。
- **U-007 繁中语言质量**：港繁/台繁文案与英文语义一致、术语合理，但未由母语者逐句审校；这不是代码正确性阻断项。
- **U-008 关于页视觉与窄屏**：测试断言了文本内容与切换，未做截图级视觉/窄屏排版确认；CSS 仅类名更名，未改布局规则。
- **设计取舍（非缺陷）**：离线期间仍按 1.1 s 间隔持续尝试拨号，未新增指数退避；这是 PLAN 明确保留原间隔以优先恢复的取舍，长期真实离线的电量/流量影响待观察。

## 7. 结论、复审范围与下一步

**结论：通过（限当前未提交候选、本机静态门禁、Node 24 与 Chrome 158 回环验证范围；第 1 轮）。**

理由：19 路径候选与 `e772…67d8` 指纹一致；`npm run check`、`npm run test:check`（36/36）、`npm run test:security`（10/10）、定向测试（候选 8/8，基准 1/7 失败）、完整浏览器组合（87.9 s，全部 PASS）均独立通过；实施报告的证据与真实代码一致；未发现 P0/P1/P2 缺陷；R-001 仅为无用户可见影响的 P3。该结论**不表示**问题 1 已在真实大陆网络修复，也不构成正式验收、合并、推送、发布或部署授权；任务应继续 `IN_PROGRESS`，直至实网复验完成。

**复审范围（后续若有改动）：**

- 仅更新记录/审查状态：核对 TASK、PROGRESS、INDEX 与本报告一致即可，无需重跑产品门禁。
- 若改 `public/scripts/network.js`、`ui.js` 或通知/缓存/语言文件：重跑 `npm run check`、`npm run test:check`、`npm run test:security`、`dev/checks/browser-loopback.mjs --network-recovery --guard --stream --integrity --resume`，并重新计算候选指纹。
- 若修复 R-001：增加“断线 + offline + 无 online 恢复”的重复通知断言，至少重跑定向测试与浏览器 `--network-recovery`。
- 若改动服务端/信令协议/默认 RTC 配置：超出本轮 SPEC 范围，需重新批准并重审 AC-001。

**下一步建议：** 请项目负责人安排有权限的实例维护者，按 [PROGRESS.md](PROGRESS.md#L8) 的实网清单采集一次脱敏的 `/config`、WebSocket 握手/关闭、`peers` 与 ICE/DataChannel 结果，连同本报告交主开发更新 TASK/PROGRESS（R-001 是否接受暂缓也由负责人决定）；实网项确认前不办理最终验收、任务收尾或归档。审查者不代替执行上述验证或记录变更。