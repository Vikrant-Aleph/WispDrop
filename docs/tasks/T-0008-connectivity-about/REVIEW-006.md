# T-0008 / REVIEW-006：beta.2 第 6 轮复审（R-006 缺键日志修复）

- 任务：`T-0008-connectivity-about`｜审查轮次：第 6 轮｜日期：2026-12-08（Asia/Shanghai）｜审查者：独立审查 Agent。只读审查：未修改业务源码、实施报告或历史审查；仅新增本报告。
- 审查对象：[IMPLEMENTATION-005.md](IMPLEMENTATION-005.md)、[FIXES.md](FIXES.md)、[TASK.md](TASK.md)、[PROGRESS.md](PROGRESS.md)、[REVIEW-005.md](REVIEW-005.md)、[SPEC-002.md](SPEC-002.md)、[PLAN-002.md](PLAN-002.md) 与 `D:\project\WispDrop-beta.2` 的实际候选。
- 基准 / 候选：`D:\project\WispDrop-beta.2` / `beta/v1.11.5-beta.2` / 起点 `fc372f31516577409e4ea69e4aa1b875034c5976`（beta.1 标签）。候选 **34 个非任务目录路径**（24 已跟踪修改 + 10 未跟踪），独立复算 SHA-256 `e231ed744ce180a0b7c2912ff544fe9c31224526c24c01e5c8e7824f9dfea55b`，与 [IMPLEMENTATION-005](IMPLEMENTATION-005.md#L37) 一致；未暂存、未提交、无 beta.2 标签或远端推送。主工作区 `D:\project\WispDrop` 仍为 `9540077`。
- 记录边界：主工作区没有 `IMPLEMENTATION-005.md`，其 `FIXES.md` 仍是 R-001 旧快照；有效候选与台账在 beta.2 worktree。跨 worktree 未提交记录不会自动同步。
- 结论摘要：**通过（本地 beta.2 候选、静态门禁与 Chrome 回环范围）。** R-006 已修复并独立复验；R-001～R-005 及两项 P3 残余维持 `VERIFIED`；未发现新的 P0/P1/P2 或新的开放 P3。最终验收仍受 AC-007 发布链与两张实际 Wi-Fi 实测约束。

## 1. 记录与候选核对

| 项目 | 实测 |
| --- | --- |
| 候选身份 | 起点 `fc372f3`；46 条状态中 34 个非任务路径；任务目录 12 条不参与指纹。无暂存/提交/beta.2 标签/远端推送。 |
| 版本/配置 | `1.11.5-beta.2`；四 STUN 与 beta Dockerfile 未变；缓存世代 `.19`；无 TURN/WS 中继。 |
| 台账 | [FIXES](FIXES.md#L5-L14)：R-001～R-005 与两项 P3 残余 `VERIFIED`；R-006 `FIXED_PENDING_REVIEW`。 |
| 实施报告 | [IMPLEMENTATION-005](IMPLEMENTATION-005.md) 复核 REVIEW-005 数字并绑定当前 34 路径/`e231ed…a55b`；002/003/004 保留 23/28/33 路径历史。 |
| 授权 | [TASK](TASK.md#L8) 记录「加入Google，然后批准」；未授权提交、推送、打标签、发布镜像或部署。 |
| 主工作区 | `9540077`、`fe90…7761` 未变；记录滞后。 |

## 2. 实际验证

环境：Windows；Node 24.18.0；npm 11.16.0；Chrome 158.0.8127.108；beta.2 worktree 使用现有依赖副本；HTTP/WS/CDP 仅回环；STUN 测试为 `.invalid` 或被夹具清空。

| 命令 / 入口 | 实际结果 |
| --- | --- |
| 候选指纹复算 | **通过**：34 路径，`e231ed744ce180a0b7c2912ff544fe9c31224526c24c01e5c8e7824f9dfea55b`。 |
| `npm run check` | **退出 0**：29 JS、56 JSON、170 资源引用，0 问题。 |
| `npm run test:check` | **退出 0，68/68**：隐私 17/17（含缺键/占位符两条新增），其余门禁不变。 |
| `npm run test:security` | **退出 0，10/10**。 |
| 完整 `node --test dev/checks/*.test.mjs` | **退出 1，160 项：157 过 / 3 失败**；失败仅为未改动的 CLI 三项（Windows CRLF/默认 Bash）。LF `pairdrop` + Git Bash 复测 **3/3、退出 0**。 |
| `node dev/checks/browser-loopback.mjs --network-recovery --guard --stream --integrity --resume --ice-probe --sw-log-privacy` | **退出 0，57.1 s**（报告 90.8 s；同一次全通过，时长差异属机器负载）：正常发现/传输、断线恢复、语言、UA 守护、OPFS/ZIP、完整性、500 MiB 续传、四端点诊断均通过；SW 隐私阶段仍无 URL/敏感 query 进入日志或 Cache Storage，`.19` 为唯一缓存世代。 |
| R-006 红灯/绿灯 | 当前隐私测试的两条新增用例在 beta.1 `localization.js` 上：缺键 secret 用例失败、正常插值用例通过；当前候选 17/17。旧日志实际把 `data` 值写入 console，修复后只输出键名/占位符名。 |
| `git diff --check` | **退出 0**。 |
| 发布状态 | 未打 `v1.11.5-beta.2` 标签、未推送、未运行托管 CI、未构建/拉取 GHCR、无 Release。 |

## 3. R-006 复验

| 复验项 | 结论 | 证据 |
| --- | --- | --- |
| 原缺陷是否真实 | **是** | [localization.js](../../../public/scripts/localization.js#L213-L221) 旧实现将整个 `data` 写入 `console.warn`；调用侧确有 `{key: pairKey}` 与 `{name: peerDisplayName}`。 |
| 修复是否正确 | **是** | 新实现只记录语言、`key`、`attr` 与 `Object.keys(data)`（占位符名称），不记录值；`console.warn(e)` 的 Error 文本只含键/属性/占位符名；正常插值、缺键空串回退、帮助链接与默认语言回退未改。 |
| 正常行为是否保持 | **是** | [隐私测试](../../../dev/checks/privacy-logs.test.mjs#L296-L303) 断言正常 `{{key}}` 插值仍得到 `Pairing code 123456 is now invalid` 且不产生日志；缺键路径仍返回空串并保留可识别的键名。 |
| 回归是否有效 | **是** | 两条新增用例在 beta.1 旧 localization 上分别失败/通过，当前通过；测试还断言无任何 `fixture-private-` 值进入日志。 |
| 缓存交付 | **是** | [service-worker.js](../../../public/service-worker.js#L3) 为 `.19`；[图标测试](../../../dev/checks/icon-assets.test.mjs#L149-L152) 将 `.13`～`.18` 作为旧世代清除；[OPFS 测试](../../../dev/checks/opfs-download-worker.test.mjs#L207) 核对 `.19`；浏览器回环通过。 |
| 其他行为/契约 | **未改** | 仅日志文本；翻译键、语言包、消息协议、UI 插值、信令/存储/STUN 配置未变。 |

**R-006 结论：`VERIFIED`（P3，已修复）。**

## 4. 验收矩阵

| 需求 / 验收标准 | 本轮结论 | 依据 |
| --- | --- | --- |
| AC-004/005：四 STUN 全量配置、无轮换 | **通过** | ICE 测试与 WS 配置；无应用层选择/定时器。 |
| AC-006：免控制台 ICE 诊断 | **通过（本机 Chrome）** | 探针 6/6 + 浏览器 `--ice-probe`；手机/实网待用户。 |
| AC-007：beta 标签、CI、GHCR、pre-release | **未验证** | 无标签/推送/托管 CI/镜像；静态工作流不能替代实际运行。 |
| AC-008：日志不含凭据/完整 IP | **通过（本轮范围）** | R-002/R-005/R-006 均复验；SW 固定消息、身份日志泛化、缺键只记键名；敏感链接不入运行期缓存。 |
| AC-009：门禁与回归 | **通过（本地）** | 68/68、10/10、157/160（3 项旧 CLI 环境差异）、浏览器 57.1 s；测试无公网 STUN。 |
| AC-010：文档与回滚 | **通过** | architecture/development/host-your-own 与 README beta 说明保持；回滚 beta.1 无迁移。 |
| R-001～R-006 | **全部 `VERIFIED`** | 历史复验 + 本轮 R-006 复验。 |

## 5. 未验证事项与剩余风险

- **AC-007**：beta.2 分支/标签推送、托管 CI、GHCR 镜像、Release prerelease 未执行；工作流 pattern/classifier 仅离线静态验证；本机无 Docker。
- **真实网络**：两张不同 Wi-Fi、四个公网 STUN 的可达性、`srflx` 与 DataChannel/卡片结果仍待用户实测。
- **剩余 P3 观察（非本轮阻断）**：`persistent-storage.js` 仍打印数字型 IndexedDB 记录键；`localization.js` 仍打印静态翻译键/语言代码；浏览器历史、服务端/反代日志与原生网络面板仍可能保留 URL。均非凭据/IP/对端身份或本轮 AC-008 的日志范围；如纳入更广威胁模型应另立需求。
- **跨 worktree 记录**：主工作区 `FIXES/TASK/SPEC-002` 仍是 beta.2 前快照，且没有 `IMPLEMENTATION-005.md`；合并/交接前需同步。
- **跨浏览器/移动端**：Chrome 158 桌面回环；Safari/Firefox、手机窄屏、旧 PWA 现场升级未验证。

## 6. 结论与复审范围

**结论：通过（限当前 `D:\project\WispDrop-beta.2` 的 34 路径候选、静态门禁与 Chrome 158 回环验证）。** R-006 已真实修复并独立复验，R-001～R-005 与两项 P3 残余维持 `VERIFIED`；未发现新的 P0/P1/P2 或新的开放 P3。**这不是最终验收、合并、推送、发布或部署授权**：AC-007 发布链和两张实际 Wi-Fi 实测仍是最终验收条件。

**复审范围：**

- 若仅同步 FIXES/TASK/INDEX 或补发布记录：核对 R-006 → `VERIFIED`、34 路径/`e231ed…a55b`、本报告与当前状态一致即可，无需重跑产品门禁。
- 若再改 `localization.js`、SW/缓存、日志、探针、工作流或 Dockerfile：重跑 `npm run check`、`npm run test:check`、`npm run test:security`、完整浏览器回环（含 `--ice-probe --sw-log-privacy`），并重新计算候选指纹。
- AC-007：标签/分支/CI/镜像由有权限者执行；不得以本地静态配置替代实际运行结果。

**下一步：** 请负责人确认接受仍未验证的真实网络/发布条件并明确授权 beta.2 发布；主开发把 R-006 标为 `VERIFIED`，同步主工作区记录，推送 beta 分支/标签并执行 AC-007 门禁；用户完成两张 Wi-Fi 实测后再进入最终验收与归档。审查者不代为发布、合并或更新台账。