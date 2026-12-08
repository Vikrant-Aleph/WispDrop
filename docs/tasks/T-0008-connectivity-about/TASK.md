# T-0008｜信令恢复与关于页本地化

- 标准缺陷任务；主开发 Agent 维护本工作区的记录与索引。状态 `IN_PROGRESS`：beta.2 已提交/打标签并按指令推送（远端 CI/镜像未复核）；[SPEC-004](SPEC-004.md) / [PLAN-004](PLAN-004.md) 已获负责人批准，正在本地 `beta/v1.11.5-beta.3` 实施。**不推送该分支、不打标签、不发布镜像**。`NOT_MERGED` / `NOT_RELEASED`（正式发布）。
- 生效指针：SPEC-001/PLAN-001、SPEC-002/PLAN-002、SPEC-004/PLAN-004。[SPEC-003](SPEC-003.md) / [PLAN-003](PLAN-003.md) 已被批准版取代，保留为历史；D-001～D-007 见 [DECISIONS](DECISIONS.md)。
- 基础候选：`D:\project\WispDrop` / `master` `9540077ad15db0ec79df5ba733545ca68f78edf1` 的未提交候选 `fe90…7761`，由 [FIXES](FIXES.md#候选与交接) 绑定；beta.1 标签提交 `fc372f31516577409e4ea69e4aa1b875034c5976` 包含该修复与 beta.1 版本元数据。当前 beta.2 工作区为 `D:\project\WispDrop-beta.2` / `beta/v1.11.5-beta.2`，从该 beta.1 提交独立实施；不移动 `master`，记录与未跟踪文件不会自动跨 worktree 可见。
- 历史基础实施 [IMPLEMENTATION-001](IMPLEMENTATION-001.md) 与首轮独立审查 [REVIEW-001](REVIEW-001.md) 绑定原候选 `e772…67d8`；[REVIEW-002](REVIEW-002.md) 绑定 `fe90…7761` 并判定 R-001 为 `VERIFIED`。历史审查仅适用于其对应快照。
- 授权：2026-12-07（Asia/Shanghai）用户要求调查无代理时设备不可见、停用代理后持续离线和关于页简介未国际化，并在现有范围内修复、测试。该请求授权 [SPEC-001](SPEC-001.md) 和 [PLAN-001](PLAN-001.md) 所列局部纠错与可信本地验证；不授权擅自更换或新增默认公网 STUN、变更发现/协议/存储契约、访问外网或生产环境、提交或发布。
- beta 授权（2026-12-07）：用户要求先发一个 beta 供其上线测试；据此把当前候选作为 `v1.11.5-beta.1` 推送到 `origin` 的独立 beta 分支并打标签，由仓库既有标签工作流构建 GHCR 镜像/Release；不授权部署公网服务、移动 `master`、合并上游或正式发布。
- beta.2 授权（2026-12-07，Asia/Shanghai）：用户明确指示「加入Google，然后批准」，生效 [SPEC-002](SPEC-002.md) / [PLAN-002](PLAN-002.md)；批准 miwifi、bilibili、Cloudflare、Google 四个 STUN 全量下发及静态诊断、必要的本地防泄漏回归和 beta 专用构建配置。未经单独授权不提交、推送、打标签、发布镜像、操作生产实例或更改正式默认，不加入 TURN 或 WS 中继。
- 当前 beta.2 候选：已提交 `6ff10bbe9ec75f9192645f594c5f4e4c120fc1da`、标签 `v1.11.5-beta.2`，按用户 2026-12-08 指令推送 `beta/v1.11.5-beta.2`；该推送与托管 CI/GHCR 远端结果本轮未联网复核。34 路径候选 `e231ed…a55b` 是提交前快照，由 [IMPLEMENTATION-005](IMPLEMENTATION-005.md) 与 [REVIEW-006](REVIEW-006.md) 绑定。
- 当前实施候选：`D:\project\WispDrop-beta.2` / `beta/v1.11.5-beta.3`（从 beta.2 提交 `6ff10bb` 起），工作区含 SPEC-004/PLAN-004/DECISIONS、证据与本轮**未暂存、未提交**的产品改动；未推送、无 beta.3 标签。产品改动与自检以 [IMPLEMENTATION-007](IMPLEMENTATION-007.md) 为准（绑定 REVIEW-007 四项 P3 修复后的 29 路径候选 `b37fb9…2a9c`）；[IMPLEMENTATION-006](IMPLEMENTATION-006.md) 保留为 REVIEW-007 的审查对象，已按 R-007 更正计数。R-007～R-010 状态 `FIXED_PENDING_REVIEW`，见 [FIXES](FIXES.md)。
- 授权（2026-12-08）：负责人对 D-001～D-007 的答复构成 [SPEC-004](SPEC-004.md) 的批准依据；授权本地实施、验证与送审，**不授权**推送 `beta/v1.11.5-beta.3`、打标签、发镜像或部署。
- beta.3 发布（2026-12-08）：按用户「改好就发 beta-3」指示，提交 `fe537b151bfe8d4b877f39c9f952a4844fd0c4a5` 并推送 `origin/beta/v1.11.5-beta.3` 与标签 `v1.11.5-beta.3`（`ls-remote` 核实两者同指向 `fe537b1`）。GHCR 镜像/预发布 Release 由既有标签工作流构建，实际结果未联网核对。`master` 仍为 `9540077`，beta.1/beta.2 标签未移动，未合并上游。
- 正式版 1.11.5（2026-12-08）：用户要求把当前 beta 转为正式版、删除项目内 beta 描述、按新稿重写双语 README（合并「相比 PairDrop」章节）并把 FAQ 统一为中文。据此：版本号 `1.11.5`，`rtc_config.beta.json`→`rtc_config.default.json`（Dockerfile 默认改指向它，不再是测试镜像专用），缓存世代 `v1.11.5-wispdrop.21`，发布标签分类器改为 `is_prerelease`，README/FAQ/语言包与文档去除 beta 措辞。未改服务端、信令协议、发现/配对语义或 STUN 列表。
- 待复审候选（2026-12-08）：按用户要求把页脚 NAT 徽标移到「您可以被发现」方框**左侧**外部；7 个未提交产品路径，[IMPLEMENTATION-009](IMPLEMENTATION-009.md) 记录改动、几何断言与变异实验。缓存世代 `.21`→`.22`。未推送、未打标签；`master` 未移动。
- [实时进度](PROGRESS.md)。T-0005、T-0006、T-0007 作为历史证据，不重开。
