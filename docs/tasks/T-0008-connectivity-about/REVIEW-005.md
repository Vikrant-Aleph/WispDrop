# T-0008 / REVIEW-005：beta.2 第 5 轮复审（R-004、缓存键与身份日志残余）

- 任务：`T-0008-connectivity-about`｜审查轮次：第 5 轮｜日期：2026-12-08（Asia/Shanghai）｜审查者：独立审查 Agent。只读审查：未修改业务源码、实施报告或历史审查；仅新增本报告。
- 审查对象：[FIXES.md](FIXES.md)、[SPEC-002.md](SPEC-002.md)、[PLAN-002.md](PLAN-002.md)、[IMPLEMENTATION-004.md](IMPLEMENTATION-004.md)、[IMPLEMENTATION-003.md](IMPLEMENTATION-003.md)、[PROGRESS.md](PROGRESS.md)、[TASK.md](TASK.md)、[INDEX.md](../INDEX.md)、[REVIEW-004.md](REVIEW-004.md) 与 `D:\project\WispDrop-beta.2` 的实际候选。
- 基准 / 候选：`D:\project\WispDrop-beta.2` / `beta/v1.11.5-beta.2` / 起点 `fc372f31516577409e4ea69e4aa1b875034c5976`（beta.1 标签）。候选 **33 个非任务目录路径**（23 已跟踪修改 + 10 未跟踪），独立复算 SHA-256 `7b7ad18ad433401f800aac6da850f29238cbd0596e46262e8f16915a2d0e89fd`，与 [IMPLEMENTATION-004](IMPLEMENTATION-004.md#L7) 一致；未暂存、未提交、无 beta.2 标签或远端推送。主工作区 `D:\project\WispDrop` 仍为 `9540077`。
- 记录边界：主工作区 `FIXES.md` 仍是只到 R-001 的旧快照；有效台账在 beta.2 worktree。跨 worktree 未提交记录不会自动同步。
- 结论摘要：**有条件通过（本地 beta.2 候选、静态门禁与 Chrome 回环范围）。** REVIEW-004 的三个 P3 残余（R-004 工作流、R-002 缓存键、R-005 peer/身份日志）已修复并独立复验；R-001/002/003/005 历史项维持 `VERIFIED`。未发现新的 P0/P1/P2；R-006 为一条可选 P3 日志残留。最终验收仍受 AC-007 与两张实际 Wi-Fi 实测约束。

## 1. 记录与候选核对

| 项目 | 实测 |
| --- | --- |
| 候选身份 | 起点 `fc372f3`；43 条状态中 33 个非任务路径；任务目录 10 条不参与指纹。无暂存、提交、beta.2 标签或远端引用。 |
| 版本/配置 | `1.11.5-beta.2`；四 STUN 配置与 beta 专用 Dockerfile 未变；缓存世代 `.18`；无 TURN/WS 中继。 |
| 台账 | [FIXES](FIXES.md#L5-L13)：R-001/002/003/005 `VERIFIED`；R-004、R-002 缓存残余、R-005 身份残余均为 `FIXED_PENDING_REVIEW`。 |
| 实施报告 | [IMPLEMENTATION-004](IMPLEMENTATION-004.md) 绑定当前 33 路径/`7b7ad18…89fd`；002/003 保留为 23/28 路径历史。 |
| 授权 | beta.2 [TASK](TASK.md#L8) 记录用户「加入Google，然后批准」；本 TASK 明确未授权提交、推送、打标签、发布镜像或部署。 |
| 主工作区 | `9540077`、`fe90…7761` 未变；主工作区记录滞后。 |

## 2. 实际验证

环境：Windows；Node 24.18.0；npm 11.16.0；Chrome 158.0.8127.108；beta.2 worktree 使用现有依赖副本；HTTP/WS/CDP 仅回环；STUN 测试均 `.invalid` 或被夹具清空。

| 命令 / 入口 | 实际结果 |
| --- | --- |
| 候选指纹复算 | **通过**：33 路径，`7b7ad18ad433401f800aac6da850f29238cbd0596e46262e8f16915a2d0e89fd`。 |
| `npm run check` | **退出 0**：29 JS、56 JSON、170 资源引用，0 问题。 |
| `npm run test:check` | **退出 0，66/66**：新增隐私 15/15、身份 2/2、beta 工作流 3/3；ICE/探针/既有门禁均通过。 |
| `npm run test:security` | **退出 0，10/10**。 |
| 完整 `node --test dev/checks/*.test.mjs` | **退出 1，158 项：155 过 / 3 失败**；失败仅为未改动的 CLI 三项（Windows CRLF/默认 Bash）。LF `pairdrop` 导出并以 Git Bash 复测 **3/3、退出 0**。 |
| `node dev/checks/browser-loopback.mjs --network-recovery --guard --stream --integrity --resume --ice-probe --sw-log-privacy` | **退出 0，87.2 s**：正常发现/传输、断线恢复、语言、UA 守护、OPFS/ZIP、完整性、500 MiB 续传、四端点诊断均通过；新增 SW 隐私/缓存阶段确认敏感链接由网络提供且不写入 Cache Storage，普通查询仍缓存，`.18` 是唯一缓存世代。 |
| SW 原始 URL 场景 | 用 `?pair_key=…&base64text=…` 的导航请求加载修复后 SW：失败路径只输出 `Service Worker: network fetch failed`，无 URL/参数/错误对象；无缓存写入。 |
| 旧代码红灯 | beta.1 的 SW/UI/持久化文件上隐私测试 **14/15 失败**；beta.1 的广播/网络文件上身份测试 **0/2**。当前分别为 **15/15、2/2**，说明用例能捕获旧泄漏。 |
| `git diff --check` | **退出 0**。 |
| 发布状态 | 未打 `v1.11.5-beta.2` 标签、未推送、未运行托管 CI、未构建/拉取 GHCR、无 Release。 |

## 3. 逐项复验

| ID | 原问题 | 本轮结论 | 证据 |
| --- | --- | --- | --- |
| R-001 | 重连提示重复 | **`VERIFIED`（维持）** | connectivity-about 9/9；浏览器断线/恢复断言通过。 |
| R-002 / 历史 | SW 打印完整 URL/错误对象（P2） | **`VERIFIED`（维持）** | REVIEW-004 已复验；本轮 SW 仍只输出固定消息。 |
| R-003 | 报告候选范围滞后 | **`VERIFIED`（维持）** | IMPLEMENTATION-004 绑定 33 路径；历史 002/003 保留。 |
| R-005 / 历史 | launchParams/显示名/设置键值日志 | **`VERIFIED`（维持）** | 对应日志已移除；隐私 15/15。 |
| R-004 | 工作流硬编码 beta.2（P3） | **`VERIFIED`（本地/静态）** | [classify-beta-tag](../../../dev/ci/classify-beta-tag.mjs) 输出固定布尔；[beta 工作流测试](../../../dev/checks/beta-workflows.test.mjs) 3/3；分支 pattern、GHCR `latest`、Release prerelease 静态核对通过。托管 GitHub 行为未运行。 |
| R-002 / P3 残余 | SW 运行期缓存键可能留存敏感 query | **`VERIFIED`** | [service-worker.js](../../../public/service-worker.js#L96-L166) 对 `pair_key`/`room_id`/`base64text`/`base64zip`/`share_target` 只按原 URL 取网，不读/写运行期缓存；应用壳网络失败只回退精确无查询串预缓存页；[隐私测试](../../../dev/checks/privacy-logs.test.mjs#L121-L200) 15 项；浏览器断言无敏感 Cache Storage 项；缓存 `.18`。 |
| R-005 / P3 残余 | 广播原文、RTC/WS peer ID 日志 | **`VERIFIED`** | [browser-tabs-connector](../../../public/scripts/browser-tabs-connector.js#L14-L20)、[network](../../../public/scripts/network.js#L1080-L1215) 日志泛化；[身份测试](../../../dev/checks/peer-log-privacy.test.mjs#L25-L68) 2/2，事件/断线行为保留。 |

## 4. 验收矩阵

| 需求 / 验收标准 | 本轮结论 | 依据 |
| --- | --- | --- |
| AC-004/005：四 STUN 全量配置、无轮换 | **通过** | 配置/WS/重建连接测试；无应用层 STUN 选择/定时器。 |
| AC-006：免控制台 ICE 诊断 | **通过（本机 Chrome）** | 探针 6/6 + 浏览器 `--ice-probe`；手机/实网待用户。 |
| AC-007：beta 标签、CI、GHCR、pre-release | **未验证** | 无标签/推送/托管 CI/镜像；静态工作流不能替代实际运行。 |
| AC-008：日志不含凭据/完整 IP | **通过（本轮范围）** | SW 四条日志路径、应用文件/显示名/设置日志、广播/peer ID 均复验；敏感链接不进入运行期缓存。R-006 为低概率可选残留。 |
| AC-009：门禁与回归 | **通过（本地）** | 66/66、10/10、155/158（3 项旧 CLI 环境差异）、浏览器 87.2 s；测试无公网 STUN。 |
| AC-010：文档与回滚 | **通过** | architecture/development/host-your-own 更新；README 双语 beta 说明；回滚 beta.1 无迁移。 |
| R-001 | **`VERIFIED`** | 历史复审与回归通过。 |

## 5. 发现清单

| ID | 级别 | 状态 | 标题 |
| --- | --- | --- | --- |
| R-006 | P3 | OPEN（可选，不阻断） | 缺失/损坏翻译时 `localization.js` 会把 `data` 占位值写入 console，可能含配对码/显示名 |

### R-006（P3）：本地化缺键日志包含 data 占位值

- **位置**：[localization.js](../../../public/scripts/localization.js#L213-L219) 的 `logTranslationMissingOrBroken(key, attr, data, useDefault)`；调用侧 [ui.js](../../../public/scripts/ui.js#L1740) 传入 `{key: pairKey}`，[ui.js](../../../public/scripts/ui.js#L2760-L2764) 传入 `{name: peerDisplayName}`。
- **触发**：某翻译键缺失/损坏（含初始翻译未加载或语言包缺键），`getTranslation` 进入 catch；日志同时输出 `data`。
- **实际结果**：当前支持语言中 `notifications.pairing-key-invalidated` 均存在（47/52 文件；缺的 gl/gu/hi/kab/lv 不在启用列表），因此不是当前常规路径；但缺键/损坏时会把配对码或显示名写入本地 console。
- **预期**：缺键日志只含 key/attr/语言，不输出 data 值。
- **影响**：本地 console/支持日志可含一次性配对凭据或身份；属 AC-008 的低概率缺口。P3，不阻断本轮。
- **最小修复**：`logTranslationMissingOrBroken` 只记录 `key`/`attr`/`useDefault`；新增缺键 + 合成 secret data 的测试，断言日志不含 data。
- **复验**：新增用例通过；`npm run test:check` 与完整浏览器回环。若负责人明确接受该 P3，可记录为 `DEFERRED`。

## 6. 未验证事项与剩余风险

- **AC-007**：beta.2 分支/标签推送、托管 CI、GHCR 镜像、Release prerelease 未执行；工作流 pattern/classifier 仅离线静态验证；本机无 Docker。
- **真实网络**：两张不同 Wi-Fi、四端点可达性、`srflx` 与 DataChannel/卡片结果待用户实测。
- **R-006**：缺键/损坏翻译时 data 日志；当前支持 locale 未触发，可选修复。
- **浏览器历史/服务端日志**：SW 只约束自己的运行期 Cache Storage；浏览器历史、服务器访问日志、反向代理和原生网络面板仍可能含 URL（host 文档已说明）。
- **P3 记录**：主工作区 FIXES/TASK/SPEC-002 仍是 beta.2 前快照；合并/交接前需同步；当前候选记录在 beta.2 worktree。
- **跨浏览器/移动端**：Chrome 158 桌面回环；Safari/Firefox、手机窄屏、旧 PWA 现场升级未验证。

## 7. 结论与复审范围

**结论：有条件通过（限当前 `D:\project\WispDrop-beta.2` 的 33 路径候选、静态门禁与 Chrome 回环验证）。** R-004、R-002 缓存键残余、R-005 peer/身份残余已真实修复并独立复验；R-001/002/003/005 维持 `VERIFIED`；未发现新的 P0/P1/P2；R-006 为可选 P3。**最终验收的条件**：

1. 有权限负责人授权 beta.2 发布，并完成标签/分支推送、托管 CI、GHCR 镜像与 pre-release 的 AC-007 实测；
2. 用户在两台实际 Wi-Fi 手机上完成探针与跨网连接验证；
3. 对 R-006 及主工作区记录滞后明确接受或另行同步。

本结论不是正式验收、合并、推送、发布或部署授权。R-004/R-002/R-005 的审查循环可在本次复审层面结束；若再改 SW/缓存、工作流、日志、探针或 Dockerfile，需重跑相应门禁并重新复审。

**复审范围：**

- 若仅同步 FIXES/TASK/INDEX 状态或补发布记录：核对 R-004/缓存残余/身份残余 → `VERIFIED`、R-006 → `DEFERRED`、本报告与 33 路径指纹即可，无需重跑产品门禁。
- 若再改 `service-worker.js`、`privateQueryKeys`、外壳回退、工作流/分类器、日志或缓存世代：重跑 `npm run check`、`npm run test:check`、`npm run test:security`、完整浏览器回环（含 `--ice-probe --sw-log-privacy`），并重新计算候选指纹。
- AC-007：标签/分支/CI/镜像由有权限者执行；不得用本地静态配置替代实际运行结果。

**下一步：** 请负责人确认接受 R-006 等 P3 并明确授权 beta.2 发布；主开发同步 R-004/R-002/R-005 状态到 FIXES/TASK/INDEX，执行分支/标签/CI/镜像并回传 AC-007 结果；用户完成两张 Wi-Fi 实测后再进入最终验收与归档。审查者不代为发布、合并或更新台账。