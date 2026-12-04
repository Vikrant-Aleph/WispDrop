# 任务索引

- 归档策略：稳定路径、原地归档。结束后在索引标为历史，不移动目录，不改变任务 ID。
- 当前默认活动任务：无（T-0004 已按负责人 2026-12-05 指示原地归档，见历史表；T-0005 待负责人分配）。新增活动任务后按用户指示及分支/worktree 定位；不默认选择编号最大者。
- 下一个待协调编号：T-0005。由项目负责人或指定索引维护者统一分配，合并前检查重复；不是各 worktree 可自行消耗的计数器。
- 最近更新：2026-12-05（Asia/Shanghai）。T-0004 已归档；生命周期、集成和发布状态以各任务入口为准。历史任务表中记录的候选哈希仅代表各任务快照时点，后续任务改动会使当前工作区字节与其不同。

## 活动任务

当前无活动任务；T-0004 已按负责人 2026-12-05 指示原地归档，见历史表。新增任务后在此登记。

## 历史任务（原地保留）

| 任务 ID | 名称 | 类型 | 生命周期 | 集成 / 发布 | 入口 | 负责角色 |
| --- | --- | --- | --- | --- | --- | --- |
| T-0001 | 工程基础与上下文恢复 | governance | DONE | NOT_MERGED / NOT_RELEASED | [任务入口](T-0001-engineering-foundation/TASK.md) | 主开发 Agent |
| T-0002 | 信令层安全加固（SEC-01–SEC-04） | security | DONE（C04 正式验收，托管 CI/真实环境未验证） | NOT_MERGED / NOT_RELEASED | [任务入口](T-0002-signaling-hardening/TASK.md) | 主开发 Agent；独立审查 `security-review` |
| T-0003 | WispDrop 品牌重命名 | brand | DONE（C02 正式验收并原地归档；R-001 缓存风险已接受；视觉与整站浏览器/PWA 未验证） | NOT_MERGED / NOT_RELEASED | [任务入口](T-0003-wispdrop-brand/TASK.md) | 主开发 Agent；独立审查 Agent |
| T-0004 | 运行基线与许可/产物核对 | engineering + license | DONE（REVIEW-002 复审通过并原地归档；分发产物未构建，许可待确认项未关闭，Docker/CI 未验证） | NOT_MERGED / NOT_RELEASED | [任务入口](T-0004-runtime-baseline-and-license/TASK.md) | 主开发 Agent；独立审查 Agent |

历史证据：[接手审计 AUDIT-001](../../AUDIT-001.md) 保留原路径，当前只存在于 `D:\project\WispDrop` 的未提交工作区，不是活动任务或实施授权。其他工作区若缺该文件，应标明可访问性限制；不要重建一份冒充原件。