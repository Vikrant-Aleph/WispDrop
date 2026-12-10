# T-0003 WispDrop 品牌重命名

- 类型：brand（标准任务）；负责人：主开发 Agent（本任务索引唯一写入者）；生命周期：`ARCHIVED`（2026-12-10 用户指示除手机 PWA 安装外全部归档；原地归档）。阶段：C02 正式验收与归档完成（负责人 2026-12-05 指示归档），验收记录 [REPORT-001](REPORT-001.md)；未验证范围见报告限制。
- 工作区：`D:\project\WispDrop` / `dev-custom`；基准 `372814cf19d13dcc77300b23f4ff9f638458bb42` 加已核对的既有未提交工作。当前候选为未提交的 `C02`，相对 C01 仅署名段落增加 `dir="ltr"`，另有本任务专项测试和记录。指纹见 [FIXES](FIXES.md#候选与验证)；其他分支或 worktree 不自动共享。
- 有效需求 [SPEC-001](SPEC-001.md)、有效方案 [PLAN-001](PLAN-001.md)，均为 `APPROVED`，无待批准新版。维护者 2026-12-04（Asia/Shanghai）授权原品牌范围；2026-12-05 指定审查报告并授权范围内修复，随后因服务尚未上线而明确接受 R-001 缓存风险；未授权变更缓存或门禁。
- [IMPLEMENTATION-001](IMPLEMENTATION-001.md) 绑定 C01；C02 未变部分沿用历史证据，单行变更与本轮验证由 [FIXES](FIXES.md) 补充，不新增实施报告。审查记录：[REVIEW-001](REVIEW-001.md) 对 C01 有条件通过；[REVIEW-002](REVIEW-002.md) 复审 C02 通过，R-002～R-004 `VERIFIED`，R-001 由负责人接受风险并记为 `DEFERRED`（未修复）。正式验收：[REPORT-001](REPORT-001.md)。[PROGRESS](PROGRESS.md) 记录自检、复审与归档。
- 仅署名样本做了隔离 Chromium 排版测试；未验收完整应用、已安装 PWA 升级或社交抓取，视觉替换待确认。未提交、推送、合并或发布：`NOT_MERGED` / `NOT_RELEASED`。已按负责人 2026-12-05 指示原地归档；归档不等于发布，开放项后续处理需另获授权或新任务，不自动重开。
