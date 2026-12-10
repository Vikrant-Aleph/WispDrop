# T-0005｜信令与大文件传输

- 类型：复杂（安全和浏览器/协议兼容）；负责：主开发 Agent；实施自检后交独立审查。
- 生命周期：`ARCHIVED`（2026-12-10 用户指示除手机 PWA 安装外全部归档；原 2026-12-05 归档决定不变）；阶段：REVIEW-004 通过，负责人 2026-12-05 指示“归档吧”，结束审查循环并原地归档；验收与归档记录 [REPORT-001](REPORT-001.md)。归档候选随后按负责人要求作为 `da917fc` 提交，并从 `dev-custom` 本地快进合并到 `master`；未推送、未发布。工作区 `D:\project\WispDrop`；原实施基准 `cb994241f604f199a8244e578c91b9df4b0cb909`，归档前 HEAD `75878c8cbe75171e23c94584cf329bacc56f5f4f`。[REVIEW-003](REVIEW-003.md) 对 [IMPLEMENTATION-003](IMPLEMENTATION-003.md) 当时的 `93b4cd48…` 候选通过；[REVIEW-004](REVIEW-004.md) 对随后 R-009–R-011 局部修补独立通过。两次结论都限本机 Chrome/Node 回环，不是跨平台/发布验收。
- 当前候选：已提交为 `da917fc`，并从 `dev-custom` 快进合并到 `master`；工作区无暂存。代码、测试、文档和证据清单见 [FIXES](FIXES.md)（`547880b1…`）。最新编号实施报告 [IMPLEMENTATION-003](IMPLEMENTATION-003.md) 仍只绑定 REVIEW-003 的原候选；本轮是局部补丁和补证，增量证据由 [FIXES](FIXES.md)、[REVIEW-004](REVIEW-004.md) 和 [TEST-002](evidence/TEST-002-browser-memory.json) 承接，不重写历史报告。其他 worktree 或只检出旧 HEAD 的副本不包含归档/合并后的全部记录，须直接访问此工作区或核对指纹。
- 实况：[PROGRESS](PROGRESS.md)。旧问题独立结论转录自 REVIEW-003；R-009–R-011 已由 REVIEW-004 复验，当前无未关闭审查项；本机候选已归档，不等于跨平台/正式发布验收。
- 有效需求 [SPEC-001](SPEC-001.md)，有效方案 [PLAN-001](PLAN-001.md)，均 `APPROVED`。负责人于 2026-12-05 02:34（Asia/Shanghai）明确回复「分配 T-0005，批准所有请求」，对应前轮规格、方案 D-001–D-006、本地回环验证及第三阶段从官方来源固定版本取源；四次提交由原始任务明确授权；2026-12-05 指示“归档吧”。
- 不改根许可证或任何源码顶部原作者版权；不推送、合并、发布、部署，或连接真实环境。前端不引入外部静态资源；每阶段核对 Service Worker 缓存清单并更新缓存版本。
- 集成 / 发布：`MERGED（本地 master，未推送）` / `NOT_RELEASED`；归档记录见 [REPORT-001](REPORT-001.md)，提交/合并不授权发布或部署。
