# T-0008 / REVIEW-003：beta.2 多 STUN 与 ICE 诊断（第 3 轮）

- 任务：`T-0008-connectivity-about`｜审查轮次：第 3 轮｜日期：2026-12-07（Asia/Shanghai）｜审查者：独立审查 Agent。只读审查：未修改业务源码、实施报告或历史审查；仅新增本报告。
- 审查对象：[TASK.md](TASK.md)、[SPEC-002.md](SPEC-002.md)、[PLAN-002.md](PLAN-002.md)、[IMPLEMENTATION-002.md](IMPLEMENTATION-002.md)、[PROGRESS.md](PROGRESS.md)、[FIXES.md](FIXES.md)、[INDEX.md](../INDEX.md) 与 `D:\project\WispDrop-beta.2` 的实际未提交候选。
- 基准 / 候选：`D:\project\WispDrop-beta.2` / 分支 `beta/v1.11.5-beta.2` / 起点提交 `fc372f31516577409e4ea69e4aa1b875034c5976`（beta.1 标签）。候选为 25 个非任务目录路径（19 已跟踪修改 + 6 未跟踪），独立复算 SHA-256 `bcf856d4b57af30772f9100dd1d102057bb891854bfcfa49e0915e12cbd96bfc`，与 [PROGRESS](PROGRESS.md#L14) / [TASK](TASK.md#L9) 一致；未暂存、未提交、无 beta.2 标签或远程镜像引用。主工作区 `D:\project\WispDrop` 仍为 `9540077`，不是本候选。
- 记录边界：本候选的 [SPEC-002](SPEC-002.md) / [PLAN-002](PLAN-002.md) 在 beta.2 worktree 内登记为 `APPROVED`；主工作区 `docs/tasks` 中的同名文件仍是较早的 `PENDING_APPROVAL` 快照，不能作为本候选记录。跨 worktree 的未提交记录不会自动同步。

## 1. 记录与候选核对

| 项目 | 实测 |
| --- | --- |
| 候选身份 | 起点 `fc372f3`，工作区 30 条状态中 25 个非任务路径；审查前任务目录 5 条（2 修改 + 3 新增）不参与指纹，本报告另加。`git diff --cached` 为空，无提交/标签/推送。 |
| 版本与配置 | `package.json` / `package-lock.json` 为 `1.11.5-beta.2`；[rtc_config.beta.json](../../../rtc_config.beta.json) 仅含 4 个 STUN URL；[Dockerfile](../../../Dockerfile#L19-L26) 设置 `RTC_CONFIG` 与 `WS_FALLBACK=false`；无 TURN、无 WS 中继。 |
| 授权记录 | beta.2 [TASK](TASK.md#L8) 记录用户「加入Google，然后批准」；SPEC/PLAN 为 `APPROVED`。本轮未读取原始会话，只核对记录与代码；主工作区 TASK 仍写 `PENDING_APPROVAL`，属旧快照。 |
| 实施报告 | [IMPLEMENTATION-002](IMPLEMENTATION-002.md) 存在，覆盖本地实施与自检；其「候选与授权」仍写 **23 路径 / `111857…64eb`**（见 R-003），当前候选已增至 25 路径 / `bcf856…6bfc`，两份 README 追加只记录在 TASK/PROGRESS。 |
| 历史问题 | R-001 在 [REVIEW-002](REVIEW-002.md) 已 `VERIFIED`；本轮回归测试仍通过，维持 `VERIFIED`。未发现被提前关闭的历史问题。 |
| 交付状态 | 本地无 beta.2 标签；`origin` 无 `beta/v1.11.5-beta.2` 与 `v1.11.5-beta.2`；未运行托管 CI、未构建/发布镜像。AC-007 只能做静态核对。 |

## 2. 实际验证

环境：Windows；Node 24.18.0；npm 11.16.0；Chrome 158.0.8127.108；beta.2 worktree 内含现有依赖副本；HTTP/WS/CDP 仅回环；测试中的 STUN 地址为 `.invalid` 或被浏览器夹具清空，未访问公网 STUN。

| 命令 / 入口 | 实际结果 |
| --- | --- |
| 候选指纹复算 | **通过**：25 路径，`bcf856d4b57af30772f9100dd1d102057bb891854bfcfa49e0915e12cbd96bfc`。 |
| `npm run check` | **退出 0**：29 JS、56 JSON、170 资源引用，0 问题。 |
| `npm run test:check` | **退出 0，46/46**：含 `ice-beta` 3/3、`ice-probe` 6/6；多 URL 完整下发、无轮换定时器、探针配置拒绝、资源清理均覆盖。 |
| `npm run test:security` | **退出 0，10/10**。 |
| 完整 `node --test dev/checks/*.test.mjs` | **退出 1，138 项：135 过 / 3 失败**；失败仍仅为未改动的 CLI 三项，原因是 Windows 工作区 CRLF 与默认 Bash；把 `pairdrop` 的 LF blob 导出并用 Git Bash 复测后 **3/3、退出 0**。 |
| `node dev/checks/browser-loopback.mjs --network-recovery --guard --stream --integrity --resume --ice-probe` | **退出 0，76.9 s**：普通发现/传输、断线恢复、语言、微信/QQ 守护、50/51 MiB OPFS、ZIP、500 MiB 续传均通过；诊断页在真实回环服务器上显示四个逐端点结果、只发送 `disconnect`、四个临时 PeerConnection 全部关闭。 |
| 日志回归对 beta.1 的敏感性 | 隔离目录把当前 `ice-beta.test.mjs` 跑在 beta.1 的 `network.js` 上：**2 过 / 1 失败**，失败项为“ICE addresses and pairing data…not printed”，确认该用例能捕获旧日志泄漏；beta.2 通过。 |
| `git diff --check` | **退出 0**。 |
| Service Worker URL 日志复现 | 隔离 VM 对 `https://host/?pair_key=123456&base64text=c2VjcmV0LXRleHQ=` 派发 fetch，日志出现完整 URL；见 R-002。 |

## 3. 验收矩阵

| 需求 / 验收标准 | 本轮结论 | 依据 |
| --- | --- | --- |
| REQ-004 / AC-004：四个 STUN 全量配置、无凭据 | **通过** | [rtc_config.beta.json](../../../rtc_config.beta.json) 四项；[ice-beta.test.mjs](../../../dev/checks/ice-beta.test.mjs#L59-L82) 断言完整传递；TURN 凭据不存在。 |
| REQ-005 / AC-005：全量并发、无应用层轮换/定时器 | **通过** | `ice-beta` 测试在 `setTimeout` 抛错环境中运行、首次与重建连接均接收完整四项；应用代码无 STUN 选择/轮换逻辑（日志改动除外）。 |
| REQ-006 / AC-006：免控制台诊断页 | **通过（本机 Chrome）** | [ice-probe.js](../../../public/scripts/ice-probe.js) 与 [ice-probe.test.mjs](../../../dev/checks/ice-probe.test.mjs) 覆盖逐端点计数、拒绝凭据/IP 字面量/非 STUN、超时/取消/重复运行/剪贴板回退；浏览器 `--ice-probe` 通过。 |
| REQ-007 / AC-007：beta.2 标签/镜像可拉取 | **未验证** | 静态配置（Dockerfile、GHCR latest guard、Release prerelease）已改；没有标签、托管 CI、Docker 构建或远端镜像；不能以静态配置代替 AC-007。 |
| REQ-008 / AC-008：日志不含凭据/完整 IP | **未满足（R-002）** | 探针与 `network.js`/`persistent-storage.js` 的目标日志已收敛；但 [service-worker.js](../../../public/service-worker.js#L130-L135) 在缓存未命中/取网失败时打印完整请求 URL，[main.js](../../../public/scripts/main.js#L201-L216) 的 `pair_key`/`base64text`/`room_id` 会进入该 URL。AC-008 明文要求应用日志不含凭据；已复现。 |
| REQ-009 / AC-009：本地门禁、无公网测试 | **通过（本地）** | 门禁 46/46、安全 10/10、完整套件 135/138（3 项旧 CLI 环境差异）、浏览器 76.9 s；测试未访问公网 STUN。 |
| REQ-010 / AC-010：文档与回滚 | **通过** | [host-your-own.md](../../../docs/host-your-own.md#L296-L306) 的 beta 段说明四项、隐私、探针、`RTC_CONFIG=false`、回滚 beta.1；README 双语补充；主工作区未同步。 |
| R-001 回归 | **维持 `VERIFIED`** | `test:check` 含 connectivity-about 9/9；浏览器断线恢复/通知断言通过。 |

## 4. 发现清单

| ID | 级别 | 状态 | 标题 |
| --- | --- | --- | --- |
| R-002 | P2 | OPEN（发布前必须处理） | Service Worker 在缓存未命中/取网失败时打印完整请求 URL，可能泄漏 `pair_key`/`base64text` |
| R-003 | P3 | OPEN（记录） | IMPLEMENTATION-002 的候选范围仍为 23 路径/`111857`，当前为 25 路径/`bcf856` |
| R-004 | P3 | OPEN（可选） | beta 工作流把标签/分支名硬编码为 `v1.11.5-beta.2` / `beta/v1.11.5-beta.2` |
| R-005 | P3 | OPEN（可选） | 其余身份/文件名日志（`launchParams`、显示名等）仍未统一泛化 |

### R-002（P2）：Service Worker 打印完整 URL，AC-008 未满足

- **位置**：[public/service-worker.js](../../../public/service-worker.js#L130-L135)（缓存更新/取网失败日志）、[public/service-worker.js](../../../public/service-worker.js#L214)（缓存未命中 catch）；URL 参数来源见 [main.js](../../../public/scripts/main.js#L201-L216)。
- **触发**：应用已被 Service Worker 控制后，打开带 `?pair_key=…`、`?base64text=…` 或 `?room_id=…` 的导航 URL；`cache.match(request)` 默认不忽略 query，预缓存键又是 `./`/`index.html`（无 query），因此走 catch 并打印 `event.request.url`；`fromNetwork` 失败时同样打印。
- **实际结果**：隔离 VM 复现输出：
  `Could not retrieve request from cache: https://host/?pair_key=123456&base64text=c2VjcmV0LXRleHQ=`
  以及 `Could not fetch https://host/?pair_key=123456&base64text=c2VjcmV0LXRleHQ=.`
- **预期行为**：应用日志只出现路径或通用错误信息；不出现 query、配对码、房间参数或分享文本。
- **影响**：`pair_key` 是一次性配对凭据，`base64text` 可包含用户分享的文本；控制台/支持日志被复制后会泄漏凭据或内容。AC-008 是已批准验收标准，当前未满足。该日志为既有代码，但 beta.2 修改了该文件并新增日志脱敏验收，属于本轮相关风险，不能按历史债务忽略。
- **证据**：上述代码路径 + VM 复现；`ice-beta.test.mjs` 只覆盖 `network.js`，未覆盖 Service Worker URL 日志，因此现有 46/46 不能证明 AC-008 全满足。
- **根因线索**：日志直接拼接 `request.url`/`event.request.url`；缓存匹配未忽略 query；没有集中日志脱敏函数。
- **最小修复建议**：在 Service Worker 只记录 `new URL(request.url).pathname`（或固定文本），不记录 search/hash；如希望命中缓存，可另行评估 `ignoreSearch`，但不要以“能匹配”替代日志脱敏。新增 Service Worker fetch 用例：带 `?pair_key=…&base64text=…` 的缓存未命中/取网失败路径，断言日志和摘要不包含这些值。
- **复验方法**：新增用例通过；在真实 Chrome 中被 SW 控制的页面打开上述 URL，检查 Application/Service Worker 与页面 console 均无 query/secret；重跑 `npm run test:check`、完整浏览器回环。修复后需更新 [IMPLEMENTATION-002](IMPLEMENTATION-002.md) 的 AC-008 结论并重交复审。

### R-003（P3）：实施报告候选范围滞后

- **位置**：[IMPLEMENTATION-002.md](IMPLEMENTATION-002.md#L7) 写 23 路径/`111857…64eb`；当前 25 路径/`bcf856…6bfc`（两份 README 为后补）。
- **影响**：报告绑定范围与当前候选不完整；TASK/PROGRESS 已有补充，但正式实施报告应自行覆盖或明确引用。
- **最小修复**：更新候选段为 25/`bcf856…6bfc`，或加一段“新增 README 差异见 PROGRESS”并纳入报告；不要求重写历史 001。

### R-004（P3）：beta 工作流硬编码标签/分支

- **位置**：[.github/workflows/github-image.yml](../../../.github/workflows/github-image.yml#L59-L60)、[.github/workflows/zip-release.yml](../../../.github/workflows/zip-release.yml#L59)、[.github/workflows/engineering-checks.yml](../../../.github/workflows/engineering-checks.yml#L7)、[.github/workflows/security-integration.yml](../../../.github/workflows/security-integration.yml#L9)。
- **影响**：`v1.11.5-beta.2` 精确匹配可用；后续 beta.3 不会自动获得 pre-release/latest guard/分支门禁。当前不过期，但不建议作为长期发布约定。
- **最小修复**：用 beta 模式（例如 `contains(github.ref_name, '-')` 或明确的 beta tag 前缀）替代精确字符串；分支触发可用 pattern 或在发布计划中显式改。

### R-005（P3）：剩余身份/文件名日志

- **位置**：[ui.js](../../../public/scripts/ui.js#L2942)（`launchParams` 原始对象）、[ui-main.js](../../../public/scripts/ui-main.js#L237)（显示名）、[persistent-storage.js](../../../public/scripts/persistent-storage.js#L69) 等显示名/内部 ID 日志。
- **说明**：这些不是已确认的凭据或完整 IP，AC-008 的字面要求主要针对凭据/IP；但 `launchParams` 可含文件名，显示名为用户身份。探针页没有这些泄漏。作为可选隐私加固，建议改通用文本；不阻断本轮。

## 5. 未验证事项与剩余风险

- **AC-007 标签/CI/镜像**：尚未打 `v1.11.5-beta.2` 标签、未推送 beta 分支、未运行托管 CI、未构建镜像；本机无 Docker。静态改动不能证明 GHCR 可拉取或 Release 为 pre-release。
- **真实跨网络**：证据与 SPEC-002 §7 仍待用户在两张 Wi-Fi 手机上完成；本轮浏览器测试用 `.invalid` 并清空 ICE servers。
- **STUN 边界**：四个公共 STUN 的实际可达性、对称 NAT/CGNAT 仍未知；即使探针出现 `srflx`，也不保证直连；TURN/WS 中继/VPN 决策不在本 SPEC。
- **日志范围**：AC-008 的目标日志（network/persistent）已复验；Service Worker URL 泄漏见 R-002；服务端 `DEBUG_MODE`、反向代理日志和浏览器原生网络面板不在 beta 默认范围。
- **记录边界**：主工作区 `docs/tasks/T-0008` 仍是 beta.2 前的快照（SPEC-002 PENDING、无 beta.2 实施报告）；本轮结论只对 beta.2 worktree 的 25 路径候选有效。合并/交接时必须同步索引与记录。
- **视觉/移动端**：探针页只在 Chrome 桌面回环和无头/有头测试中运行；手机窄屏与 Safari/Firefox 未验证。

## 6. 结论与复审范围

**结论：未通过（本地 beta.2 候选；R-002 未修复，AC-008 未满足，不能据此申请 beta.2 标签或镜像）。** 其余本地实现（多 STUN 全量下发、无轮换、诊断页、门禁、浏览器回归）通过；R-003/R-004/R-005 为非阻断记录/维护项。该结论不是正式验收、合并、发布或部署授权。

**必须处理（R-002）**：

- Service Worker 日志只保留路径/通用信息，不输出 `request.url` 的 query/hash；新增 SW fetch 回归用例；更新 IMPLEMENTATION-002 的 AC-008 证据；重跑 `npm run check`、`npm run test:check`、`npm run test:security`、完整浏览器回环，并重新计算候选指纹。

**复审范围**：

- R-002 修复后：重点复验 SW 缓存未命中/取网失败/更新成功三条日志路径，以及 `pair_key`/`base64text` 不出现在 console；确认 AC-008 可重新判定。
- R-003/R-004/R-005 若一并处理：分别核对报告候选范围、工作流模式、剩余日志；不影响产品行为的记录修正无需重跑浏览器。
- 未处理 P3 时：可在报告/台账记录为后续项，不阻断 R-002 复审，但不得在正式验收时声称 AC-008 完整。

**下一步：** 主开发按 R-002 修复并补真实回归证据，更新 IMPLEMENTATION-002/FIXES，再把当前候选交独立复审；复审通过前不要创建 `v1.11.5-beta.2` 标签、推送 beta 分支或发布镜像。审查者不代做修复、标签、发布或记录同步。