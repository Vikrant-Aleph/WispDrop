# T-0008｜信令恢复与关于页本地化

- 标准缺陷任务；主开发 Agent 维护本工作区的记录与索引。状态 `IN_PROGRESS`：[REVIEW-006](REVIEW-006.md) 已对 34 路径候选通过并判定 R-006 为 `VERIFIED`；按用户 2026-12-08 指令推送 beta.2 分支/标签，托管 CI、GHCR/Release、AC-007 与两张实际 Wi-Fi 仍待验证；未最终验收、未合并 `master`。`NOT_MERGED` / `NOT_RELEASED`（正式发布）。
- 基础候选：`D:\project\WispDrop` / `master` `9540077ad15db0ec79df5ba733545ca68f78edf1` 的未提交候选 `fe90…7761`，由 [FIXES](FIXES.md#候选与交接) 绑定；beta.1 标签提交 `fc372f31516577409e4ea69e4aa1b875034c5976` 包含该修复与 beta.1 版本元数据。当前 beta.2 工作区为 `D:\project\WispDrop-beta.2` / `beta/v1.11.5-beta.2`，从该 beta.1 提交独立实施；不移动 `master`，记录与未跟踪文件不会自动跨 worktree 可见。
- 历史基础实施 [IMPLEMENTATION-001](IMPLEMENTATION-001.md) 与首轮独立审查 [REVIEW-001](REVIEW-001.md) 绑定原候选 `e772…67d8`；[REVIEW-002](REVIEW-002.md) 绑定 `fe90…7761` 并判定 R-001 为 `VERIFIED`。历史审查仅适用于其对应快照。
- 授权：2026-12-07（Asia/Shanghai）用户要求调查无代理时设备不可见、停用代理后持续离线和关于页简介未国际化，并在现有范围内修复、测试。该请求授权 [SPEC-001](SPEC-001.md) 和 [PLAN-001](PLAN-001.md) 所列局部纠错与可信本地验证；不授权擅自更换或新增默认公网 STUN、变更发现/协议/存储契约、访问外网或生产环境、提交或发布。
- beta 授权（2026-12-07）：用户要求先发一个 beta 供其上线测试；据此把当前候选作为 `v1.11.5-beta.1` 推送到 `origin` 的独立 beta 分支并打标签，由仓库既有标签工作流构建 GHCR 镜像/Release；不授权部署公网服务、移动 `master`、合并上游或正式发布。
- beta.2 授权（2026-12-07，Asia/Shanghai）：用户明确指示「加入Google，然后批准」，生效 [SPEC-002](SPEC-002.md) / [PLAN-002](PLAN-002.md)；批准 miwifi、bilibili、Cloudflare、Google 四个 STUN 全量下发及静态诊断、必要的本地防泄漏回归和 beta 专用构建配置。未经单独授权不提交、推送、打标签、发布镜像、操作生产实例或更改正式默认，不加入 TURN 或 WS 中继。
- 当前 beta.2 候选：beta.1 基准加 34 路径未提交差异（`e231ed…a55b`），以 [IMPLEMENTATION-005](IMPLEMENTATION-005.md) 和 [FIXES](FIXES.md) 为准；[IMPLEMENTATION-002](IMPLEMENTATION-002.md)/[003](IMPLEMENTATION-003.md)/[004](IMPLEMENTATION-004.md) 分别保留 23/28/33 路径历史实施记录。最新独立审查 [REVIEW-006](REVIEW-006.md) 绑定 34 路径并通过；beta.2 分支/标签按用户指令推送，托管 CI/镜像与实网结果以仓库及用户复验为准。
- [实时进度](PROGRESS.md)。T-0005、T-0006、T-0007 作为历史证据，不重开。
