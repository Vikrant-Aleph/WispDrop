# T-0008 / REVIEW-004：beta.2 第 4 轮复审（R-002/R-003/R-005 返修）

- 任务：`T-0008-connectivity-about`｜审查轮次：第 4 轮｜日期：2026-12-07（Asia/Shanghai）｜审查者：独立审查 Agent。只读审查：未修改业务源码、实施报告或历史审查；仅新增本报告。
- 审查对象：[FIXES.md](FIXES.md)、[SPEC-002.md](SPEC-002.md)、[PLAN-002.md](PLAN-002.md)、[IMPLEMENTATION-003.md](IMPLEMENTATION-003.md)、[IMPLEMENTATION-002.md](IMPLEMENTATION-002.md)、[PROGRESS.md](PROGRESS.md)、[TASK.md](TASK.md)、[INDEX.md](../INDEX.md)、[REVIEW-003.md](REVIEW-003.md) 与 `D:\project\WispDrop-beta.2` 的实际候选。
- 基准 / 候选：`D:\project\WispDrop-beta.2` / `beta/v1.11.5-beta.2` / 起点 `fc372f31516577409e4ea69e4aa1b875034c5976`（beta.1 标签）。候选 **28 个非任务目录路径**（21 已跟踪修改 + 7 未跟踪），独立复算 SHA-256 `5b391256aadd7e7056710e3d0d1a1e22b766174708a797e8c67b4af7591c801e`，与 [IMPLEMENTATION-003](IMPLEMENTATION-003.md#L7) 一致；未暂存、未提交、无 beta.2 标签或远端镜像引用。主工作区 `D:\project\WispDrop` 仍为 `9540077ad15db0ec79df5ba733545ca68f78edf1`。
- 记录边界：主工作区的 `FIXES.md` / `TASK.md` / `SPEC-002.md` 仍是返修前的旧快照，其中 `FIXES` 只到 R-001；本候选的有效台账在 beta.2 worktree。跨 worktree 未提交记录不会自动同步。
- 结论摘要：**有条件通过（本地 beta.2 候选、静态门禁与 Chrome 回环验证范围）。** R-002（P2）、R-003（P3）、R-005（P3 点名三类）已修复并独立复验；R-001 维持 `VERIFIED`；R-004 作为仅 beta.2 的 P3 维持 `DEFERRED`。未发现新的 P0/P1/P2。最终验收仍受 AC-007（标签/托管 CI/GHCR/预发布）与用户两张实际 Wi-Fi 实测约束。

## 1. 记录与候选核对

| 项目 | 实测 |
| --- | --- |
| 候选身份 | 起点 `fc372f3`；工作区 36 条状态中 28 个非任务路径；任务目录内 8 条（3 修改 + 5 新增/历史）不参与指纹。无暂存修复、无 beta.2 标签、`origin` 无 beta.2 分支/标签。 |
| 版本与配置 | `1.11.5-beta.2`；[rtc_config.beta.json](../../../rtc_config.beta.json) 仍为四个 STUN URL；[Dockerfile](../../../Dockerfile#L23-L24) 的 beta 专用 `RTC_CONFIG`/`WS_FALLBACK=false` 未改；无 TURN/WS 中继。 |
| 台账状态 | [FIXES](FIXES.md#L5-L11)：R-001 `VERIFIED`；R-002/R-003/R-005 `FIXED_PENDING_REVIEW`；R-004 `DEFERRED`。修复范围与 REVIEW-003 的 R-002/R-003/R-005 对应。 |
| 实施报告 | [IMPLEMENTATION-003](IMPLEMENTATION-003.md) 绑定 28 路径/`5b3912…801e`，覆盖 README、AC-008 证据与复审边界；[IMPLEMENTATION-002](IMPLEMENTATION-002.md) 保留 23 路径的历史证据。两份均未把本地自检写成独立复审/最终验收。 |
| 批准 / 授权 | beta.2 [TASK](TASK.md#L8) 记录用户「加入Google，然后批准」；SPEC/PLAN 为 `APPROVED`，仅授权 beta 专用构建与本地验证；本 TASK 同时明确未授权提交、推送、打标签、发布镜像。 |
| 主工作区 | `9540077`、原 19 路径候选 `fe90…7761` 未变；主工作区记录滞后，不能作为本候选台账。 |

## 2. 实际验证

环境：Windows；Node 24.18.0；npm 11.16.0；Chrome 158.0.8127.108；beta.2 worktree 使用现有依赖副本；HTTP/WS/CDP 仅回环，测试 STUN 使用 `.invalid` 或被夹具清空，未访问公网 STUN/TURN。

| 命令 / 入口 | 实际结果 |
| --- | --- |
| 候选指纹复算 | **通过**：28 路径，`5b391256aadd7e7056710e3d0d1a1e22b766174708a797e8c67b4af7591c801e`。 |
| `npm run check` | **退出 0**：29 JS、56 JSON、170 资源引用，0 问题。 |
| `npm run test:check` | **退出 0，55/55**：隐私 9/9（含三个 cache 更新阶段子用例）、ICE 配置 3/3、探针 6/6、既有门禁均通过。 |
| `npm run test:security` | **退出 0，10/10**。 |
| 完整 `node --test dev/checks/*.test.mjs` | **退出 1，147 项：144 过 / 3 失败**；失败仅为未改动的 CLI 三项（Windows 工作区 CRLF + 默认 Bash）。导出 LF `pairdrop` 并用 Git Bash 复测 **3/3、退出 0**。 |
| `node dev/checks/browser-loopback.mjs --network-recovery --guard --stream --integrity --resume --ice-probe --sw-log-privacy` | **退出 0，74.1 s**：正常发现/传输、断线恢复、语言、微信/QQ 守护、50/51 MiB OPFS、ZIP、完整性、500 MiB 续传、四端点诊断均通过；新增 SW 隐私阶段通过真实同源 fetch 验证 cache miss/update success/206 mutation failure/network failure 只产生四条固定消息，页面与 Worker console 无合成 query 数据。 |
| SW 原始 URL 场景复现 | 用同一 `?pair_key=…&base64text=…` 请求加载修复后的 SW：日志仅为 `Service Worker: cache miss or read failure; fetching from network` 与 `Service Worker: network fetch failed`，无 URL/参数/错误对象。 |
| 隐私测试红绿 | 把当前隐私测试跑在 beta.1 的 `service-worker.js`、`ui.js`、`ui-main.js`、`persistent-storage.js` 上：**5/5 按预期失败**；当前候选 **9/9 通过**，说明测试不是恒真。 |
| `git diff --check` | **退出 0**。 |
| 现场状态 | `master`/主工作区未变；beta.2 无提交、标签、推送；未运行托管 CI、未构建/发布镜像。 |

## 3. 逐项复验

| ID | 原问题 | 本轮结论 | 证据 |
| --- | --- | --- | --- |
| R-001 | 重连成功提示重复 | **维持 `VERIFIED`** | connectivity-about 9/9；浏览器断线/恢复断言通过。 |
| R-002 | SW 缓存未命中/取网失败打印完整 URL（P2，AC-008） | **`VERIFIED`** | [service-worker.js](../../../public/service-worker.js#L127-L135) 的四条日志均改为固定文本；[updateCache](../../../public/service-worker.js#L154-L166) 的 open/fetch/put 拒绝进入既有 catch；[privacy-logs.test.mjs](../../../dev/checks/privacy-logs.test.mjs#L69-L97) 覆盖成功/读失败/网络失败/三阶段更新失败；原始 VM 场景无 URL；浏览器 `--sw-log-privacy` 通过。响应、缓存键、重试和 `ignoreSearch` 未改。 |
| R-003 | 实施报告 23/`111857` 与 25 路径不符 | **`VERIFIED`** | [IMPLEMENTATION-003](IMPLEMENTATION-003.md#L7) 绑定当前 28 路径/`5b3912…801e`，含双语 README；历史 002 保留不改。 |
| R-005 | launchParams、显示名、设置键值日志（P3） | **`VERIFIED`（点名三类）** | [ui.js](../../../public/scripts/ui.js#L2936-L2954)、[ui-main.js](../../../public/scripts/ui-main.js#L232-L239)、[persistent-storage.js](../../../public/scripts/persistent-storage.js#L60-L111) 的对应原始日志已移除；[隐私测试](../../../dev/checks/privacy-logs.test.mjs#L99-L150) 验证文件选择/分享、显示名事件与设置读写行为不变且不打印。 |
| R-004 | 工作流硬编码 beta.2 标签/分支（P3） | **维持 `DEFERRED`** | [FIXES](FIXES.md#L10) 依仅 beta.2 的 [PLAN-002](PLAN-002.md) 保留精确版本；当前 beta.2 路径不受影响；后续 beta 须另定发布规则。 |

**R-002 残余（P3，非 AC-008 阻断）**：SW 运行时缓存键仍包含请求 query（`cache.put` 使用原 request），`pair_key`/`base64text` 可能留在本机 Cache Storage；本轮只修日志，IMPLEMENTATION-003 明确未改缓存键。若威胁模型包含本地缓存读取，应另立需求处理。

## 4. 验收矩阵

| 需求 / 验收标准 | 本轮结论 | 依据 |
| --- | --- | --- |
| AC-004 / AC-005：四 STUN 全量配置、无轮换 | **通过** | 配置/WS/首次与重建连接测试；无应用层 STUN 选择/定时器。 |
| AC-006：免控制台诊断页 | **通过（本机 Chrome）** | 探针 6/6 + 浏览器 `--ice-probe` 四端点结果；手机/实际网络待用户。 |
| AC-007：beta 标签/GHCR/预发布 | **未验证** | 无标签、分支推送、托管 CI 或镜像；静态工作流配置不能替代。 |
| AC-008：日志不含凭据/完整 IP | **通过（本轮范围）** | R-002 的 SW 四路径 + R-005 点名三类均修复；剩余身份类日志/缓存键见 §5，不属本轮 AC-008 字面阻断。 |
| AC-009：门禁与回归 | **通过（本地）** | 55/55、10/10、144/147（3 项旧 CLI 环境差异）、浏览器 74.1 s；测试无公网 STUN。 |
| AC-010：文档与回滚 | **通过** | host-your-own/README 说明 beta.2、四端点、隐私与回滚 beta.1；本轮未改部署契约。 |
| R-001 | **`VERIFIED`** | 历史复审与回归通过。 |

## 5. 未验证事项与剩余风险

- **AC-007 发布门禁**：`v1.11.5-beta.2` 标签、`beta/v1.11.5-beta.2` 分支推送、托管 CI、GHCR 镜像和 Release pre-release 均未执行；本机无 Docker，无法证明镜像可拉取/健康检查。须由有权限者在独立发布授权后完成。
- **真实网络**：两张不同 Wi-Fi、四个公网 STUN 的实际可达性、`srflx` 与 DataChannel/卡片结果仍由用户实测；本轮所有 STUN 流量均被夹具屏蔽或为 `.invalid`。
- **P3 残余**：
  - R-004 仅 beta.2 的精确工作流条件，后续 beta 需调整分支门禁、`latest` 与预发布规则。
  - `browser-tabs-connector.js` 的 Broadcast 日志、`network.js` 的 peerId 日志仍含身份信息；不在本轮点名三类/AC-008 凭据范围，可选后续泛化。
  - SW 运行时缓存键仍含 query；若本地 Cache Storage 纳入威胁模型，需另立需求。
- **跨 worktree 记录**：主工作区 `FIXES/TASK/SPEC-002` 仍是旧快照；交接/合并前须同步，不能把主工作区 R-001 台账当作本候选验收依据。
- **移动端/跨浏览器**：探针与 SW 隐私仅 Chrome 158 桌面回环；Safari/Firefox、手机窄屏未验证。

## 6. 结论与复审范围

**结论：有条件通过（限当前 `D:\project\WispDrop-beta.2` 的 28 路径候选、静态门禁与 Chrome 回环验证）。** R-002/R-003/R-005 已真实修复并独立复验，R-004 属可接受的 P3 延后，未发现新的 P0/P1/P2。**最终验收的条件**是：

1. 有权限负责人明确授权 beta.2 发布，并完成标签/分支推送、托管 CI、GHCR 镜像与 pre-release 的 AC-007 实测；
2. 用户在两台实际 Wi-Fi 手机上完成探针和跨网连接验证；
3. 对 P3 残余（R-004、身份类日志、SW 缓存键）明确接受或另立后续需求。

本结论不等于正式验收、合并、推送、发布或部署授权。R-002 的审查循环可在本次复审层面结束；若后续再改产品代码、SW/缓存、探针或工作流，需重跑相应门禁并重新复审。

**复审范围（后续若有改动）：**

- 若仅同步 FIXES/TASK/INDEX 状态或补发布记录：核对 R-002/R-003/R-005 → `VERIFIED`、R-004 → `DEFERRED`、本报告与当前指纹即可，无需重跑产品门禁。
- 若再改 `service-worker.js`、缓存世代、日志、探针、Dockerfile 或工作流：重跑 `npm run check`、`npm run test:check`、`npm run test:security`、完整浏览器回环（含 `--ice-probe --sw-log-privacy`），并重新计算候选指纹。
- AC-007：标签/分支/CI/镜像由有权限者执行；不以本地静态配置代替。

**下一步：** 请项目负责人确认接受上述 P3 残余并明确授权 beta.2 发布；由主开发执行分支/标签/CI/镜像发布并回传 AC-007 结果，用户再用两台 Wi-Fi 回传探针与连接结果，之后才进入最终验收和归档。审查者不代为发布、合并或更新台账。