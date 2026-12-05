# T-0005 / REVIEW-003：R-008 下载生命周期复审（第 3 轮）

- 任务：T-0005｜审查轮次：第 3 轮｜日期：2026-12-05（Asia/Shanghai）｜审查者：独立审查 Agent（只读，未修改业务源码）。
- 审查对象：`D:\project\WispDrop` / `dev-custom`。HEAD 仍为 `75878c8cbe75171e23c94584cf329bacc56f5f4f`；候选是 HEAD 加本工作区未暂存及未跟踪差异。原实施基准 `cb994241f604f199a8244e578c91b9df4b0cb909`。
- 生效依据：[TASK](TASK.md)、[SPEC-001](SPEC-001.md)（`APPROVED`）、[PLAN-001](PLAN-001.md)（`APPROVED`）、[DECISIONS D-007](DECISIONS.md#L3)、[FIXES](FIXES.md)、[PROGRESS](PROGRESS.md)、[IMPLEMENTATION-003](IMPLEMENTATION-003.md)。[IMPLEMENTATION-001](IMPLEMENTATION-001.md)、[IMPLEMENTATION-002](IMPLEMENTATION-002.md)、[REVIEW-001](REVIEW-001.md)、[REVIEW-002](REVIEW-002.md) 各自只绑定历史候选，不覆盖本轮。
- 授权边界：TASK 记录负责人批准 D-007（R-008 下载生命周期）及本地回环验证；未收到提交、合并、发布、部署或真实生产环境授权。未触达生产凭据或外部服务。
- 结论：**通过（限本机 Chrome/Node 回环、当前未提交候选范围）**。R-008 的慢下载生命周期已独立复验；没有发现新的 P0/P1。低速/无原生 iframe 的特殊浏览器仍有 P2 待验证项；**本结论不是正式验收、合并或发布授权**。

## 1. 候选与现场

| 项目 | 实测 |
| --- | --- |
| 分支 / HEAD | `dev-custom` / `75878c8cbe75171e23c94584cf329bacc56f5f4f` |
| 基准 | `cb994241f604f199a8244e578c91b9df4b0cb909` |
| 唯一 worktree | `D:\project\WispDrop` |
| 已跟踪未暂存修改 | 21 个文件；`git diff --check` 退出 0 |
| 未跟踪实现/测试/证据 | `dev/checks/browser-memory.mjs`、`opfs-download-page.test.mjs`、`opfs-download-worker.test.mjs`、`resume-timeout.test.mjs`、`public/scripts/opfs-download.js`、`public/scripts/worker/opfs-download.js`、`evidence/TEST-001-browser-memory.json`，以及任务记录/历史审查 |
| 暂存区 / 提交 | 空；无新提交、无推送、无合并 |
| 候选内容指纹 | 重算 `93b4cd482a1c3918bfa6cf952d8c37a744409c8a423a1f19101eeb6902dec721` 与 IMPLEMENTATION-003 一致 |
| 浏览器夹具哈希 | `dev/checks/browser-loopback.mjs` SHA-256 `d5964c781fc37e20d3893bd93c871f78576c4ba02dd1d689c40d65f6acc7e24f`，与实施记录一致 |
| 历史审查 | `REVIEW-001` 哈希 `7e9ccba9…1bf4`、`REVIEW-002` 哈希 `1D3C79FF…24DE5`，本轮未修改 |

候选改动包括：新增 OPFS Service Worker 下载 worker、页面桥接、`opfs-download` 测试、`stream-writer` 的独占写锁→共享读锁交接、`resume-manager` 对无断点完成源的保留、UI 的源流生命周期、缓存 `.5`→`.6` 和文档；未改服务器、npm 依赖、根许可证或原作者版权。

## 2. 独立验证

环境：Windows、Node `24.18.0`、npm `11.16.0`、Chrome `158.0.8127.108`；HTTP/WS/CDP 只用回环，WebRTC 只用同机 ICE。

| 验证 | 命令 / 方式 | 结果 |
| --- | --- | --- |
| 静态 | `npm run check` | 退出 0；29 JS、56 JSON、177 资源引用，0 问题 |
| 无依赖基线 | `npm run test:check` | 退出 0；24/24 |
| 信令集成 | `npm run test:security` | 退出 0；10/10 |
| 定向/真实启动 | `node --test dev/checks/loopback-start.test.mjs dev/checks/opfs-download-page.test.mjs dev/checks/opfs-download-worker.test.mjs dev/checks/receive-ui.test.mjs dev/checks/resume-manager.test.mjs dev/checks/resume-timeout.test.mjs dev/checks/stream-writer.test.mjs dev/checks/transfer-flow.test.mjs` | 退出 0；71/71 |
| 下载生命周期专项 | `node dev/checks/browser-loopback.mjs --download-lifecycle` | 退出 0；95.2 s；原生取消、61 s 后源仍在读、完整读完后释放并匹配 SHA-256 |
| 全量浏览器第 1 次 | `node dev/checks/browser-loopback.mjs --guard --stream --integrity --resume --resume-review` | 退出 0；92.1 s；50/51 MiB、ZIP、验真、500 MiB 续传、源 drain 回收、R-006、R-002 取消和 UA 全部通过 |
| 全量浏览器第 2 次 | 同一命令 | 退出 0；84.8 s；同一组关键断言通过，未复现清理或下载竞态 |
| 当前候选内存 128 MiB | `node dev/checks/browser-loopback.mjs --resume --memory <new-128.json> --memory-size 128` | 退出 0；17.6 s；27 个样本，cycle 中位 501 ms，无 OS/CDP 缺失 |
| 当前候选内存 500 MiB | `node dev/checks/browser-loopback.mjs --resume --memory <new-500.json>` | 退出 0；68.7 s；127 个样本，cycle 中位 502 ms，无 OS/CDP 缺失 |
| 内存比较 | `node dev/checks/browser-memory.mjs --compare <new-128> <new-500> <comparison>` | 退出 0；文件体积 3.906 倍，未观察到与文件总量等量的私有驻留增长 |
| 空白/行尾 | `git diff --check` | 退出 0 |
| 证据哈希 | 旧 `TEST-001-browser-memory.json` | SHA-256 `753a06…7a0a0c`，与 FIXES 一致；该文件是前序候选的内存证据，不是本轮重新采样 |

### 2.1 R-008 的直接结果

- 原生下载先实际取消一次：Worker 已读 851,968 / 53,477,376 B；OPFS 源仍保留；随后从结果窗口以新地址重试。
- 关闭结果窗口后 **61,007 ms**，原生下载仍 `inProgress`，OPFS 源存在，实际读量从 37,814,272 B 增至 37,879,808 B；**没有**按旧的 60 秒边界删除。
- 延至 **86,903 ms** 完成完整读取；OPFS 源随后释放，下载文件 SHA-256 为 `cdcddb53236ca76cfa5720efd1e9d41f649fb7626da7d23f2180a61acbd9c8d7`，与实现记录一致。
- 取消、失败、Worker/控制器替换均保留源并留下重试路径；源流读完才发 `drained`；页面只在源读完后发起回收。前序的“关闭窗口后固定 60 秒删除”已不再适用于 OPFS 原生下载。

### 2.2 当前候选的内存

当前候选不是 IMPLEMENTATION-002 的旧内存证据，故本轮重新采样。进程树私有驻留结果：

| 文件 | 发送端基线 → 峰值（Δ） | 接收端基线 → 峰值（Δ） |
| --- | --- | --- |
| 128 MiB | 287,555,584 → 315,559,936 B（+28.0 MB） | 285,200,384 → 407,334,912 B（+122.1 MB） |
| 500 MiB | 264,937,472 → 318,693,376 B（+53.8 MB） | 289,886,208 → 430,493,696 B（+140.6 MB） |

文件体积增加 3.906 倍，私有驻留增量只增加约 1.92/1.15 倍；500 MiB 未出现与文件等量的私有驻留增长。采样约 500 ms、两次均为两段续传、统计的是浏览器进程树而非单页面；不能外推为其他平台或 2 GB 单页面目标。128 MiB 接收端绝对值接近文件大小，但 500 MiB 对照明显次线性，仍支持“没有整文件等量堆积”。

## 3. 逐项复审

| ID | 第 2 轮状态 | 本轮独立结论 | 证据与范围 |
| --- | --- | --- | --- |
| R-001 | VERIFIED | **VERIFIED（当前候选）** | 当前候选重新采样 128/500 MiB，无全文件等量增长；旧 `IMPLEMENTATION-002` 数据只作历史。 |
| R-002 | VERIFIED | **VERIFIED** | 全量两轮均通过真实取消、即时清理和同通道下一次传输。 |
| R-003 | VERIFIED | **VERIFIED** | 两轮全量未复现清理竞态；确定性枚举断言通过。 |
| R-004 | REJECTED | **REJECTED** | 前轮 R-004 是错误推断；本候选未恢复该缺陷。 |
| R-005 | VERIFIED | **VERIFIED** | 文档历史/当前边界和缓存 `.6` 一致。 |
| R-006 | VERIFIED | **VERIFIED** | 发送页刷新、前缀变化、尾部变化在两次全量中通过；哈希和字节数一致。 |
| R-007 | VERIFIED | **VERIFIED（120 s 保留范围）** | 71 项定向中的超时/前缀测试通过；未验证慢设备 2 GB 首次成功率。 |
| R-008 | OPEN | **VERIFIED（本机 Chrome）** | 见 §2.1；慢读跨 60 s 源仍存在，读完释放，取消后源保留。 |

## 4. 验收矩阵

| 验收 | 结论 | 证据与限制 |
| --- | --- | --- |
| AC-001 | **满足** | 安全集成 10/10；房号/保留键/隔离无回归。 |
| AC-002 | **满足（合成连接）** | 五次输错、撤销范围、成功重置、限额通过；真实微信/QQ/旧 PWA 未重放。 |
| AC-003 | **部分满足** | Chrome UA 遮罩/无 WS/SW/IDB/URL 消费通过；真实内置浏览器和旧缓存升级未验。 |
| AC-004 | **满足（回环范围）** | 中文 meta/关于简介、本地资源、RTC 配置、WS 回退关闭有证据；公网 STUN/TLS 未验。 |
| AC-005 | **满足（当前候选/本机）** | 当前候选重采 128/500 MiB 内存；采样间隔和进程树范围已标注。 |
| AC-006 | **部分满足（SPEC 允许列未验证）** | 真实 50/51 MiB OPFS、51 MiB ZIP、picker 同步调用/取消通过；2 GB/1.5 GB、原生保存框、移动端、慢盘/配额未验。 |
| AC-007 | **满足（本机已验证）** | 慢读跨 60 s、取消/重试、读完释放、哈希通过；其他浏览器/慢下载策略仍见 R-009。 |
| AC-008 | **满足（已测范围）** | 空文件、跨块边界、翻转字节、直写失败、旧协议合成对端通过；旧 PWA/Android 实机未验。 |
| AC-009 | **满足** | 指纹、5 MiB 检查点、24 h、损坏/截断、清理和锁隔离通过；未改配对库。 |
| AC-010 | **满足（已测范围）** | 500 MiB 接收刷新、发送刷新、前缀/尾部变化、真实取消通过；直接保存不续传（D-005）。 |
| AC-011 | **满足（本环境）** | 四阶段提交、SW `.1`→`.6`、静态/71 项/两次全量通过；旧 SW 离线与 Docker/CI/真实环境未复跑。 |

## 5. 发现项

### R-009 / P2 / 待验证：原生 iframe 下载失败时没有 Blob 回退

- 位置：[opfs-download.js](../../../public/scripts/opfs-download.js#L50-L73)、[ui.js](../../../public/scripts/ui.js#L1204-L1224)、[worker/opfs-download.js](../../../public/scripts/worker/opfs-download.js#L233-L239)、[faq.md](../../faq.md#L5)。
- 触发条件：浏览器阻止隐藏 iframe 的原生下载、对附件 URL 先发 `HEAD`/`Range`，或原生请求携带非 owner `clientId`；以及 `ready` 后没有请求但注册到期的情况。
- 实际/推导：`OpfsDownload.start` 只在 5 秒握手阶段超时返回 `unsupported`；`ready` 后没有启动超时；`ui.js` 只在 `result==='unsupported'` 时设置 `unobservedDownload` 并调用 Blob `<a download>`。`result==='failed'` 只通知并清空 attempt，之后按钮仍走原生路径。SW 的 [route](../../../public/scripts/worker/opfs-download.js#L233-L239) 明确对 HEAD 返回 405、对 Range 返回 416、对非 owner clientId 返回 404；这些路径到页面是 `failed/404`，没有 Blob 回退。Chrome 实测使用无 clientId 的 GET，未覆盖这些分支。
- 预期：浏览器阻止原生下载时，文档承诺的“使用下载按钮”应能产生可保存的替代下载，或至少给出明确的浏览器限制提示；不能只重复原生路径。
- 影响：某些浏览器/企业下载策略下，OPFS 大文件可能无法完成下载；源被保留，用户可通过重试或换浏览器恢复，但结果窗口不提供 Blob 回退。未在目标 Chrome 默认设置复现，因此是 **待验证 P2**，不是已确认的默认路径失败。
- 证据：代码路径和 SW 单元测试的 405/416/404 断言；两轮 Chrome 全量均使用正常 GET。
- 根因线索：是否有原生下载由 SW 消息/请求成功决定，但没有将 `failed`/无请求统一降级为无生命周期的 Blob 下载。
- 最小修复：对 `manual` 重试或 `failed` 增加一次显式 Blob 回退（标记 `unobservedDownload` 以保留源），或提供单独的“通过普通下载”按钮；补一个阻止 iframe/HEAD/错误 client 的测试。
- 复验：Chrome/目标浏览器设置拒绝自动下载，或模拟 HEAD/其他 client；确认页面给出可完成 Blob 下载或明确限制，源生命周期符合 D-007。

### R-010 / P3 / 记录缺口：IMPLEMENTATION-003 没有当前候选内存采样

- 位置：[IMPLEMENTATION-003.md](IMPLEMENTATION-003.md#L31)、[FIXES.md](FIXES.md#L18)。
- 触发条件：以实施报告核对当前候选 AC-005 证据时。
- 实际/推导：报告明确“未重采 128/500 MiB，前序数值属于 IMPLEMENTATION-002/REVIEW-002 候选”。当前代码新增了 OPFS 下载 worker、锁交接和 UI 生命周期；旧曲线不能直接作为当前候选的完整证据。本审查已在当前候选重采并比较，结果见 §2.2；但该证据尚未回写实施报告/任务台账。
- 预期：把当前内存命令、原始数据和结果纳入实施报告或明确由本轮审查记录接管；旧数据保留历史标签。
- 影响：记录与实际证据脱节，后续发布核对可能误把旧候选数据当当前数据；不影响本次运行。
- 证据：报告第 31 行；本轮独立采样退出 0，样本 27/127。
- 最小修复：更新 IMPLEMENTATION-003 或增加一份当前候选内存证据引用；不要求重写历史报告。
- 复验：比对报告中的数据与当前候选命令/原始 JSON。

### R-011 / P3 / 台账状态未同步：FIXES 的 R-001–R-007 仍是 `FIXED_PENDING_REVIEW`

- 位置：[FIXES.md](FIXES.md#L7-L13)。
- 触发条件：阅读问题台账核对第 2 轮复审结论时。
- 实际/推导：REVIEW-002 已独立复验 R-001–R-003、R-005–R-007 并将 R-004 驳回；FIXES 的这些行仍为 `FIXED_PENDING_REVIEW`，只有 R-004 为 `REJECTED`。第 3 轮又关闭 R-008。台账没有反映已关闭状态。
- 预期：独立复审后由台账维护者把已复验项标为 `VERIFIED`，R-008 标记关闭并保留来源/轮次；本审查不代改台账。
- 影响：发布核对和接手者可能重复验证已完成项，降低状态可读性；不影响运行。
- 证据：上述行与本报告 §3；TASK/INDEX 仍为 `IN_REVIEW`。
- 最小修复：由主开发/台账维护者同步 FIXES/TASK/INDEX，声明本轮复审结论及其剩余 R-009。
- 复验：查看台账状态与 REVIEW-003 结论一致。

## 6. 未验证事项与剩余风险

- **跨浏览器/平台**：Firefox、Safari/iOS、Android、Edge、真实微信/QQ、原生保存框、2 GB/1.5 GB、慢盘/配额、真实弱网/TLS/公网 STUN+TURN 未执行；这些仍是未验证范围，不能据此宣称通过。
- **R-009**：原生 iframe 被阻止、HEAD/Range、非 owner clientId 的 Blob 回退路径未实测；默认 Chrome 通过。
- **旧客户端/PWA**：已安装旧 PWA/Android 实机互操作未测；旧 SW 升级/离线的一次性 fixture 未在本轮独立复跑。
- **D-007 边界**：浏览器最终落盘不由应用确认；源读完后失败不会保留附加副本；强杀页面/Worker 后源保守留存并按既有 24 h 清理。
- **内存**：约 500 ms 采样、两段续传、进程树统计、非 150 MB 单页面目标；不能外推瞬时峰值或其他平台。
- **直接保存取消**：本轮真实取消只覆盖 OPFS/resume，直接保存取消后的目标文件行为未独立验证。
- **工程**：Docker、托管 CI、发布产物未运行；无前端单独构建/Lint/类型门禁。
- **记录**：IMPLEMENTATION-003 的当前内存证据和 FIXES 状态未同步（R-010/R-011）；本报告不更新 TASK/INDEX，等待维护者同步。

## 7. 结论

**通过（限本机 Chrome/Node 回环、当前未提交候选范围）。**

1. R-008 的旧 60 秒固定回收风险已在当前代码中消除：源读完才 `drained`，跨 60 秒仍在读时源仍在，取消/失败保留源，完整下载哈希一致（§2.1）。
2. R-001–R-007 在本轮回归或重新采样中保持通过；R-004 继续是已驳回的历史误报；R-008 可标为 `VERIFIED`（本机 Chrome）。
3. 静态 0、24/24、10/10、71/71、两次全量 92.1/84.8 s、下载生命周期 95.2 s、当前内存 128/500 MiB 均退出 0；未发现新的 P0/P1。
4. **P2 R-009 仍待验证**：原生 iframe 被阻止或 SW 返回 HEAD/416/404 时只有重试，没有 Blob 回退；默认 Chrome 未复现。此风险不阻断本机候选通过，但不能扩展为“所有浏览器/下载策略已通过”。
5. **P3 R-010/R-011** 是记录和台账同步问题；不影响运行，但需在正式收尾前更新。

**本结论不构成正式验收、代码合并、发布或部署授权。**

## 8. 下一步建议

若只按已批准的本机 Chrome/回环范围收尾，可请负责人补做 R-009 的阻止下载/HEAD/错误 client 场景和必要真实设备体验，确认后将 R-009 置为关闭或接受，并同步 FIXES/TASK/INDEX；若需要通用浏览器发布声明，则先把 R-009 交给主开发 Agent 补充 Blob 回退或明确浏览器限制，随后递增 `REVIEW-004`。其余 R-001–R-008 无需重做；复审范围仅限 R-009、其涉及的 `opfs-download.js`/UI/SW 分支和全量回归。审查者不代为补测、修复或改写历史实施报告。