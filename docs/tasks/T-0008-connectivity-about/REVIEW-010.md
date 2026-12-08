# T-0008 / REVIEW-010：审查循环收尾复审（R-007～R-014 全部收口）

- 任务：`T-0008-connectivity-about`｜审查轮次：第 10 轮｜日期：2026-12-08（Asia/Shanghai）｜审查者：独立审查 Agent。只读复审：未修改产品代码、实施报告或历史审查；仅新增本报告，所有验证产物都在临时目录并已清理。
- 复审对象：[FIXES.md](FIXES.md) 全部 `FIXED_PENDING_REVIEW`（R-007、R-008、R-009、R-010、R-011、R-012、R-013、R-014）与 [TASK.md](TASK.md)；承 [REVIEW-007](REVIEW-007.md)、[REVIEW-008](REVIEW-008.md)、[REVIEW-009](REVIEW-009.md)。
- 依据：[SPEC-004.md](SPEC-004.md)（APPROVED）、[PLAN-004.md](PLAN-004.md)、[DECISIONS.md](DECISIONS.md)（含新增 D-008）、[IMPLEMENTATION-006](IMPLEMENTATION-006.md)/[007](IMPLEMENTATION-007.md)/[008](IMPLEMENTATION-008.md)/[009](IMPLEMENTATION-009.md)。
- 候选状态：`D:\project\WispDrop` / `master`，HEAD **`d8e1275f06cf7cb7b1b1e941f8423cbbb0ebd08a`**，工作区干净、无未提交差异（本报告落盘前）。`master` 领先 `origin/master`（`9540077`）**11 个提交**；**无 `v1.11.5` 标签**；无 GHCR/Release 记录。自 REVIEW-009 的 `3db6dca` 以来新增两个提交：`715a821`（R-012～R-014 记录修正 + 删除死 CSS）、`d8e1275`（D-008 发布门禁）。
- 结论摘要：**通过。审查循环在本轮结束。** R-007～R-014 八项全部独立复验为 `VERIFIED`；自 `3db6dca` 以来产品代码仅删除 4 行无消费者的 CSS，无功能变化、无回归；门禁、完整套件、浏览器回环全部通过。未发现新的 P0/P1/P2/P3。剩余事项是所有轮次一贯的未验证边界（真实跨网、跨浏览器、发布链），不属审查缺陷。

## 1. 现场与新增变更

| 项目 | 实测 |
| --- | --- |
| HEAD / 工作区 | `d8e1275`；`git status` 仅本报告未跟踪，其余干净。 |
| 自 `3db6dca` 的产品改动 | **仅** [styles-main.css](../../../public/styles/styles-main.css) 删除 4 行（`-4`），无其他 `public/`、`server/`、`dev/`、`.github/`、`Dockerfile` 改动。 |
| 记录改动 | FIXES、TASK、DECISIONS、PROGRESS、IMPLEMENTATION-008/009；新增 REVIEW-009。 |
| 缓存世代 | 保持 `v1.11.5-wispdrop.22`（未递增）；理由见 §3 R-013。 |
| 发布状态 | 无 `v1.11.5` 标签；`origin/master` 仍为 `9540077`；未推送、未构建镜像。 |
| 新决策 | **D-008**：发布以独立审查通过为前置；未通过前不发布。本轮即该前置条件的判定轮。 |

## 2. 逐项复验（全部 FIXED_PENDING_REVIEW）

| ID | 原问题 | 本轮结论 | 独立证据 |
| --- | --- | --- | --- |
| R-007 | 实施报告候选拆分/套件计数不准 | **`VERIFIED`** | `git status` 分类与完整套件计数（173/176，3 项为既有 CLI CRLF）与台账一致；TASK 已无自相矛盾表述。 |
| R-008 | 徽标接线无自动化断言 | **`VERIFIED`** | 徽标用例仍在并通过（`test:check` 84/84 含它）；REVIEW-008 的变异实验（删 `Events.on('nat-type', …)` → 单独失败）结论仍成立，本轮代码未触及该接线。 |
| R-009 | 浏览器未触发 `navigator.connection.change` | **`VERIFIED`** | 本轮浏览器回环实测输出 `PASS: a navigator.connection change on a live socket keeps the socket, peer id and rooms (no hard disconnect)`。 |
| R-010 | README 多 STUN 标签与锚点不一致 | **`VERIFIED`** | README 已按 008 新稿重写、无 beta 字样；锚点 `#built-in-stun-list-ice-diagnostics-and-nat-heuristic` 在 host-your-own 第 299 行存在。 |
| R-011 | 006 混入返修后数字 | **`VERIFIED`** | 006 验证表仍为旧快照数字（82/82、171/174、75.3 s），返修数据只在 007；本轮核对未变。 |
| R-012 | 009 指纹不可复现 | **`VERIFIED`** | 009 已作废 `e65be5f…`，改为引用提交区间。**我独立复算** `git diff --name-only 2265d85 2189860` = 10 条，其中产品路径 **7 条**（4 个 `dev/checks` + `index.html` + `service-worker.js` + `styles-main.css`），与报告声明一致、可完整复核。 |
| R-013 | `.nat-type-row` 死 CSS | **`VERIFIED`** | 全仓 grep `nat-type-row` **零命中**；`git diff 3db6dca d8e1275 -- styles-main.css` 精确删除 4 行（规则本体 + 空行），`.discovery-row`、`.badge-nat-type`、`--nat-type-color` 全部保留；`index.html` 的 `discovery-row`/`#nat-type` 结构未变。 |
| R-014 | 发布口径矛盾 | **`VERIFIED`** | IMPLEMENTATION-008 第 6–7 行改为「元数据已就绪、未授权发布」；TASK 第 3 行与第 14 行均标「未发布」；PROGRESS 注明「发布需另行授权」。实测 `git tag --list 'v1.11.5'` 为空、`ls-remote` 显示远端 master 仍 `9540077`、ahead 11，文字与事实一致。 |

历史 `VERIFIED`（R-001～R-006、R-002/R-005 残余、R-004 `DEFERRED`）本轮无相关代码改动，维持原结论；**无 `REJECTED` 项**需要评估。

## 3. 实际验证

环境：Windows；Node 24.18.0；npm 11.16.0；Chrome 158.0.8127.108；HTTP/WS/CDP 仅回环；STUN 为 `.invalid` 或被夹具清空。

| 命令 | 结果 |
| --- | --- |
| `npm run check` | **退出 0**：30 JS、56 JSON、172 资源引用，0 问题。 |
| `npm run test:check` | **退出 0，84/84**。 |
| `npm run test:security` | **退出 0，10/10**。 |
| `node --test 'dev/checks/*.test.mjs'` | **退出 1，176 项：173 过 / 3 失败**；失败仅为未改动的 CLI 三项（Windows CRLF）。CLI 隔离（LF 原件 + Git Bash）复跑 **3/3、退出 0**。 |
| `node dev/checks/browser-loopback.mjs --network-recovery --guard --stream --integrity --resume --ice-probe --sw-log-privacy` | **退出 0，67.1 s**：发现/传输、Unicode、OPFS/ZIP、完整性、500 MiB 续传、UA 守护、断线恢复、**连接变化阶段**、语言、ICE 诊断、SW 隐私全部 PASS。 |
| `git diff --check` | **退出 0**。 |
| 缓存世代判断 | R-013 删除的是无消费者规则，渲染不变；且 `master` 未推送、无客户端持有 `.22`，保持 `.22` 合理，不制造空世代。**同意该判断。** |
| 发布状态 | 未推送、无 `v1.11.5` 标签、未运行托管 CI、未构建镜像。 |

## 4. 新增回归审查

- **产品 diff 极小**：自 `3db6dca` 起产品侧只有 `styles-main.css` 的 4 行删除，属纯清理；无 JS、HTML、SW、服务端、工作流或依赖变化。回归面被限制在 CSS 层，且被浏览器回环的布局/几何阶段覆盖。
- **布局未退化**：`.discovery-row` 与 `.badge-nat-type` 保留，徽标仍在方框左侧外部；浏览器几何断言（`insidePanel=false`、`badgeRight<=panelLeft`、垂直重叠）继续通过。
- **记录一致性改善**：R-014 消除了「已发布」与「未发布」并存的矛盾，并以 D-008 把「发布需审查通过」固化为决策，避免后续再次误判。
- **无新增架构复杂度**：没有新模块、新依赖、新协议字段或新全局状态。

## 5. 未验证事项与剩余风险

- **发布链（本轮之后的前置条件）**：无 `v1.11.5` 标签、`master` 未推送（ahead 11）、未运行托管 CI、未构建/拉取 GHCR 镜像、无 Release。按 D-008，这些属**审查通过后**由主开发在另行授权下执行，并由 AC-007 类门禁回传证据。
- **真实网络**：两台实际 Wi-Fi 的 NAT4/CGNAT 行为、`srflx` 候选对、失败提示的真实触发仍未由用户回传；`NAT4-like` 是启发式（D-002/D-003 已接受）。这是产品能力边界，不是缺陷。
- **视觉**：徽标在深色主题的对比度、窄屏 `wrap`、真实手机排布无截图级确认（009 已披露）。
- **跨浏览器/移动端**：仅 Chrome 158 桌面回环；Safari/Firefox、iOS/Android、旧 PWA 升级未验证。
- **i18n 噪音**：新键仅 en/zh-CN/zh-HK/zh-TW，其余语言回退英文并产生 console 警告（已知、非阻断）。
- **无 TURN 的既有边界**：NAT4/CGNAT 双方仍可能无卡片，属已批准范围（SPEC-004 非目标）。

以上均为**已记录、已批准或属发布后验证**的事项，不构成审查缺陷，不需要再开一轮审查。

## 6. 终止判定

| 终止条件 | 判定 |
| --- | --- |
| 原始硬性需求满足 | **是**：信令恢复、关于页本地化、四 STUN、ICE 诊断、隐私加固、WSS 重连、NAT 启发式与失败提示、徽标位置均已实现并有验证。 |
| 必要门禁通过 | **是**：`check` 0 问题、`test:check` 84/84、`test:security` 10/10、完整套件 173/176（3 项为环境既有）、浏览器回环 67.1 s。 |
| P0 关闭 | **是**：无未关闭 P0。 |
| P1 关闭 | **是**：无未关闭 P1。 |
| 所有其他发现有处理结论 | **是**：R-001～R-014 全部为 `VERIFIED`，R-004 为有权用户接受的 `DEFERRED`；无 `FIXED_PENDING_REVIEW`、无 `REJECTED` 待评。 |
| 是否存在仅靠主观接受掩盖的严重缺陷 | **否**：无安全、数据完整性或硬性验收缺陷。 |

**审查循环在本轮结束。**

## 7. 结论与下一步

**结论：通过。** 当前 `master`（`d8e1275`）的代码与记录质量达到约定验收标准；R-007～R-014 全部 `VERIFIED`，未发现新的阻断项。

**满足 D-008 的发布前置条件**（独立审查对当前 `master` 候选给出通过结论），因此主开发可以在**另行授权**下执行发布：打 `v1.11.5` 标签、推送 `master` 与标签、观察托管 CI/GHCR/Release，并回传结果。

**这不是发布本身的授权，也不是合并上游、归档或部署的授权。** 审查通过只解锁 D-008 描述的前置条件；标签、推送、镜像与 Release 需负责人明确指令。

**建议记录同步**（由维护方执行，审查者不代改）：把 FIXES 中 R-007～R-014 的状态更新为 `VERIFIED` 并引用本报告，同时把 TASK 的「最新独立审查」指针更新为 REVIEW-010。

**复验范围**（若后续再改）：

- 若只同步记录状态：核对本报告结论与 FIXES/TASK 指针即可，无需重跑门禁。
- 若为发布补齐版本元数据、标签或工作流：重跑 `npm run check`、`npm run test:check`、`npm run test:security` 与完整浏览器回环；标签推送后按 AC-007 核对 GHCR 与 Release。
- 若再改 `index.html`、CSS、`ui-main.js`、`network.js`、`nat-type.js`、`service-worker.js` 或语言包：重跑上述门禁并确认缓存世代。

**下一步建议：** 请负责人确认是否授权发布 `v1.11.5`（打标签、推送 `master`、触发镜像与 Release）；确认后由主开发执行并回传 AC-007 类证据，即可进入最终验收与任务归档。