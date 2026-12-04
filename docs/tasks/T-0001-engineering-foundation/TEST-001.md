# TEST-001｜静态门禁与恢复验证

任务：T-0001｜日期：2026-12-04 Asia/Shanghai｜关联 [SPEC-001](SPEC-001.md) / [PLAN-001](PLAN-001.md)｜实施基准：`372814cf19d13dcc77300b23f4ff9f638458bb42`。工程候选与适用范围由实施报告绑定。环境：Windows、本地 PowerShell、Node `v24.18.0`、npm `11.16.0`、Git `2.51.1.windows.1`。不联网。

## 静态与环境证据

| 验证 | 结果 |
| --- | --- |
| `node --check dev/checks/check-project.mjs` 与 `node --check dev/checks/check-project.test.mjs` | 均退出 0。 |
| `npm run test:check`（npm 离线模式） | 退出 0，5 个合成测试通过：正常声明、JS/JSON/锁范围失败、静态图/外部脚本/离线语言、锁文件缺根结构、computed precache 拒绝。 |
| `npm run check`（npm 离线模式） | 退出 1；19 个业务 JS、56 个 JSON、165 条资产引用；4 条诊断：葡语未预缓存、OG/Twitter 两处共享缺图、通知缺图。 |
| 同一候选检查器调用 `checkProject()` 分别扫描当前候选与隔离的干净 HEAD worktree，并 `assert.deepEqual` 比较输出 | 退出 0，数量及 4 条诊断逐条相同。确定是历史基线，不是新检查误报或新引入的资源缺失。 |
| 临时目录 `npm ci --offline --ignore-scripts --no-audit --no-fund --fetch-retries=0` | npm 退出 1，缓存缺失 `vary@1.1.2`（`ENOTCACHED`）；临时尝试未启动服务，不宣布 HTTP/WS、PWA 或传输通过。未加依赖后的冒烟命令，待完整离线依赖可用。 |
| 新 CI 的命令、触发条件、权限、超时 | 按配置人工核对。未找到本机 `actionlint` 或 YAML 解析库，未执行托管 workflow；不能把本地命令结果当作 CI 通过。 |

## 隔离恢复演练

在临时目录做纯本地 clone，并在同一临时 clone 加一个 detached handoff worktree；两个 HEAD 与正式基准相同。真实正式分支/索引没有增加 worktree 或提交。模拟索引包含活动 `T-0901` 与历史 `T-0902`，临时源区使用实际恢复规则、合成候选及历史记录。独立 Agent `resume-trial` 未接收本会话历史，只给工作区、任务号和只读验证指示。它手动读了根规则；该结果不声称所有 Coding 客户端都会自动加载根规则。

| 场景 | 实际演练结论 |
| --- | --- |
| 从工作区恢复并防止使用待批高版本 | 独立 Agent 由根规则、Git、索引、任务入口恢复 `SPEC-001`/`PLAN-001`，未选 `002`，只识别历史任务，没有打开或执行。 |
| `SPEC`/`PLAN` 不一致 | 用隔离进度写明的错配变体推演：单独指向绑定 `SPEC-002` 的待批 `PLAN-002` 会同时触发批准和版本两个停点；未故意污染正式指针。 |
| 旧实施与当前源码不一致 | 实算合成 `candidate.mjs` SHA-256 `12fcd51360914c852d5994203c15a927bc13a609fe989e340dd79d538e5b1e10`，与旧报告哈希不同；源码内容也不满足合成 AC。结论为保留现场、确认候选及变更归属，不把 HEAD 相同当作验收有效。 |
| 两轮审查与复验 | 识别两轮假想 `REVIEW` 追踪同一 `R-001`，第二轮仅验证旧候选，无需追加实施报告；局部修复进台账，实质重交新增 `IMPLEMENTATION`，正式复验另增 `REPORT`。旧验收/VERIFIED 只适用旧候选，重开需授权。 |
| 跨 worktree 及归档 | 实查源区记录与未跟踪候选可见，第二 worktree 同 HEAD 但缺这些文件。只有履行验收与收尾后原地标历史；合并和发布不由归档推出。 |

本次演练包含真实的本地 worktree 可访问性和内容指纹检查，以及合成任务的决策推演；不等于实际删除会话上下文、切换模型或验证不同 Coding 客户端的自动规则加载。合成记录不加入正式索引。未使用真实敏感数据、生产环境或外部服务。
