# T-0005 / REVIEW-002：REVIEW-001 修复复审（第 2 轮）

- 任务：T-0005｜审查轮次：第 2 轮｜日期：2026-12-05（Asia/Shanghai）｜审查者：独立审查 Agent（只读，未修改业务源码）。
- 审查对象：`D:\project\WispDrop` / `dev-custom`。HEAD 仍为 `75878c8cbe75171e23c94584cf329bacc56f5f4f`，候选是 HEAD 加本工作区未暂存及未跟踪差异；不是单独的提交。原实施基准 `cb994241f604f199a8244e578c91b9df4b0cb909`。
- 生效依据：[TASK](TASK.md)、[SPEC-001](SPEC-001.md)（`APPROVED`）、[PLAN-001](PLAN-001.md)（`APPROVED`）、[FIXES](FIXES.md)、[PROGRESS](PROGRESS.md)、[IMPLEMENTATION-002](IMPLEMENTATION-002.md)；[REVIEW-001](REVIEW-001.md) 是上一轮历史，不覆盖。[IMPLEMENTATION-001](IMPLEMENTATION-001.md) 只适用于已提交的原候选。
- 授权边界：TASK 记录的负责人批准范围未扩大；本轮未收到新的需求变更、提交、合并或发布授权。未连接真实外部服务，未读取生产凭据，未执行 Docker、托管 CI、真实设备、TLS/公网 STUN/TURN。
- 结论：**有条件通过**。上一轮 R-001–R-003、R-005–R-007 的修复在本轮独立复验；R-004 的上一轮结论经复核为**误报并驳回**。**R-008（P2，慢下载与 60 秒回收）仍 OPEN，未获负责人接受**，因此不是无条件通过，也不构成正式验收、合并或发布授权。

## 1. 候选、工作区与差异范围

| 项目 | 实测 |
| --- | --- |
| 分支 / HEAD | `dev-custom` / `75878c8cbe75171e23c94584cf329bacc56f5f4f` |
| 基准 | `cb994241f604f199a8244e578c91b9df4b0cb909` |
| worktree | 仅 `D:\project\WispDrop` |
| 已跟踪未暂存修改 | 16 个文件，533 insertions / 92 deletions；`git diff --check` 退出 0 |
| 未跟踪实现/测试/证据 | `dev/checks/browser-memory.mjs`、`dev/checks/resume-timeout.test.mjs`、[FIXES](FIXES.md)、[IMPLEMENTATION-002](IMPLEMENTATION-002.md)、[REVIEW-001](REVIEW-001.md)、`docs/tasks/T-0005-resilient-transfers/evidence/TEST-001-browser-memory.json` |
| 暂存区 | 空；未提交、未推送、未合并 |
| 候选内容指纹 | 重算清单 SHA-256 为 `f0ef8d09381aaaf7469c4c68d968cd5941d453acca41f6d624703509b630b13d`，与 IMPLEMENTATION-002 一致 |
| 审查文件中立性 | `REVIEW-001` 当前 SHA-256 `7e9ccba9fa6380c9ed055153545a609129152d41b9a2ee157b5c9886551f1bf4`，与 IMPLEMENTATION-002 记录一致；本轮未改其内容 |

已跟踪修改的文件：

`THIRD-PARTY-NOTICES.md`、`dev/checks/browser-loopback.mjs`、`dev/checks/resume-manager.test.mjs`、`dev/checks/transfer-flow.test.mjs`、`docs/development.md`、`docs/faq.md`、`docs/tasks/INDEX.md`、`docs/tasks/T-0005-resilient-transfers/PROGRESS.md`、`docs/tasks/T-0005-resilient-transfers/TASK.md`、`public/lang/en.json`、`public/lang/zh-CN.json`、`public/scripts/network.js`、`public/scripts/resume-manager.js`、`public/scripts/ui.js`、`public/service-worker.js`、`public/styles/styles-deferred.css`。

说明：

- `IMPLEMENTATION-002` 绑定的是该工作区差异，而非仅 HEAD；只检出 `75878c8`、其他 worktree 或 HEAD 快照不会包含本修复。
- TASK/INDEX/PROGRESS/FIXES/IMPLEMENTATION 属于任务记录，不计入实施候选的 16 文件内容指纹；本报告不改写这些记录的既有状态，也不承担索引维护。
- 原 `REVIEW-001` 保留历史。R-004 的更正写入本报告，不反向改写历史审查。

## 2. 独立验证记录

环境：Windows 11、Node `24.18.0`、npm `11.16.0`、Chrome `158.0.8127.108`。以下均在本地回环或只读范围执行。

| 验证 | 命令 / 方式 | 结果 |
| --- | --- | --- |
| 静态门禁 | `npm run check` | 退出 0；27 JS、56 JSON、174 资源引用，0 问题 |
| 无依赖门禁 | `npm run test:check` | 退出 0；24/24 |
| 信令集成 | `npm run test:security` | 退出 0；10/10 |
| 定向状态机/存储/启动 | `node --test dev/checks/loopback-start.test.mjs dev/checks/receive-ui.test.mjs dev/checks/resume-manager.test.mjs dev/checks/resume-timeout.test.mjs dev/checks/stream-writer.test.mjs dev/checks/transfer-flow.test.mjs` | 退出 0；49/49 |
| R-004 专项 | `node --test --test-name-pattern='authentic prefix\|different prefix\|invalid offset' dev/checks/transfer-flow.test.mjs` | 退出 0；3/3；接收进度为 40%、80%、100% |
| 全量浏览器（含新增复审路径） | `node dev/checks/browser-loopback.mjs --guard --stream --integrity --resume --resume-review` | 退出 0；132.5 s；普通传输、50/51 MiB OPFS、ZIP、验真、500 MiB 续传、60 s 回收、发送页刷新、同指纹变化、实际鼠标取消、取消后新传输和微信/QQ UA 全部通过 |
| 128 MiB 内存采样 | `node dev/checks/browser-loopback.mjs --resume --memory <new-128.json> --memory-size 128` | 退出 0；79.3 s；140 个样本，周期中位 499 ms |
| 500 MiB 内存采样 | `node dev/checks/browser-loopback.mjs --resume --memory <new-500.json>` | 退出 0；99.8 s；191 个样本，周期中位 500 ms |
| 内存比较 | `node dev/checks/browser-memory.mjs --compare <new-128.json> <new-500.json> <comparison.json>` | 退出 0；文件体积 3.906 倍，未观察到与文件总量等量的私有驻留增长 |
| 空白/行尾 | `git diff --check` | 退出 0 |
| 证据哈希 | `TEST-001-browser-memory.json` | SHA-256 `753a06dbd1595e78da6d4bd1105616141357fb111069aaa37b65ad4c6417aa0c`，与 FIXES 一致 |
| 内存输入指纹 | 按 IMPLEMENTATION-002 复算 `c57efe…af4f` | 一致 |
| 业务源码改动 | 本审查未修改 | 只新增本 REVIEW-002；业务文件和既有报告未改 |

浏览器全量运行的实际结果还包括：

- 50 MiB 与 51 MiB OPFS 单文件下载、51 MiB 批次 ZIP、SHA-256 和空文件均通过。
- 500 MiB 续传：接收端刷新、10 MiB 检查点、仅发送尾部、最终完整 SHA-256 一致；60 秒后 OPFS 临时文件回收。
- 发送页刷新后重选原文件：只发 41 MiB 尾部并校验；
- 检查点前 2 MiB 翻转一字节：旧指纹仍命中，但前缀被拒，发送端只重开一次并从 0 发送完整 51 MiB，下载哈希为新内容；
- 检查点后 20 MiB 翻转一字节：只发 41 MiB 尾部，最终下载哈希为新内容；
- 真实鼠标点击「取消接收」：500 MiB 测试在检查点 10,485,760 B 取消，约 10 ms 内移除 IDB/OPFS/锁，未下载、未关闭 RTC 通道；随后 51 MiB 新文件从 0 接收并通过校验。

内存采样的独立结果（私有驻留，进程树求和，不是单页面）：

| 文件 | 发送端基线 → 峰值（Δ） | 接收端基线 → 峰值（Δ） |
| --- | --- | --- |
| 128 MiB | 273,072,128 → 310,214,656 B（+37.1 MB） | 269,807,616 → 378,957,824 B（+109.2 MB） |
| 500 MiB | 272,265,216 → 365,490,176 B（+93.2 MB） | 284,348,416 → 401,739,776 B（+117.4 MB） |

本机独立曲线在量级上复现了实施证据（128/500 MiB；RAW JSON 的采样点为 140/188），没有出现与 500 MiB 文件等量的私有驻留增长。采样间隔约 500 ms、测试是两段续传、进程树不是单页面；不能据此声称瞬时峰值、其他浏览器或 150 MB 单页面目标已验证。

## 3. 复审结论

### R-001 / P1 → `VERIFIED`：AC-005 的 500 MB+ 内存证据

原问题是缺少 500 MB+ 进程内存曲线。本轮：

- `IMPLEMENTATION-002` 提供 128/500 MiB 的原始采样、比较器和固定输入指纹；原始证据哈希与报告一致。
- 本审查独立运行了两次采样及比较，退出 0、无 OS/CDP 缺失样本；曲线同样未显示整文件规模的私有驻留增长。
- 限制已记录：约 500 ms 间隔、两段续传、Windows 进程树、非 150 MB 单页面目标。该限制不等于“无整文件堆积”的核心证据失效。
- **R-001 在本机/本轮 AC-005 范围内关闭。** 这不是通用性能阈值或跨平台保证。

### R-002 / P2 → `VERIFIED`（OPFS/续传路径）：进行中取消

- `network.js` 只在已同意且匹配当前请求时开放取消；取消会先清除状态，再清理当次 writer/断点；退出/断线仍走 preserve 路径。
- `ui.js` 在对应设备卡片显示可聚焦按钮，点击停止冒泡；最终文件提交前移除按钮。
- 浏览器真实鼠标取消 500 MiB、10 ms 清理、同通道、无下载、无输出，随后新文件从 0 接收；测试通过。
- 未在本轮验证的边界：直接保存模式取消后目标文件的浏览器行为，以及无法判定所有权的跨标签竞争。不把这两项写成已通过。

### R-003 / P2 → `VERIFIED`：测试清理竞态

- `browser-loopback.mjs` 的扫描器只忽略已消失条目（目录/文件各一种），其它错误继续上抛；本地确定性断言覆盖两种删除和两种拒绝路径。
- 全量复跑 132.5 s 退出 0，包含 60 秒回收；上一轮观察到的 `NotFoundError` 竞态未再出现。
- 结果是测试修复成立；不代表其它文件系统竞争全部消失。

### R-004 / P2 → `REJECTED`：上一轮审查的进度推断不成立

- 上一轮 R-004 的推导错误：重开提议只在 `resume-ready` 阶段接受；`offset` 只在接受 header 后才加入 `state.received`，已进入 `receiving` 的提议不能再重开。
- 当前专项 3/3 实测接收进度为 40%、80%、100%，没有把被拒偏移重复计入；代码路径与测试一致。
- 保留 `R-004` 的原 ID，但本轮状态是 `REJECTED`，不形成新缺陷或回归。上一轮 REVIEW-001 的该条作为历史错误保留，不冒充当前结论。

### R-005 / P3 → `VERIFIED`：文档边界

- `docs/development.md` 已把 23 JS/56 JSON/166 引用和 `pairdrop-cache-v1.11.3` 标为 T-0004 历史，并指向当前任务记录；`THIRD-PARTY-NOTICES.md` 不再把“未提交”当当前事实。
- 当前静态门禁 27/56/174；SW 缓存为 `.5`；FAQ 和取消说明与实现一致。
- 这是文档修正，不改变运行时代码行为。

### R-006 / P2 → `VERIFIED`：变化文件与发送页刷新

- 浏览器真实回归完成三类 51 MiB 场景：发送页刷新后重选、同指纹检查点前变化、同指纹检查点后变化。
- 前缀变化只从 0 重发一次完整文件；尾部变化只发送剩余尾部；两者均得到新内容 SHA-256。发送页刷新场景只发送未持久化尾部。
- 测试还核对 `lastModified` 保持、无中途下载、最终哈希和检查点清理。
- 因此 R-006 的证据缺口关闭；同指纹变化的最终完整性仍由 SHA-256 门禁保证。

### R-007 / P2 → `VERIFIED`（断点保留范围）

- `resume-timeout.test.mjs` 使用真实哈希/检查点/清理代码和模拟时钟，4/4 通过：接收端重新哈希、接收端前缀对齐、发送端前缀对齐及 120 s 前完成对照。
- 超时现在在等待已对齐的 resume header 时保留有效断点并释放锁；明确取消和验真失败仍删除当次数据。原候选在两条路径销毁断点，2/4；当前 4/4。
- 未证明慢设备接近 2 GB 的首次/重复尝试一定在 120 s 内完成；该限制已如实保留。

## 4. 验收矩阵

| 验收 | 本轮结论 | 证据与限制 |
| --- | --- | --- |
| AC-001 | **满足** | 既有安全集成 10/10；房号/保留键/隔离不回归。 |
| AC-002 | **满足（合成连接）** | 五次输错、撤销范围、成功重置、来源/全局限额通过；未真机重放微信/QQ 或旧 PWA。 |
| AC-003 | **部分满足（真实 UA 未验）** | Chrome UA 覆写遮罩/无 WS/SW/IDB/URL 消费通过；真实微信/QQ 与旧缓存升级未独立验证。 |
| AC-004 | **满足（回环范围）** | 中文 meta/关于简介、`lang=zh-CN`、本地资源、隔离 RTC 配置、WS 回退关闭均有证据；未验证公网 TLS/STUN。 |
| AC-005 | **满足（本机 AC-005 证据）** | 独立 128/500 MiB 采样和比较通过；约 500 ms 间隔、两段续传、进程树统计，非跨平台/150 MB 单页面目标。 |
| AC-006 | **部分满足（SPEC 允许列未验证）** | 真实 50/51 MiB OPFS、51 MiB ZIP、picker 同步调用和取消通过；原生保存框、2 GB/1.5 GB、移动端、慢盘/配额的实机证据仍缺。 |
| AC-007 | **部分满足 / 条件** | 正常下载、记录清除、60 s 回收、刷新/清理失败/重试有测试；**R-008 慢下载在回收点仍未完成的安全边界未证明**。 |
| AC-008 | **满足（已测范围）** | 空文件、跨块边界、正常/翻转单字节、直写失败、旧协议合成对端通过；已安装旧 PWA/Android 实机未验证。 |
| AC-009 | **满足** | 指纹、有限记录、5 MiB 检查点、24 h 精确到期、损坏上下文/前缀/长度处理通过；未改配对库。 |
| AC-010 | **满足（已测范围）** | 接收端 500 MiB 刷新、50% 续传、发送页刷新、前缀/尾部变化和真实取消通过；直接保存不承诺续传（D-005）。 |
| AC-011 | **满足（本环境）** | 四阶段提交/缓存 `.1`→`.5`、静态/49 项/全量浏览器通过；旧 SW 升级的原始一次性 fixture 未独立复跑，Docker/CI/真实环境未验。 |

## 5. 发现项

### R-008 / P2 / OPEN（沿用第 1 轮编号）：60 秒回收对慢下载仍未证明安全

- 位置：[ui.js](../../../public/scripts/ui.js#L940-L950) 的 `ReceivedFilesBatch._scheduleRelease`；[FIXES](FIXES.md#L24)；[IMPLEMENTATION-002](IMPLEMENTATION-002.md#L51)。
- 触发条件：用户在接收结果界面关闭后，浏览器仍在从已创建的 OPFS `blob:` 或临时文件读取并下载较大文件；超过 60 秒仍未完成。
- 实际/推导：界面 detach 后固定 60 s 定时器撤销 object URL 并释放 OPFS 底层文件。代码没有浏览器下载完成信号；实施记录的长下载/暂停探查没有观察到跨越 60 s 回收点的真实未完成下载，因此不能证明慢下载不会被过早撤销。
- 预期：下载动作或其可验证的完成生命周期结束后才释放；至少不能让正在进行的慢下载因 60 s 回收而失败。若浏览器 API 无法提供可靠信号，应由有权人明确接受一种保守留存/磁盘配额取舍。
- 影响：大文件慢网下载可能失败且无法重试；不影响已完成的源文件或校验结果。状态为**未证实故障的 P2 风险**，但属于 AC-007 的证据缺口。
- 证据：上述代码路径；FIXES 明确标 `OPEN`，未获豁免；本轮静态/功能测试不覆盖“下载仍在进行时超过 60 s”。
- 根因线索：以固定时间近似下载完成，未把下载生命周期或更保守的引用保留纳入释放条件。
- 最小修复/决策：加入可控慢下载/暂停测试，验证回收点仍在读文件时的行为；或由负责人明确接受现有 60 s 策略，并同步 AC-007/记录。不得由审查者代替接受。
- 复验：在 Chrome/Edge 受控限速或原生暂停状态下，使下载跨过 60 s 仍保持进行，检查 OPFS/URL 未被撤销、下载可完成；或记录负责人对策略的正式决定。

## 6. 未验证事项与剩余风险

- **R-008（P2 OPEN）**：上述慢下载回收问题；本轮条件。
- **真实设备/平台**：原生保存框、2 GB／1.5 GB、Chrome 移动版、Safari/iOS、Firefox、真实微信/QQ；未执行真实设备或生产网络。AC-003/AC-006 中允许列未验证的项目已如实列出，但不能据此宣称实机通过。
- **旧客户端**：已安装旧 PWA/Android 实机互操作未测；R-006 旧协议只使用合成对端。混合版本兼容不能等同实机。
- **旧 SW / 离线**：旧缓存到 `.5` 的升级、已安装 PWA 外壳和离线行为未在本轮独立复跑；实现记录的一次性静态 fixture 未重新执行。
- **性能/内存**：约 500 ms 采样可能漏瞬时峰值；两段续传、Windows 私有驻留树、非 150 MB 单页面目标；不把 128/500 MiB 曲线外推为其他平台或 2 GB。
- **直接保存取消**：本轮真实取消只覆盖 OPFS/resume；直接保存取消后目标文件的浏览器行为未验证，不应写成已覆盖。
- **运行环境**：Docker 构建/运行、托管 CI、TLS/反向代理、真实 STUN/TURN/公网 ICE 未执行；现有 CI 权限/触发配置未在本轮改动中重审。
- **记录边界**：本报告不更新 FIXES/TASK/INDEX/IMPLEMENTATION 状态；负责人/索引维护者需依审查结论同步。FIXES 中 R-008 仍为 `OPEN`，本报告没有把它伪装成已关闭。

## 7. 结论

**有条件通过（不是正式验收）。**

理由：

1. R-001–R-003、R-005–R-007 的修复均有真实代码、独立测试或原始证据；R-004 经代码阶段和专项测试证伪，作为上一轮错误结论保留。
2. 静态门禁 0、无依赖 24/24、信令 10/10、定向 49/49；全量浏览器 132.5 s 退出 0，覆盖 500 MiB 续传、发送页刷新、同指纹变化、真实取消与 60 s 回收。
3. 没有发现新的 P0/P1 代码缺陷。R-008 仍是 P2 OPEN，AC-007 的慢下载子项未被证明；在未获有权用户接受或补验前，不能宣称无整文件、慢下载或所有真实平台均已通过。
4. R-008 是本轮条件：关闭它（真实受控慢下载跨越 60 s 仍未完成）或由负责人明确接受 60 s 生命周期策略，并把决定同步到验收记录。这个条件不能被审查者的“通过”替代。

**本结论不构成正式验收、合并、发布或部署授权。**

## 8. 下一步建议

请负责人先处理 **R-008**：交给可在本机控制 OPFS/浏览器下载速度的环境补验跨越 60 秒回收点的场景，或由有权用户明确接受 60 秒回收/留存策略并同步 AC-007；若需要改代码或补真实实施记录，再交主开发 Agent 按「审查问题核实、根因修复与验证」处理，随后递增 `REVIEW-003`。其余已复验项不要求重做；复审范围仅限 R-008、其涉及的 `ui.js` 下载生命周期、AC-007 记录和必要的全量浏览器回归。审查者不代为补测、修复或改写历史实施报告。