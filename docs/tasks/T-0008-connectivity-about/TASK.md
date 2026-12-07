# T-0008｜信令恢复与关于页本地化

- 标准缺陷任务；主开发 Agent 维护本工作区的记录与索引。状态 `IN_PROGRESS`：第 2 轮独立审查已判定 R-001 为 `VERIFIED`；中国大陆真实网络故障仍待复验；beta `v1.11.5-beta.1` 由独立 beta 分支承载，供实网测试；未最终验收、未合并 `master`。`NOT_MERGED` / `NOT_RELEASED`（正式发布）。
- 工作区 `D:\project\WispDrop`，`master`，基准 `9540077ad15db0ec79df5ba733545ca68f78edf1`（v1.11.4，单一 worktree）。当前为基准加 [FIXES](FIXES.md#候选与交接) 绑定的未提交候选 `fe90…7761`；beta 标签提交在该候选上仅增加版本元数据 `1.11.5-beta.1` 与记录同步，产品代码不变，`master` 工作区保持未提交候选。记录和未跟踪测试不会自动跨 worktree 可见。
- 基础实施报告 [IMPLEMENTATION-001](IMPLEMENTATION-001.md) 与首轮独立审查 [REVIEW-001](REVIEW-001.md) 仅绑定原候选 `e772…67d8`；最新复审 [REVIEW-002](REVIEW-002.md) 绑定 `fe90…7761` 并判定 R-001 为 `VERIFIED`。当前候选只在其上做 R-001 局部返修；适用差异和重新自检以 [FIXES](FIXES.md) 为准，不另立实施报告或沿用首轮审查为当前结论。
- 授权：2026-12-07（Asia/Shanghai）用户要求调查无代理时设备不可见、停用代理后持续离线和关于页简介未国际化，并在现有范围内修复、测试。该请求授权 [SPEC-001](SPEC-001.md) 和 [PLAN-001](PLAN-001.md) 所列局部纠错与可信本地验证；不授权擅自更换或新增默认公网 STUN、变更发现/协议/存储契约、访问外网或生产环境、提交或发布。
- beta 授权（2026-12-07）：用户要求先发一个 beta 供其上线测试；据此把当前候选作为 `v1.11.5-beta.1` 推送到 `origin` 的独立 beta 分支并打标签，由仓库既有标签工作流构建 GHCR 镜像/Release；不授权部署公网服务、移动 `master`、合并上游或正式发布。
- [实时进度](PROGRESS.md)。T-0005、T-0006、T-0007 作为历史证据，不重开；记录和候选未提交，不自动跨 worktree 可见。
