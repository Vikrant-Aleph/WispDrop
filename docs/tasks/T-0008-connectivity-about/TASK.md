# T-0008｜信令恢复与关于页本地化

- 标准缺陷任务；主开发 Agent 维护本工作区的记录与索引。状态 `ARCHIVED`（2026-12-08 原地归档，路径与编号不变）：稳定版 `v1.11.5` 已发布（`d9cc33b`，按用户授权）；其后的徽标中轴修复（`bf65936`，[REVIEW-012](REVIEW-012.md) 通过）经用户决定**不发布新版本**，保留在 `master` 上但无对应标签。beta 分支与 worktree 已删除，beta.1/2/3 标签保留。尚未合并上游；真实跨网实测仍未回传。
- 生效指针：SPEC-001/PLAN-001、SPEC-002/PLAN-002、SPEC-004/PLAN-004。[SPEC-003](SPEC-003.md) / [PLAN-003](PLAN-003.md) 已被批准版取代，保留为历史；D-001～D-007 见 [DECISIONS](DECISIONS.md)。
- 工作区：只剩 `D:\project\WispDrop` / `master`。发布提交 `d9cc33b`，标签 `v1.11.5`（标签对象 `f98317d`），`origin/master` 已同步（原 `9540077`）。工作区干净。`D:\project\WispDrop-beta.2` 及其分支 `beta/v1.11.5-beta.1/2/3` 已按用户指令删除；标签 `v1.11.5-beta.1/2/3` 仍保留在本地与远端。
- 历史基础实施 [IMPLEMENTATION-001](IMPLEMENTATION-001.md) 与首轮独立审查 [REVIEW-001](REVIEW-001.md) 绑定原候选 `e772…67d8`；[REVIEW-002](REVIEW-002.md) 绑定 `fe90…7761` 并判定 R-001 为 `VERIFIED`。历史审查仅适用于其对应快照。
- 授权：2026-12-07（Asia/Shanghai）用户要求调查无代理时设备不可见、停用代理后持续离线和关于页简介未国际化，并在现有范围内修复、测试。该请求授权 [SPEC-001](SPEC-001.md) 和 [PLAN-001](PLAN-001.md) 所列局部纠错与可信本地验证；不授权擅自更换或新增默认公网 STUN、变更发现/协议/存储契约、访问外网或生产环境、提交或发布。
- beta 授权（2026-12-07）：用户要求先发一个 beta 供其上线测试；据此把当前候选作为 `v1.11.5-beta.1` 推送到 `origin` 的独立 beta 分支并打标签，由仓库既有标签工作流构建 GHCR 镜像/Release；不授权部署公网服务、移动 `master`、合并上游或正式发布。
- beta.2 授权（2026-12-07，Asia/Shanghai）：用户明确指示「加入Google，然后批准」，生效 [SPEC-002](SPEC-002.md) / [PLAN-002](PLAN-002.md)；批准 miwifi、bilibili、Cloudflare、Google 四个 STUN 全量下发及静态诊断、必要的本地防泄漏回归和 beta 专用构建配置。未经单独授权不提交、推送、打标签、发布镜像、操作生产实例或更改正式默认，不加入 TURN 或 WS 中继。
- 当前 beta.2 候选：已提交 `6ff10bbe9ec75f9192645f594c5f4e4c120fc1da`、标签 `v1.11.5-beta.2`，按用户 2026-12-08 指令推送 `beta/v1.11.5-beta.2`；该推送与托管 CI/GHCR 远端结果本轮未联网复核。34 路径候选 `e231ed…a55b` 是提交前快照，由 [IMPLEMENTATION-005](IMPLEMENTATION-005.md) 与 [REVIEW-006](REVIEW-006.md) 绑定。
- beta.3 阶段实施：[IMPLEMENTATION-007](IMPLEMENTATION-007.md) 绑定 29 路径候选 `b37fb9…2a9c`，[IMPLEMENTATION-006](IMPLEMENTATION-006.md) 保留为 REVIEW-007 的审查对象（已按 R-007 更正计数）。R-007～R-010 状态 `FIXED_PENDING_REVIEW`，见 [FIXES](FIXES.md)。这些候选已通过提交进入 `master`。
- 授权（2026-12-08）：负责人对 D-001～D-007 的答复构成 [SPEC-004](SPEC-004.md) 的批准依据；授权本地实施、验证与送审，**不授权**推送 `beta/v1.11.5-beta.3`、打标签、发镜像或部署。
- beta.3 发布（2026-12-08）：按用户「改好就发 beta-3」指示，提交 `fe537b151bfe8d4b877f39c9f952a4844fd0c4a5` 并推送 `origin/beta/v1.11.5-beta.3` 与标签 `v1.11.5-beta.3`（`ls-remote` 核实两者同指向 `fe537b1`）。GHCR 镜像/预发布 Release 由既有标签工作流构建，实际结果未联网核对。`master` 仍为 `9540077`，beta.1/beta.2 标签未移动，未合并上游。
- 正式版 1.11.5（2026-12-08，**已发布**）：用户要求把当前 beta 转为正式版、删除项目内 beta 描述、按新稿重写双语 README（合并「相比 PairDrop」章节）并把 FAQ 统一为中文。据此：版本号 `1.11.5`，`rtc_config.beta.json`→`rtc_config.default.json`（Dockerfile 默认改指向它，不再是测试镜像专用），缓存世代 `v1.11.5-wispdrop.21`（009 后为 `.22`），发布标签分类器改为 `is_prerelease`，README/FAQ/语言包与文档去除 beta 措辞。未改服务端、信令协议、发现/配对语义或 STUN 列表。发布结果见 [PROGRESS](PROGRESS.md#第-10-轮复审与发布2026-12-08)：GHCR `v1.11.5`、`latest`、Release 与 5 条工作流均已核对。
- NAT 徽标位置（2026-12-08）：按用户要求移到「您可以被发现」方框**左侧**外部，提交 `2189860`，由 [IMPLEMENTATION-009](IMPLEMENTATION-009.md) 记录改动、几何断言与变异实验；缓存世代 `.21`→`.22`。该提交已包含在 `master` 的合并结果中。
- 审查状态（2026-12-08）：[REVIEW-010](REVIEW-010.md) 对 `master`（`d8e1275`）作**通过**并结束审查循环；R-007～R-014 全部 `VERIFIED`，见 [FIXES](FIXES.md)。此前 [REVIEW-009](REVIEW-009.md) 对 `3db6dca` 作有条件通过并新增 R-012/R-013/R-014，均已修复并复验。
- 发布意图（2026-12-08，用户指示「等审查通过了再发布」，即 [D-008](DECISIONS.md#重评条件)）：发布门槛是**独立审查通过**。该前置条件已由 [REVIEW-010](REVIEW-010.md) 满足；用户随后明确授权发布 `v1.11.5`。
- 徽标对齐缺陷（2026-12-08，[REVIEW-011](REVIEW-011.md) 未通过 → [REVIEW-012](REVIEW-012.md) 通过）：已发布的 `v1.11.5` 中 NAT 徽标与方框中线偏移 7.5 px。R-015（P2）与 R-016（P3）均已核实、修复并独立复验（8 组几何组合 Δ 全为 0.00 px，变异实验证明断言有效），见 [FIXES](FIXES.md#review-011-处理2026-12-08)、[IMPLEMENTATION-010](IMPLEMENTATION-010.md) 与 [REVIEW-012](REVIEW-012.md)。修复已提交为 `bf65936`（缓存 `.23`），**已推送 `master` 但无新标签**；用户决定不发布新版本，`v1.11.5` 标签保持指向 `d9cc33b` 不变。
- 归档（2026-12-08）：用户指示「不发布新版，这个任务归档」。按[索引](../INDEX.md#历史任务原地保留)的稳定路径、原地归档约定执行：目录与任务 ID 不变，仅更新状态与索引；`v1.11.5` 的 R-015 缺陷作为已知限制记录，不在本任务内继续修复。
- [实时进度](PROGRESS.md)。T-0005、T-0006、T-0007 作为历史证据，不重开。
