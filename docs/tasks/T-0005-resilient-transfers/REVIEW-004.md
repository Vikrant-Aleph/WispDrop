# T-0005 / REVIEW-004：R-009–R-011 局部修补复审（第 4 轮）

- 任务：T-0005｜审查轮次：第 4 轮｜日期：2026-12-05（Asia/Shanghai）｜审查者：独立审查 Agent。只读复审业务实现；本报告及任务台账更新除外。
- 复审对象：`D:\project\WispDrop` / `dev-custom` 的同一未提交工作区候选。HEAD 仍为 `75878c8cbe75171e23c94584cf329bacc56f5f4f`，无暂存；当前累计指纹 `547880b1a574d355fd702811ee1609e638ec0f4bb72288cab15ea857c2872d16`，与 [FIXES](FIXES.md#L66) 一致。
- 关联实施记录：[IMPLEMENTATION-003](IMPLEMENTATION-003.md) 仍只绑定 REVIEW-003 的 `93b4cd48…` 候选；本轮是 REVIEW-003 后针对 R-009–R-011 的局部修补，新增证据由 [FIXES](FIXES.md) 和 [TEST-002](evidence/TEST-002-browser-memory.json) 承接，未伪造新的 IMPLEMENTATION 报告。
- 有效依据：[TASK](TASK.md)、`APPROVED` 的 [SPEC-001](SPEC-001.md)、`APPROVED` 的 [PLAN-001](PLAN-001.md)、[D-007](DECISIONS.md#L3)、[REVIEW-003](REVIEW-003.md) 与 [FIXES](FIXES.md)。未修改历史 REVIEW-001/002/003、IMPLEMENTATION-001/002/003 或业务源码。
- 授权边界：TASK 只授权核实/修复 D-007 与 AC-007 范围内缺陷和记录；没有提交、推送、合并、发布、部署或真实生产环境授权。
- 结论：**通过（限本机 Chrome/Node 回环、当前未提交候选范围）；审查循环可以结束，建议负责人按该范围办理最终验收。** 本结论不是正式验收、代码合并或发布授权。

## 1. 候选与差异

| 项目 | 实测 |
| --- | --- |
| 分支 / HEAD | `dev-custom` / `75878c8cbe75171e23c94584cf329bacc56f5f4f` |
| 基准 | `cb994241f604f199a8244e578c91b9df4b0cb909` |
| 唯一 worktree / 暂存 | `D:\project\WispDrop` / 无暂存 |
| 已跟踪未暂存修改 | 22 个文件；`git diff --check` 退出 0 |
| 累计候选指纹 | `547880b1…c2872d16`，按 FIXES 的 27 路径清单重算一致 |
| 相对 REVIEW-003 新增 | `public/index.html` 的普通下载按钮、`ui.js` 的独立回退、中英文文案、SW 缓存 `.7`、三份测试、FAQ/任务记录、`TEST-002` |
| 未跟踪交付文件 | 既有 15 个候选/审查/证据文件加本轮 `REVIEW-004.md`；未提交 |
| 未改动 | 服务器、npm 依赖、根许可证、SW 下载授权与 Worker 同源校验、历史实现/审查原件 |

实施记录 `IMPLEMENTATION-003` 未覆盖本轮增量，但 FIXES 已明确将当前补丁与 `TEST-002` 作为增量证据；这符合“局部修复不机械新增实施报告”的约定，故不把缺少 `IMPLEMENTATION-004` 本身判为缺陷。当前候选的 27 路径累计指纹与 `TEST-002` 的浏览器输入指纹是两个不同用途的指纹，均已核对。

## 2. 独立复验

环境：Windows、Node `24.18.0`、npm `11.16.0`、Chrome `158.0.8127.108`；HTTP/WS/CDP 仅回环，WebRTC 仅同机 ICE。

| 验证 | 命令 | 结果 |
| --- | --- | --- |
| 静态 | `npm run check` | 退出 0；29 JS / 56 JSON / 177 资源引用，0 问题 |
| 无依赖基线 | `npm run test:check` | 退出 0；24/24 |
| 信令集成 | `npm run test:security` | 退出 0；10/10 |
| 定向/启动 | `node --test dev/checks/loopback-start.test.mjs dev/checks/opfs-download-page.test.mjs dev/checks/opfs-download-worker.test.mjs dev/checks/receive-ui.test.mjs dev/checks/resume-manager.test.mjs dev/checks/resume-timeout.test.mjs dev/checks/stream-writer.test.mjs dev/checks/transfer-flow.test.mjs` | 退出 0；74/74 |
| R-009 专项 | `node dev/checks/browser-loopback.mjs --download-fallback` | 退出 0；7.1 s；50 MiB 真实 OPFS 源经信任点击普通下载，SHA-256 `f1bf9c725911b8385ea8bd5c873ecca45d723a3c8fd9d36cfc2f22af50a2cd45`；关窗后源和对象 URL 仍可读 |
| 全量回归 | `node dev/checks/browser-loopback.mjs --guard --stream --integrity --resume --resume-review --download-lifecycle --download-fallback` | 退出 0；212.9 s；50/51 MiB、ZIP、验真、500 MiB 续传、取消、慢下载跨 61 s、原生 Blob 回退、微信/QQ 全部通过 |
| 候选指纹 | FIXES 27 路径清单重算 | `547880b1…c2872d16`，一致 |
| TEST-002 输入 | 按证据说明的 153 路径 NUL/排序/双空格算法重算 | `af6d9b705d7aed03068cc2702656e42453b598ec8a5e49930da29cab575144b9`，一致 |
| TEST-002 原始文件 | SHA-256 与结构检查 | 文件哈希 `f0d07152dc5249764d2674958b14b511a8c94d6025d2b3c8f4b4e77b822fd340`；153 个 manifest 项；128/500 MiB 两条 run、35/125 个样本，OS/CDP 无缺样 |
| 空白/行尾 | `git diff --check` | 退出 0 |

### 2.1 R-009 直接结果

代码路径：[index.html](../../../public/index.html#L606) 新增 `#plain-download-btn`；[ui.js](../../../public/scripts/ui.js#L1196-L1217) 只在 `storageMode === 'opfs'` 时显示，并用 `event.isTrusted` 约束独立点击；点击时先把 `batch.unobservedDownload` 置真，取消当前 Worker 尝试，再用已存在的 OPFS `File` 发起对象 URL 普通下载。关闭、排空和隐藏分别见 [ui.js](../../../public/scripts/ui.js#L1240-L1250) 与 [ui.js](../../../public/scripts/ui.js#L1288-L1307)。

专项结果：

- 测试夹具抑制隐藏 iframe 导航后，自动路径和主按钮都没有产生 Blob 下载；真实鼠标点击普通下载按钮后才产生一次对象 URL 下载。
- 下载为 52,428,800 B（50 MiB），SHA-256 `f1bf9c…fa2cd45`；关闭结果窗口后 OPFS 源文件和原对象 URL 仍可读，`Range` 返回 206。
- 旧 Worker 的读取租约从 2 降到 1（页面自身保留共享租约），没有误发“已交付”通知；合成点击不触发普通下载。
- UI 定向测试覆盖：失败后出现按钮、合成点击无效、旧 Worker 尝试可被真实点击取代、ZIP 使用已准备归档、内存结果不显示该按钮、关闭后陈旧 handler 失效。

默认 Chrome 没有复现 R-009 的自动下载故障；本结论只验证“缺失独立回退”在目标 Chrome 已修复，不证明企业策略、Firefox/Safari/移动端或所有下载拦截场景。

### 2.2 R-010 直接结果

- `TEST-002` 的输入清单以当前候选为准；本复审自行重算 153 个路径的输入指纹为 `af6d9b…144b9`，与证据一致。
- 原始文件哈希 `f0d071…2fd340` 与 FIXES 一致；128/500 MiB 两条 run、35/125 个样本，缺失数组为空。
- 500 MiB 发送/接收私有驻留峰值相对基线增加 `48,300,032 / 147,017,728 B`；128 MiB 为 `47,198,208 / 163,827,712 B`。128 MiB 接收端增量大于夹具本身，不能把该组数据宣称为“每个样本均无峰值”；500 MiB 与源体积不同步增长，支持本机观察而非通用上限。
- 本轮没有重新运行一条新的内存采样；因为 R-010 是记录绑定修复，审查重点是输入指纹、原始曲线和当前候选是否一致，而不是重造 `TEST-002`。

### 2.3 R-011 直接结果

- FIXES 已把 REVIEW-003 已签发的 R-001–R-008 逐项标为 `VERIFIED（复审 003）`，R-004 保持 `REJECTED`；当前补丁 R-009–R-011 单独留在待复审状态，避免把旧候选结论冒充当前增量。
- TASK 当前候选指纹、HEAD、基准、未提交状态和 R-009–R-011 待复审状态均与真实工作区一致。
- 本轮在 FIXES 记录复审依据并同步状态；INDEX 的最终收尾由维护者按协作约定处理，审查者不擅自改共享总索引。

## 3. 历史问题复核

| ID | 本轮结论 | 依据 |
| --- | --- | --- |
| R-001 | **VERIFIED**（限本机/进程树观察） | 当前候选 128/500 MiB 证据见 §2.2；不证明通用阈值。 |
| R-002 | **VERIFIED** | 全量取消、IDB/OPFS/锁清理和同通道重传通过。 |
| R-003 | **VERIFIED** | 两次全量未复现清理竞态；专项夹具通过。 |
| R-004 | **REJECTED** | 维持前轮误报结论；未恢复错误删除/计数路径。 |
| R-005 | **VERIFIED**（当前 `.7`） | 静态检查、缓存、文档旧/新边界一致。 |
| R-006 | **VERIFIED** | 全量发送页刷新、同指纹前缀/尾部变化通过。 |
| R-007 | **VERIFIED**（120 s 边界） | 74 项定向中的超时保留通过；慢设备首次成功未验证。 |
| R-008 | **VERIFIED**（本机 Chrome） | 慢下载跨 61 s、读完释放、取消/重试和哈希通过。 |
| R-009 | **VERIFIED**（本机 Chrome/已测回退） | §2.1；普通下载专项和全量通过。 |
| R-010 | **VERIFIED**（证据记录） | §2.2；输入指纹与原始曲线一致。 |
| R-011 | **VERIFIED**（本轮同步） | §2.3；状态和候选一致。 |

## 4. 结论与剩余风险

**通过（限本机 Chrome/Node 回环、当前未提交候选范围）。** R-009 的“自动/主按钮无法启动时缺少独立重试入口”已有用户手势驱动的普通下载回退，且不绕过 Worker 同源校验；R-010 的当前输入与原始曲线已绑定；R-011 的旧状态已转录、当前状态已列明。没有发现新的 P0/P1，也未新增稳定问题 ID。审查循环可以结束。

不宣称的部分：

- **平台/策略**：企业下载策略、真实 Firefox/Safari/iOS/Android、原生保存框、真实微信/QQ、旧 PWA 升级、2 GB/1.5 GB 文件、慢盘/配额、真实弱网/TLS/公网 STUN+TURN 未执行。
- **R-009 回退范围**：普通下载只在 OPFS 结果上提供，且依赖浏览器允许对象 URL 下载；若干预策略同时拦截流式和普通下载，仍只能提示检查站点权限。混合旧 HTML 缓存没有普通下载按钮的情况未实测，代码以保护性 `if (!button) return` 处理。
- **R-010 内存**：500 ms 采样、两段续传、浏览器进程树，非单渲染进程阈值；128 MiB 接收端增量大于夹具，不能外推全部样本或 2 GB。
- **其他**：直接保存路径不保留断点且未重跑取消后的磁盘目标；Docker/托管 CI/发布产物未验证；未改服务器或依赖。

**下一步建议**：负责人按当前候选和本报告办理最终验收记录；若验收声明要覆盖真实移动端、2 GB/1.5 GB、企业下载策略或其他浏览器，应先补齐这些场景，而不是把本机 Chrome 结果扩大为通用发布证据。审查者不代为补测、修复、合并或发布。