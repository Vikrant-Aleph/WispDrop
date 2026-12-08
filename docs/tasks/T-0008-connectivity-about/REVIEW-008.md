# T-0008 / REVIEW-008：beta.3 第 2 轮复审（REVIEW-007 四项 P3 返修）

- 任务：`T-0008-connectivity-about`｜审查轮次：第 8 轮（beta.3 第 2 轮）｜日期：2026-12-08（Asia/Shanghai）｜审查者：独立审查 Agent。只读审查：未修改产品代码、未改写实施报告或个人记录；仅新增本报告；变异/红灯实验都在临时目录完成并已清理。
- 审查对象：[IMPLEMENTATION-007.md](IMPLEMENTATION-007.md)；四项来源 [REVIEW-007.md](REVIEW-007.md)；依据 [SPEC-004.md](SPEC-004.md)（APPROVED）、[PLAN-004.md](PLAN-004.md)（APPROVED）、[DECISIONS.md](DECISIONS.md)、[FIXES.md](FIXES.md)、[TASK.md](TASK.md)、[PROGRESS.md](PROGRESS.md)。
- 基准 / 候选：`D:\project\WispDrop-beta.2` / 分支 `beta/v1.11.5-beta.3`，基准提交 `6ff10bbe9ec75f9192645f594c5f4e4c120fc1da`。候选为**未暂存、未提交**改动：29 个非任务目录路径（27 已跟踪修改 + 2 未跟踪：`public/scripts/nat-type.js`、`dev/checks/nat-type.test.mjs`）；独立复算 SHA-256 `b37fb93cfe5faaaa8c8021c468356969db19a062d5d7b7dd2ad7a875e99d2a9c`，与 IMPLEMENTATION-007 一致。任务目录 17 条不计入指纹。
- 记录边界：主工作区 `D:\project\WispDrop` 仍在 `master` `9540077`，没有 SPEC-003/004、PLAN-003/004、DECISIONS、IMPLEMENTATION-006/007、REVIEW-007/008；本轮生效指针只存在于 beta.2 worktree。
- 结论摘要：**通过（限本地 beta.3 候选、静态门禁与 Chrome 回环范围）。** R-007～R-010 四项均真实修复并独立复验，未发现新的 P0/P1/P2；仅 1 项 P3（R-011，实施报告 006 的历史快照与其后数字混写）。本结论不是最终验收、合并、推送或发布授权。

## 1. 记录与候选核实

| 项目 | 实测 |
| --- | --- |
| 生效版本 | SPEC-004 / PLAN-004 `APPROVED`；SPEC-003 / PLAN-003 已标为被取代的历史草案，未被当作依据。 |
| 实施报告链 | IMPLEMENTATION-006 是 REVIEW-007 的审查对象（29 路径 `3d8fa16…29fe`）；IMPLEMENTATION-007 是当前候选（29 路径 `b37fb93…2a9c`）。两份并存、未互相覆盖，符合「保留历史编号」的约定。 |
| 候选身份 | 基准 `6ff10bb`；工作区 46 条状态 = 29 非任务路径 + 17 任务目录路径。`package.json`/`package-lock.json` 为 `1.11.5-beta.3`。 |
| 授权 | [TASK](TASK.md#L12) 只授权本地实施、验证与送审；**未授权**推送分支、打标签、发镜像或部署。本轮未执行任何发布动作。 |
| 未改范围 | `server/` 无差异；信令协议、房间/配对语义、发现策略、STUN 列表（仍四地址、无 TURN）、存储契约、镜像环境变量均未变；缓存世代保持 `.20`。 |
| 任务记录 | TASK 第 5 行仍把该 worktree 描述为 `beta/v1.11.5-beta.2`（历史段落，非当前实施指针）；第 11 行已正确写明 `beta/v1.11.5-beta.3`、未暂存未提交与 IMPLEMENTATION-007 绑定。 |

## 2. 逐项复验 R-007～R-010

| ID | 结论 | 独立证据 |
| --- | --- | --- |
| R-007 记录计数 | **`VERIFIED`** | `git status` 实测 27 已跟踪修改 + 2 未跟踪；以 worktree 根目录运行 `node --test 'dev/checks/*.test.mjs'` 得 **175 项、172 过、3 失败**（仅 CLI 三项），与 IMPLEMENTATION-007 一致。IMPLEMENTATION-006 的候选拆分、套件计数、红灯数已按实测更正；TASK 删除了与下一行矛盾的「无未提交差异」，并改用 IMPLEMENTATION-007 指针。 |
| R-008 徽标接线 | **`VERIFIED`** | [connectivity-about.test.mjs](../../../dev/checks/connectivity-about.test.mjs#L359-L410) 用真实 `en.json` 与真实 `FooterUI` 构造，触发 `nat-type`（`nat4-like`/`stun-blocked`/`cone-like`）与 `translation-loaded`，断言徽标文本、title 与非法值归一。**变异实验独立复现**：删除 `Events.on('nat-type', …)` 一行后该用例单独失败（1 失败），恢复后通过。 |
| R-009 浏览器连接变化 | **`VERIFIED`** | [browser-loopback.mjs](../../../dev/checks/browser-loopback.mjs#L400-L425) 新增阶段：在已连接页派发 `navigator.connection` 的 `change`，断言事件计数 1、socket `readyState === 1`、socket 数未增、无 `disconnect` 帧、`peer_id` 不变、peer 卡片仍为 1。本次独立运行输出 `PASS: a navigator.connection change on a live socket keeps the socket, peer id and rooms (no hard disconnect)`。回退旧 `network.js`/`browser-tabs-connector.js` 时该阶段失败（与报告一致）。 |
| R-010 README 标签 | **`VERIFIED`** | [README.md](../../../README.md#L29) 与 [README.en.md](../../../README.en.md#L27) 标签改为「beta.2 / beta.3 镜像」/「beta.2 / beta.3 images」，链接指向 `#wispdrop-beta3-…` 锚点（该锚点在 host-your-own 第 299 行存在）。`readme-locales` **2/2**。 |

## 3. 实际验证

环境：Windows；Node 24.18.0；npm 11.16.0；Chrome 158.0.8127.108；沿用现有依赖副本；HTTP/WS/CDP 仅回环；测试 STUN 为 `.invalid` 或被夹具清空。

| 命令 / 入口 | 实际结果 |
| --- | --- |
| 候选指纹复算 | **通过**：29 路径，`b37fb93cfe5faaaa8c8021c468356969db19a062d5d7b7dd2ad7a875e99d2a9c`。 |
| `npm run check` | **退出 0**：30 JS、56 JSON、172 资源引用，0 问题。 |
| `npm run test:check` | **退出 0，83/83**（新增徽标用例后由 82 增至 83）。 |
| `npm run test:security` | **退出 0，10/10**。 |
| `node --test 'dev/checks/*.test.mjs'`（在 worktree 根目录） | **退出 1，175 项：172 过 / 3 失败**；失败仅为未改动的 CLI 三项（Windows CRLF）。 |
| CLI 隔离复跑 | LF `pairdrop` + Git Bash **3/3、退出 0**。 |
| `node dev/checks/browser-loopback.mjs --network-recovery --guard --stream --integrity --resume --ice-probe --sw-log-privacy` | **退出 0，84.6 s**：正常发现/传输、断线恢复、**新增连接变化阶段**、语言、UA 守护、OPFS/ZIP、完整性、500 MiB 续传、四端点诊断、SW 隐私全部通过。 |
| 新用例单跑 | `--test-name-pattern='footer NAT badge'` **1/1**；`--test-name-pattern='connection change'` **2/2**，确认可独立执行而非被套件跳过。 |
| 旧代码红灯 | 隔离目录用 `6ff10bb` 的旧 `network.js` + 旧 `browser-tabs-connector.js` 跑当前套件：**4 项失败**（握手期、OPEN 心跳、静默软重连、缺失 peerId），与 IMPLEMENTATION-006 更正后的表述一致。 |
| `dev/checks/readme-locales.test.mjs` | **2/2 退出 0**。 |
| `git diff --check` | **退出 0**（仅 Git 行尾提示）。 |
| 发布状态 | 未提交、未推送、无 `v1.11.5-beta.3` 标签、未运行托管 CI、未构建镜像；`master` 与 `v1.11.5-beta.2` 未移动。 |

## 4. 需求与验收矩阵

| 需求 / 验收 | 结论 | 依据 |
| --- | --- | --- |
| AC-301 WSS 自重置 | **通过** | 单元 4 项红灯有效；浏览器新增阶段实证「socket 保持 OPEN、无替换 socket、无 disconnect、peerId 与房间保留」；`pagehide` 仍硬清理。 |
| AC-302 NAT 启发式 | **通过** | 纯函数与事件用例；≥2 URL 且 ≥2 映射才 `nat4-like`，仅 host → `stun-blocked`，其余 `unknown`，永不 `cone-like`；无地址/端口泄漏。 |
| AC-303 探针 NAT 区 | **通过** | 单 PC 全 URL、10 s 上限、脱敏摘要、资源释放；浏览器回环验证区块存在并可运行。 |
| AC-304 门禁与缓存 | **通过** | `check`/`test:check`/`test:security` 退出 0；完整回环通过；缓存 `.20` 与各处断言一致。 |
| AC-305 页脚徽标 | **通过** | 初始 `unknown`、事件更新、`translation-loaded` 重放、非法值归一、title 披露启发式，均由新用例断言；变异实验证明接线断开会被捕获。 |
| AC-306 README | **通过** | 双语标签与锚点一致；`readme-locales` 2/2。 |

## 5. 架构与维护性

- 本轮改动集中在测试、文档与记录，产品代码仅新增一条测试，未引入新模块、依赖或公共契约变化；风险面小。
- 新增徽标用例复用真实 `en.json` 与真实 `FooterUI` 构造，而非另造桩文案，能在文案键改名时一并失败，比纯字符串断言更稳。
- 浏览器阶段用页面内 `pairDrop.server._socket` 的真实状态与包装后的 `send` 取证，断言的是可观察行为而非内部实现细节；失败时能定位到 socket/peerId/卡片三处。
- IMPLEMENTATION-006 与 007 的职责划分清晰：006 保留「REVIEW-007 审查对象」，007 记录返修与新绑定，未把历史报告改写成当前结论。

## 6. 发现清单

| ID | 级别 | 状态 | 标题 |
| --- | --- | --- | --- |
| R-011 | P3 | OPEN | IMPLEMENTATION-006 绑定旧指纹，却混入了返修后的套件计数与浏览器时长 |

### R-011（P3）：IMPLEMENTATION-006 的数字与其绑定快照不一致

- **位置**：[IMPLEMENTATION-006](IMPLEMENTATION-006.md#L8)、[IMPLEMENTATION-006](IMPLEMENTATION-006.md#L28-L33)。
- **实际**：006 的候选段仍声明绑定 29 路径 `3d8fa16…29fe`（REVIEW-007 的审查对象，当时 `test:check` 为 82、完整套件为 171/174、无徽标用例与浏览器连接变化阶段），但验证表已写成 `test:check` **83/83**、完整套件 **172/175**、浏览器 **86.7 s（含新增连接变化阶段）**、并新增「页脚徽标接线」「浏览器连接变化」两行。这些数字与阶段只属于返修后的候选 `b37fb93…2a9c`。
- **预期**：一份实施报告的数字应与它绑定的指纹一致。R-007 只要求更正「候选拆分/套件计数/红灯数」的**错误值**，不要求把返修后的新结果写进旧快照；两者混写会让读者以为 `3d8fa16…29fe` 已包含徽标用例与浏览器阶段。
- **影响**：可追溯性问题。若后续以 006 为归档依据，会把返修后的验证错记到旧快照；不影响代码行为，也不影响当前候选的验证结论（007 已正确绑定新指纹）。
- **最小修复**：二选一——把 006 的验证表恢复为 `3d8fa16…29fe` 当时的真实结果（82/82、171/174、无新增阶段），并把新增两项留在 007；或在 006 顶部显式标注「验证表已含返修后数据，绑定以 007 为准」。推荐前者。
- **复验**：核对 006 的指纹与其验证表数字是否对应同一快照；无需重跑产品门禁。

## 7. 未验证事项与剩余风险

- **真实 NAT4 / 跨网**：所有 STUN 被夹具清空或为 `.invalid`；`NAT4-like` 与失败提示的真实触发、两台 NAT4 设备仍无卡片（无 TURN）只能在真实设备上确认，且这是 SPEC-004 与 D-006 已接受的范围。
- **多网卡假阳性**：同一 NAT 因多本地端口产生不同映射可能被判 `NAT4-like`；SPEC-004 §5 与 D-002 已接受，并以「可能/启发式」标注。
- **静默重连闪断**：服务端无同 peerId 会话接管，对端仍可能经历一次 `peer-left`/`peer-joined`，进行中的传输可能中断；本轮未改协议。
- **失败提示可见窗口**：实现要求失败时页面可见；用户可能正在另一台设备输入房间码而错过提示。属 SPEC-004 §3.2 既定约束，实际体验待用户确认。
- **跨浏览器/移动端**：仅 Chrome 158 桌面回环；Safari/Firefox、iOS/Android、旧 PWA 升级未验证。
- **i18n 噪音**：新键只入 en/zh-CN/zh-HK/zh-TW，其余受支持语言每次加载会对缺失键产生 console 警告，文案回退英文；功能正确，属噪音。
- **发布链**：AC-007（分支/标签/托管 CI/GHCR/Release）未执行，候选未提交、无镜像。
- **记录可见性**：主工作区缺少 SPEC-003/004、PLAN-003/004、DECISIONS、IMPLEMENTATION-006/007、REVIEW-007/008；交接或归档前须从 beta.2 worktree 同步。

## 8. 结论与复审范围

**结论：通过（限当前 `D:\project\WispDrop-beta.2` 的 beta.3 未提交候选、静态门禁与 Chrome 158 回环验证）。** R-007～R-010 均真实修复并独立复验，未发现新的 P0/P1/P2；仅 R-011 一项 P3 记录一致性问题，建议在归档前修正，不阻断候选。

**这不是最终验收、合并、推送、发布或部署授权。** 真实两张 Wi-Fi 的 NAT4 行为、跨浏览器/移动端、AC-007 发布链仍是最终验收条件，且需另行授权。

**复审范围：**

- 若只修正 R-011 的记录一致性：核对该报告指纹与验证表是否对应同一快照即可，无需重跑产品门禁。
- 若再改 `network.js`、`nat-type.js`、`ice-probe.js`、`ui.js`、`ui-main.js`、`index.html`、`service-worker.js`、语言包、Dockerfile 或 README：按 AC-301～306 重跑 `npm run check`、`npm run test:check`、`npm run test:security`、完整浏览器回环（含 `--ice-probe --sw-log-privacy`）与 `readme-locales`，并重新计算候选指纹。
- 发布/标签/镜像：由有权限者在单独授权后执行；不得以本轮审查通过替代。

**下一步：** 请负责人决定是否先行修正 R-011 的记录，然后安排真实两台设备回传 NAT4 与直连结果；需要发布时再单独授权。审查者不代为修改实施报告或任务记录。