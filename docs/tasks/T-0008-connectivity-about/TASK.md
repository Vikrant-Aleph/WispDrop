# T-0008｜信令恢复与关于页本地化

- 标准缺陷任务；主开发 Agent 维护本工作区的记录与索引。状态 `IN_PROGRESS`：beta 线已按用户指令合并进 `master`（`d998262`），本地 beta 分支与 worktree 已删除；正式版代码未推送、无 `v1.11.5` 标签、未发布镜像。`MERGED（仅本地 master）` / `NOT_RELEASED`。
- 生效指针：SPEC-001/PLAN-001、SPEC-002/PLAN-002、SPEC-004/PLAN-004。[SPEC-003](SPEC-003.md) / [PLAN-003](PLAN-003.md) 已被批准版取代，保留为历史；D-001～D-007 见 [DECISIONS](DECISIONS.md)。
- 工作区：只剩 `D:\project\WispDrop` / `master`，HEAD `d998262e0b1ae3a8e3b3982f74eecfa97c365f7b`，工作区干净、无未提交改动。`D:\project\WispDrop-beta.2` 及其分支 `beta/v1.11.5-beta.1/2/3` 已按用户指令删除；标签 `v1.11.5-beta.1/2/3` 仍保留在本地与远端。
- 历史基础实施 [IMPLEMENTATION-001](IMPLEMENTATION-001.md) 与首轮独立审查 [REVIEW-001](REVIEW-001.md) 绑定原候选 `e772…67d8`；[REVIEW-002](REVIEW-002.md) 绑定 `fe90…7761` 并判定 R-001 为 `VERIFIED`。历史审查仅适用于其对应快照。
- 授权：2026-12-07（Asia/Shanghai）用户要求调查无代理时设备不可见、停用代理后持续离线和关于页简介未国际化，并在现有范围内修复、测试。该请求授权 [SPEC-001](SPEC-001.md) 和 [PLAN-001](PLAN-001.md) 所列局部纠错与可信本地验证；不授权擅自更换或新增默认公网 STUN、变更发现/协议/存储契约、访问外网或生产环境、提交或发布。
- beta 授权（2026-12-07）：用户要求先发一个 beta 供其上线测试；据此把当前候选作为 `v1.11.5-beta.1` 推送到 `origin` 的独立 beta 分支并打标签，由仓库既有标签工作流构建 GHCR 镜像/Release；不授权部署公网服务、移动 `master`、合并上游或正式发布。
- beta.2 授权（2026-12-07，Asia/Shanghai）：用户明确指示「加入Google，然后批准」，生效 [SPEC-002](SPEC-002.md) / [PLAN-002](PLAN-002.md)；批准 miwifi、bilibili、Cloudflare、Google 四个 STUN 全量下发及静态诊断、必要的本地防泄漏回归和 beta 专用构建配置。未经单独授权不提交、推送、打标签、发布镜像、操作生产实例或更改正式默认，不加入 TURN 或 WS 中继。
- 当前 beta.2 候选：已提交 `6ff10bbe9ec75f9192645f594c5f4e4c120fc1da`、标签 `v1.11.5-beta.2`，按用户 2026-12-08 指令推送 `beta/v1.11.5-beta.2`；该推送与托管 CI/GHCR 远端结果本轮未联网复核。34 路径候选 `e231ed…a55b` 是提交前快照，由 [IMPLEMENTATION-005](IMPLEMENTATION-005.md) 与 [REVIEW-006](REVIEW-006.md) 绑定。
- beta.3 阶段实施：[IMPLEMENTATION-007](IMPLEMENTATION-007.md) 绑定 29 路径候选 `b37fb9…2a9c`，[IMPLEMENTATION-006](IMPLEMENTATION-006.md) 保留为 REVIEW-007 的审查对象（已按 R-007 更正计数）。R-007～R-010 状态 `FIXED_PENDING_REVIEW`，见 [FIXES](FIXES.md)。这些候选已通过提交进入 `master`。
- 授权（2026-12-08）：负责人对 D-001～D-007 的答复构成 [SPEC-004](SPEC-004.md) 的批准依据；授权本地实施、验证与送审，**不授权**推送 `beta/v1.11.5-beta.3`、打标签、发镜像或部署。
- beta.3 发布（2026-12-08）：按用户「改好就发 beta-3」指示，提交 `fe537b151bfe8d4b877f39c9f952a4844fd0c4a5` 并推送 `origin/beta/v1.11.5-beta.3` 与标签 `v1.11.5-beta.3`（`ls-remote` 核实两者同指向 `fe537b1`）。GHCR 镜像/预发布 Release 由既有标签工作流构建，实际结果未联网核对。`master` 仍为 `9540077`，beta.1/beta.2 标签未移动，未合并上游。
- 正式版 1.11.5 元数据（2026-12-08，**未发布**）：用户要求把当前 beta 转为正式版、删除项目内 beta 描述、按新稿重写双语 README（合并「相比 PairDrop」章节）并把 FAQ 统一为中文。据此：版本号 `1.11.5`，`rtc_config.beta.json`→`rtc_config.default.json`（Dockerfile 默认改指向它，不再是测试镜像专用），缓存世代 `v1.11.5-wispdrop.21`，发布标签分类器改为 `is_prerelease`，README/FAQ/语言包与文档去除 beta 措辞。未改服务端、信令协议、发现/配对语义或 STUN 列表。**这只完成了版本与文档转换**：无 `v1.11.5` 标签、`master` 未推送、无镜像/Release（见 [REVIEW-009](REVIEW-009.md) R-014）。
- NAT 徽标位置（2026-12-08）：按用户要求移到「您可以被发现」方框**左侧**外部，提交 `2189860`，由 [IMPLEMENTATION-009](IMPLEMENTATION-009.md) 记录改动、几何断言与变异实验；缓存世代 `.21`→`.22`。该提交已包含在 `master` 的合并结果中。
- 审查状态（2026-12-08）：[REVIEW-009](REVIEW-009.md) 对合并后 `master`（`3db6dca`）作**有条件通过**，R-007～R-011 全部 `VERIFIED`；其新增 R-012/R-013/R-014 均核实属实并已局部修复，状态 `FIXED_PENDING_REVIEW`，见 [FIXES](FIXES.md#review-009-处理2026-12-08)。本轮只改记录与 3 行死 CSS（`styles-main.css`），缓存世代维持 `.22`，未改布局行为或契约。
- 发布意图（2026-12-08，用户指示「等审查通过了再发布」，即 [D-008](DECISIONS.md#重评条件)）：发布门槛是**独立审查通过**。在复审对当前 `master` 给出通过结论之前，保持「代码就绪、未发布」——不打 `v1.11.5` 标签、不推送 `master`、不构建镜像。通过后由主开发执行发布并回传 AC-007 类证据。
- [实时进度](PROGRESS.md)。T-0005、T-0006、T-0007 作为历史证据，不重开。
